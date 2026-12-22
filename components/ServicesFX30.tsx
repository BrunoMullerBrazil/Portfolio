"use client";

import { useEffect, useRef, useState } from "react";
import { WHATSAPP_NUMBER } from "./WhatsAppButton";
import { useLanguage, t } from "@/lib/LanguageContext";
import { dict } from "@/lib/translations";
import { withBasePath } from "@/lib/basePath";
import s from "./ServicesFX30.module.css";

/*
 * Teste (/teste): Serviços como o desenho técnico da câmera desmontada, peça
 * por peça. As peças saem de um desenho de linhas (public/fx30): cada uma é
 * recortada no navegador e vira máscara, então a cor do traço vem do CSS.
 * Entrando na tela, a câmera montada se abre (vista explodida) e depois passa por
 * cinco etapas, uma por serviço: a peça daquele serviço sai do eixo e acende,
 * a palavra da etapa aparece grande atrás, as outras peças recuam.
 */

type L = { pt: string; en: string };
type Part = { n: string; piece: L; name: L; word: L; desc: L };

const PARTS: Part[] = [
  {
    n: "01",
    piece: { pt: "Lente", en: "Lens" },
    name: { pt: "Estratégia", en: "Strategy" },
    word: { pt: "Estratégia", en: "Strategy" },
    desc: {
      pt: "Define o enquadramento: o que merece ser feito. Leitura do número, plano por fase, pauta com função e meta que dá para defender.",
      en: "Sets the frame: what deserves to be made. Reading the numbers, a phased plan, content with a job and a target you can defend.",
    },
  },
  {
    n: "02",
    piece: { pt: "Tampa de comandos", en: "Control deck" },
    name: { pt: "Direção", en: "Direction" },
    word: { pt: "Direção", en: "Direction" },
    desc: {
      pt: "Onde está o REC: o que a peça mostra e por quê. Roteiro, formato autoral, edição e motion para que cada vídeo diga o que precisa.",
      en: "Where the REC button lives: what the piece shows, and why. Script, original formats, editing and motion so every video says what it needs to.",
    },
  },
  {
    n: "03",
    piece: { pt: "Estrutura interna", en: "Inner frame" },
    name: { pt: "Sistema", en: "System" },
    word: { pt: "Sistema", en: "System" },
    desc: {
      pt: "A estrutura que faz o time andar sem depender de uma pessoa: quadro, padrões, capacidade, briefing com dono e prazo.",
      en: "The structure that keeps the team moving without depending on one person: board, standards, capacity, briefs with an owner and a date.",
    },
  },
  {
    n: "04",
    piece: { pt: "Placa e sensor", en: "Board and sensor" },
    name: { pt: "IA no processo", en: "AI in the process" },
    word: { pt: "IA", en: "AI" },
    desc: {
      pt: "Atravessa as outras peças: pesquisa, primeira montagem e ferramentas internas. O critério continua humano.",
      en: "Runs through every other part: research, first assembly and in-house tools. The judgment stays human.",
    },
  },
  {
    n: "05",
    piece: { pt: "Chassi e cartão", en: "Chassis and card" },
    name: { pt: "Auditoria", en: "Audit" },
    word: { pt: "Auditoria", en: "Audit" },
    desc: {
      pt: "O que fica registrado: o que saiu, o que funcionou e o que eu mesmo errei. A operação aprende com o próprio histórico.",
      en: "What gets recorded: what shipped, what worked and what I got wrong. The operation learns from its own history.",
    },
  },
];

// Desenho técnico (public/fx30/Câmera e lente em vista explodida.png): linhas
// pretas sobre fundo transparente. Cada peça vira duas máscaras: o traço e o
// preenchimento (o miolo fechado da peça), para que uma peça na frente esconda
// as linhas da de trás, como num desenho de linhas ocultas.
const SRC = encodeURI("/fx30/Câmera e lente em vista explodida.png");
// [x, y, largura, altura] no desenho; comp: a peça é o maior traço contínuo
// do recorte (as peças do corpo se sobrepõem na vertical)
type Cut = { g: number; r: [number, number, number, number]; comp?: boolean; tag?: boolean };
const PIECES: Cut[] = [
  { g: 4, r: [479, 1128, 420, 256], comp: true, tag: true },
  { g: 3, r: [500, 1006, 392, 168], comp: true, tag: true },
  { g: 2, r: [494, 880, 390, 158], comp: true, tag: true },
  { g: 1, r: [477, 711, 458, 212], comp: true, tag: true },
  { g: 0, r: [552, 624, 288, 122] },
  { g: 0, r: [552, 529, 288, 95] },
  { g: 0, r: [552, 351, 288, 178], tag: true },
  { g: 0, r: [552, 242, 288, 109] },
  { g: 0, r: [552, 19, 288, 223] },
];
// vistas ortogonais da câmera montada, ao lado da explosão
const VIEWS: { r: [number, number, number, number]; label: L }[] = [
  { r: [74, 357, 350, 228], label: { pt: "Vista frontal", en: "Front view" } },
  { r: [77, 700, 338, 171], label: { pt: "Vista superior", en: "Top view" } },
  { r: [75, 1048, 336, 216], label: { pt: "Vista lateral", en: "Side view" } },
];
// área do desenho ocupada pela explosão
const X0 = 470, Y0 = 10, W = 470, H = 1380;
const CY = Y0 + H / 2;

