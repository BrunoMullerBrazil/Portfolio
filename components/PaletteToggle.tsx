"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Teste de paleta (/teste). As cores do site estão escritas direto no CSS,
 * então a paleta B é aplicada reescrevendo as regras carregadas na página:
 * cada cor da paleta A tem uma par na B. A home não carrega isto.
 *
 * Paleta B (referência Coppola): preto esverdeado, verde-petróleo fundo,
 * âmbar como acento, brancos e cinzas frios.
 */
const MAP: Record<string, string> = {
  // fundos
  "12,12,11": "7,10,9",
  "10,11,13": "6,9,8",
  "18,20,14": "10,21,19",
  "21,26,15": "12,26,23",
  "30,36,22": "15,36,31",
  "43,51,30": "18,52,45",
  "45,51,32": "18,52,45",
  // textos
  "224,219,209": "232,230,224",
  "236,231,221": "242,240,234",
  "216,210,199": "214,219,216",
  "201,195,186": "195,201,198",
  "176,168,152": "167,176,173",
  "154,149,141": "143,153,150",
  "138,133,124": "127,138,135",
  "224,214,196": "214,224,220",
  // acentos: oliva → âmbar
  "200,207,168": "232,169,58",
  "136,144,99": "201,138,31",
  "122,130,86": "176,122,28",
  "150,168,110": "227,165,43",
  "190,205,150": "232,175,70",
  "202,210,182": "240,210,150",
};

const hex = (h: string) => {
  let x = h.slice(1);
  if (x.length === 3 || x.length === 4) x = x.split("").map((c) => c + c).join("");
  const n = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
  const a = x.length === 8 ? parseInt(x.slice(6, 8), 16) / 255 : null;
  return { key: n.join(","), a };
};

function swap(value: string) {
  let changed = false;
  let out = value.replace(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.%]+))?\s*\)/g, (m, r, g, b, a) => {
    const to = MAP[`${r},${g},${b}`];
    if (!to) return m;
    changed = true;
    return a !== undefined ? `rgba(${to},${a})` : `rgb(${to})`;
  });
  out = out.replace(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi, (m) => {
    const { key, a } = hex(m);
    const to = MAP[key];
    if (!to) return m;
    changed = true;
    return a !== null ? `rgba(${to},${a.toFixed(3)})` : `rgb(${to})`;
  });
  return changed ? out : null;
}

type Saved = { style: CSSStyleDeclaration; prop: string; value: string; prio: string };

function walk(rules: CSSRuleList, saved: Saved[]) {
  for (const rule of Array.from(rules)) {
    const r = rule as CSSStyleRule & { cssRules?: CSSRuleList };
    if (r.style) {
      const st = r.style;
      for (let i = 0; i < st.length; i++) {
        const prop = st[i];
        const value = st.getPropertyValue(prop);
        const next = swap(value);
        if (next !== null) saved.push({ style: st, prop, value, prio: st.getPropertyPriority(prop) });
      }
    }
    if (r.cssRules) walk(r.cssRules, saved);
  }
}

function apply(): Saved[] {
  const saved: Saved[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walk(sheet.cssRules, saved);
    } catch {
      /* folha de outro domínio: ignora */
    }
  }
  saved.forEach((s) => s.style.setProperty(s.prop, swap(s.value) as string, s.prio));
  document.documentElement.classList.add("pal-b");
  return saved;
}

function restore(saved: Saved[]) {
  saved.forEach((s) => s.style.setProperty(s.prop, s.value, s.prio));
  document.documentElement.classList.remove("pal-b");
}

// fixed: produção usa a paleta B sem botão
export default function PaletteToggle({ fixed = false }: { fixed?: boolean } = {}) {
  const [b, setB] = useState(false);
  const saved = useRef<Saved[] | null>(null);

  useEffect(() => {
    let start = false;
    try {
      start = fixed || localStorage.getItem("aue-paleta") === "b";
    } catch {}
    if (start) {
      // espera as folhas de estilo da página terminarem de carregar
      const id = setTimeout(() => {
        saved.current = apply();
        setB(true);
      }, 300);
      return () => clearTimeout(id);
    }
  }, []);

  useEffect(
    () => () => {
      if (saved.current) restore(saved.current);
    },
    []
  );

  const toggle = () => {
    if (b) {
      if (saved.current) restore(saved.current);
      saved.current = null;
    } else saved.current = apply();
    try {
      localStorage.setItem("aue-paleta", b ? "a" : "b");
    } catch {}
    setB(!b);
  };

  if (fixed) return null;
  return (
    <button className="pal-toggle" data-cursor="click" onClick={toggle} aria-pressed={b}>
      <span className="pal-dots" aria-hidden="true">
        <i style={{ background: b ? "#e8a93a" : "#c8cfa8" }} />
        <i style={{ background: b ? "#12342d" : "#2b331e" }} />
      </span>
      Paleta {b ? "B · âmbar" : "A · oliva"}
    </button>
  );
}