type Masks = { line: string; fill: string };

function cut(img: HTMLImageElement, [x, y, w, h]: [number, number, number, number], comp = false): Masks {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.drawImage(img, x, y, w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h);
  const px = d.data;
  const N = w * h;
  const ink = new Uint8Array(N);
  for (let i = 0; i < N; i++) ink[i] = px[i * 4 + 3] > 40 ? 1 : 0;
  // traço engrossado 2px: fecha pequenas falhas para achar peça e miolo
  const thick = new Uint8Array(N);
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      if (!ink[yy * w + xx]) continue;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const X = xx + dx, Y = yy + dy;
          if (X >= 0 && Y >= 0 && X < w && Y < h) thick[Y * w + X] = 1;
        }
    }
  const flood = (seed: number[], pass: (i: number) => boolean) => {
    const seen = new Uint8Array(N);
    const st = seed.filter(pass);
    st.forEach((i) => (seen[i] = 1));
    while (st.length) {
      const i = st.pop()!;
      const xx = i % w, yy = (i / w) | 0;
      const nb = [xx > 0 ? i - 1 : -1, xx < w - 1 ? i + 1 : -1, yy > 0 ? i - w : -1, yy < h - 1 ? i + w : -1];
      for (const j of nb) if (j >= 0 && !seen[j] && pass(j)) {
        seen[j] = 1;
        st.push(j);
      }
    }
    return seen;
  };
  // peça = maior traço contínuo (quando o recorte pega pedaços das vizinhas)
  let keep = thick;
  if (comp) {
    const lab = new Int32Array(N);
    let best = 0, bestN = 0, n = 0;
    for (let i = 0; i < N; i++) {
      if (!thick[i] || lab[i]) continue;
      n++;
      let size = 0;
      const st = [i];
      lab[i] = n;
      while (st.length) {
        const k = st.pop()!;
        size++;
        const xx = k % w, yy = (k / w) | 0;
        const nb = [xx > 0 ? k - 1 : -1, xx < w - 1 ? k + 1 : -1, yy > 0 ? k - w : -1, yy < h - 1 ? k + w : -1];
        for (const j of nb) if (j >= 0 && thick[j] && !lab[j]) {
          lab[j] = n;
          st.push(j);
        }
      }
      if (size > bestN) {
        bestN = size;
        best = n;
      }
    }
    keep = new Uint8Array(N);
    for (let i = 0; i < N; i++) keep[i] = lab[i] === best ? 1 : 0;
  }
  // miolo: tudo que o fundo vindo da borda não alcança
  const border: number[] = [];
  for (let xx = 0; xx < w; xx++) border.push(xx, (h - 1) * w + xx);
  for (let yy = 0; yy < h; yy++) border.push(yy * w, yy * w + w - 1);
  const outside = flood(border, (i) => !keep[i]);
  const line = g.createImageData(w, h);
  const fill = g.createImageData(w, h);
  for (let i = 0; i < N; i++) {
    const a = keep[i] ? px[i * 4 + 3] : 0;
    line.data[i * 4] = line.data[i * 4 + 1] = line.data[i * 4 + 2] = 255;
    line.data[i * 4 + 3] = a;
    fill.data[i * 4] = fill.data[i * 4 + 1] = fill.data[i * 4 + 2] = 255;
    fill.data[i * 4 + 3] = outside[i] ? 0 : 255;
  }
  const out = (im: ImageData) => {
    g.putImageData(im, 0, 0);
    return c.toDataURL("image/png");
  };
  return { line: out(line), fill: out(fill) };
}

async function cutAll() {
  const img = new Image();
  img.src = withBasePath(SRC);
  await img.decode();
  return {
    pieces: PIECES.map((p) => cut(img, p.r, p.comp)),
    views: VIEWS.map((v) => cut(img, v.r, true).line),
  };
}

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export default function ServicesFX30() {
  const { lang } = useLanguage();
  const wrap = useRef<HTMLElement>(null);
  const [art, setArt] = useState<{ pieces: Masks[]; views: string[] } | null>(null);
  const [e, setE] = useState(0);
  const [act, setAct] = useState(-1);
  const [hover, setHover] = useState(-1);

  useEffect(() => {
    let alive = true;
    cutAll()
      .then((u) => alive && setArt(u))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = wrap.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const run = r.height - window.innerHeight;
        const p = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 0;
        // abre enquanto a seção entra na tela: montada só no primeiro instante
        const enter = (window.innerHeight - r.top) / window.innerHeight;
        setE(ease((enter - 0.15) / 0.6));
        setAct(p < 0.04 ? -1 : Math.min(PARTS.length - 1, Math.floor(((p - 0.04) / 0.92) * PARTS.length)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const on = hover >= 0 ? hover : act;

  return (
    <section ref={wrap} id="services" className={s.wrap} data-scene="04" data-scene-label={t({ pt: "Serviços", en: "Services" }, lang)}>
      <div className={s.stick}>
        <div className={s.copy}>
          <div className={s.eyebrow}>{t(dict.servicesEyebrow, lang)}</div>
          <h2 className={s.head}>{t({ pt: "Uma operação, cinco peças.", en: "One operation, five parts." }, lang)}</h2>
          <ol className={s.list}>
            {PARTS.map((p, i) => (
              <li
                key={p.n}
                className={`${s.item} ${on === i ? s.itemOn : ""}`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(-1)}
              >
                <span className={s.n}>{p.n}</span>
                <span className={s.txt}>
                  <span className={s.name}>{t(p.name, lang)}</span>
                  <span className={s.piece}>{t(p.piece, lang)}</span>
                  <span className={s.desc}>{t(p.desc, lang)}</span>
                </span>
              </li>
            ))}
          </ol>
          <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener" className="svc-cta-btn">
            {t(dict.servicesCta, lang)}
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M2.5 6H9.5M6.5 3L9.5 6L6.5 9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>

        <div className={s.stage}>
          {/* a palavra da etapa, grande, atrás da câmera */}
          {PARTS.map((p, i) => (
            <span key={p.n} className={`${s.word} ${on === i ? s.wordOn : ""}`} aria-hidden="true">
              {t(p.word, lang)}
            </span>
          ))}

          {/* vistas da câmera montada */}
          <div className={s.views} aria-hidden="true">
            {art &&
              VIEWS.map((v, i) => (
                <figure key={i} className={s.view} style={{ aspectRatio: `${v.r[2]} / ${v.r[3]}` }}>
                  <span className={s.ln} style={{ WebkitMaskImage: `url(${art.views[i]})`, maskImage: `url(${art.views[i]})` }} />
                  <figcaption>{t(v.label, lang)}</figcaption>
                </figure>
              ))}
          </div>

          <div
            className={s.cam}
            role="img"
            aria-label={t({ pt: "Desenho técnico da câmera desmontada: cada peça é um serviço", en: "Technical drawing of the camera taken apart: each part is a service" }, lang)}
          >
            <span className={s.axis} aria-hidden="true" />
            {art &&
              PIECES.map((pc, i) => {
                const [x, y, w, h] = pc.r;
                const cy = y + h / 2;
                // montada: as peças se juntam perto do centro (y comprimido)
                const collapse = (cy - CY) * -0.6 * (1 - e);
                // etapa ativa: a peça abre espaço, as outras se afastam dela
                const gap = on < 0 ? 0 : pc.g < on ? -26 : pc.g > on ? 26 : 0;
                const out = on === pc.g ? 22 : 0;
                const m = art.pieces[i];
                const style = {
                  left: `${((x - X0) / W) * 100}%`,
                  top: `${((y - Y0) / H) * 100}%`,
                  width: `${(w / W) * 100}%`,
                  height: `${(h / H) * 100}%`,
                  transform: `translate(${((out / w) * 100).toFixed(2)}%, ${(((collapse + gap) / h) * 100).toFixed(2)}%)`,
                };
                const cls = `${s.pc} ${on === pc.g ? s.pcOn : on >= 0 ? s.pcDim : ""}`;
                return (
                  <div key={i} className={cls} style={style} onMouseEnter={() => setHover(pc.g)} onMouseLeave={() => setHover(-1)}>
                    <span className={s.fill} style={{ WebkitMaskImage: `url(${m.fill})`, maskImage: `url(${m.fill})` }} />
                    <span className={s.ln} style={{ WebkitMaskImage: `url(${m.line})`, maskImage: `url(${m.line})` }} />
                    {pc.tag && (
                      <span className={s.tag} style={{ opacity: e }}>
                        <i />
                        <b>{PARTS[pc.g].n}</b>
                      </span>
                    )}
                  </div>
                );
              })}
          </div>

          {/* carimbo da prancha */}
          <div className={s.stamp} aria-hidden="true">
            <span>SONY FX30 · {t({ pt: "Vista explodida", en: "Exploded view" }, lang)}</span>
            <span>{t({ pt: "Operação de conteúdo", en: "Content operation" }, lang)}</span>
            <span>AUÊ · 1:1</span>
          </div>

          {/* número da etapa */}
          <div className={s.counter} aria-hidden="true">
            <b>{on >= 0 ? PARTS[on].n : "00"}</b> / 05
          </div>
        </div>
      </div>
    </section>
  );
}
