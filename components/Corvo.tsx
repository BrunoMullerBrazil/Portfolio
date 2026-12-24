"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { withBasePath } from "@/lib/basePath";

// ── O corvo: mora no quadro âmbar da galeria e guia a primeira visita ──

export type CorvoPose = "idle" | "blink" | "sip" | "look" | "doze" | "wave" | "startle";
const POSES: CorvoPose[] = ["idle", "blink", "sip", "look", "doze", "wave", "startle"];
const src = (p: string) => withBasePath(`/corvo/${p}.webp`);

export function CorvoTile({ force, hop, onClick, lang }: { force: CorvoPose | null; hop: boolean; onClick: () => void; lang: "pt" | "en" }) {
  const [pose, setPose] = useState<CorvoPose>("idle");
  const idleSince = useRef(Date.now());
  const hover = useRef(false);

  // ciclo parado: pisca, bebe, olha para trás; cochila se ninguém aparece
  useEffect(() => {
    if (force) return;
    let alive = true;
    let t: number;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      if (!alive) return;
      if (hover.current) { t = window.setTimeout(tick, 800); return; }
      if (Date.now() - idleSince.current > 28000) { setPose("doze"); t = window.setTimeout(tick, 1500); return; }
      const r = Math.random();
      const [p, d] = r < 0.5 ? (["blink", 160] as const) : r < 0.78 ? (["sip", 1300] as const) : (["look", 1500] as const);
      setPose(p);
      t = window.setTimeout(() => { if (!alive) return; setPose("idle"); t = window.setTimeout(tick, 2600 + Math.random() * 3200); }, d);
    };
    if (!reduce) t = window.setTimeout(tick, 2200);
    return () => { alive = false; window.clearTimeout(t); };
  }, [force]);

  const shown = force || pose;
  return (
    <button
      type="button"
      className={"arc-crow" + (hop ? " hop" : "")}
      data-cursor="click"
      aria-label={lang === "en" ? "The crow, the gallery's set assistant" : "O corvo, assistente de set da galeria"}
      onClick={onClick}
      onPointerEnter={() => { hover.current = true; idleSince.current = Date.now(); if (!force) setPose("wave"); }}
      onPointerLeave={() => { hover.current = false; idleSince.current = Date.now(); if (!force) setPose("idle"); }}
    >
      <span className="arc-crow-stage">
        {POSES.map((p) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={p} src={src(p)} alt="" className={p === shown ? "on" : ""} draggable={false} />
        ))}
      </span>
    </button>
  );
}

// ── Na home: depois da abertura ele surge de trás do vídeo, dá uns passos pela
// borda de cima e para com o café. A rolagem o manda de volta. Quando o
// loader toca inteiro, quem o traz é a chegada do vídeo (heroArrival.ts), e
// daqui saem só os desenhos: evento "crow:act". ──
const STEP_MS = 80; // um quadro da caminhada
const STEP = 1 / 15; // quanto ele anda por quadro, em larguras do corpo
export function CorvoHero() {
  const root = useRef<HTMLElement>(null);
  const [up, setUp] = useState(false);
  const [walking, setWalking] = useState(false);
  const [pose, setPose] = useState<CorvoPose>("idle");
  useEffect(() => {
    const el = root.current;
    const host = el?.parentElement;
    if (!el || !host) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let t = 0, iv = 0, shown = false, walked = false;
    const later = (ms: number, fn: () => void) => { t = window.setTimeout(fn, ms); };
    const atTop = () => window.scrollY < window.innerHeight * 0.04;
    const place = (x: number) => { el.style.left = x.toFixed(1) + "px"; };
    // o quanto cabe andar para cada lado do centro do card
    const room = () => Math.max(0, (parseFloat(getComputedStyle(host).getPropertyValue("--cw")) || 0) / 2 - host.offsetWidth / 2 - 6);
    const idle = () => {
      setPose("idle");
      later(2200 + Math.random() * 2800, () => {
        const r = Math.random();
        const [p, d] = r < 0.5 ? (["blink", 160] as const) : r < 0.8 ? (["sip", 1300] as const) : (["look", 1500] as const);
        setPose(p);
        later(d, idle);
      });
    };
    const walk = () => {
      const w = host.offsetWidth, to = room();
      let x = -to;
      if (to < w * 0.3) { place(0); idle(); return; }
      setWalking(true);
      iv = window.setInterval(() => {
        x = Math.min(to, x + w * STEP);
        place(x);
        if (x >= to) { window.clearInterval(iv); walked = true; setWalking(false); idle(); }
      }, STEP_MS);
    };
    const show = () => {
      if (shown || !atTop()) return;
      shown = true;
      window.clearTimeout(t);
      place(reduce || walked ? room() : -room());
      setPose("idle");
      setUp(true);
      if (!reduce) later(walked ? 600 : 750, walked ? idle : walk);
    };
    const hide = () => {
      if (!shown) return;
      shown = false;
      window.clearTimeout(t);
      window.clearInterval(iv);
      setWalking(false);
      setUp(false);
    };
    let ready = false;
    let wait = 0;
    const onScroll = () => {
      if (!atTop()) { window.clearTimeout(wait); wait = 0; hide(); }
      else if (ready && !shown && !wait) wait = window.setTimeout(() => { wait = 0; show(); }, 350);
    };
    const start = () => { ready = true; if (shown) return; wait = window.setTimeout(() => { wait = 0; show(); }, reduce ? 0 : 1100); };
    const mo = new MutationObserver(() => { if (document.body.classList.contains("site-ready")) { mo.disconnect(); start(); } });
    if (document.body.classList.contains("site-ready")) start();
    else mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("scroll", onScroll, { passive: true });
    const onAct = (e: Event) => {
      const phase = (e as CustomEvent<string>).detail;
      window.clearTimeout(wait); wait = 0;
      window.clearTimeout(t);
      window.clearInterval(iv);
      if (phase === "off") { host.classList.remove("act"); place(room()); hide(); return; }
      shown = walked = true;
      if (phase === "wait") { setUp(false); return; } // fora de cena até o vídeo chegar
      host.classList.toggle("act", phase !== "rest");
      setUp(true);
      setPose("idle");
      setWalking(phase === "walk");
      place(phase === "rest" ? room() : 0);
      if (phase === "rest") idle();
    };
    host.addEventListener("crow:act", onAct);
    return () => {
      mo.disconnect();
      host.removeEventListener("crow:act", onAct);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(t); window.clearTimeout(wait); window.clearInterval(iv);
    };
  }, []);
  // o pai recorta tudo abaixo da borda do card e recebe o "up" da subida
  useEffect(() => { root.current?.parentElement?.classList.toggle("up", up); }, [up]);
  return (
    <i ref={root}>
      {POSES.filter((p) => p !== "startle" && p !== "doze" && p !== "wave").map((p) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={p} src={src(p)} alt="" className={!walking && p === pose ? "on" : ""} draggable={false} />
      ))}
      <b className={walking ? "on" : ""} style={{ backgroundImage: `url("${withBasePath("/corvo/passos.webp")}")` }} />
    </i>
  );
}

// durante a fala ele sai do quadro e fica em pé na borda da caixa
function CorvoPerch() {
  const [pose, setPose] = useState<CorvoPose>("wave");
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setPose("idle"); return; }
    let t = 0;
    const rest = () => { setPose("idle"); t = window.setTimeout(act, 2200 + Math.random() * 2800); };
    const act = () => {
      const r = Math.random();
      const [p, d] = r < 0.5 ? (["blink", 160] as const) : r < 0.8 ? (["look", 1500] as const) : (["sip", 1300] as const);
      setPose(p);
      t = window.setTimeout(rest, d);
    };
    t = window.setTimeout(rest, 1100);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <span className="crow-perch" aria-hidden="true">
      {POSES.map((p) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={p} src={src(p)} alt="" className={p === pose ? "on" : ""} draggable={false} />
      ))}
    </span>
  );
}

// ── O corvo nas casas vazias da grade: enquanto a pessoa rola, ele surge no
// espaço de cor, avisa com "!" e solta uma frase. Só um por vez, e nunca junto
// com o corvo do quadro "Sem recorte.". Se a pessoa fica parada ali, ele sai
// para dar uma volta: atravessa o quadro andando e reaparece no espaço vizinho
// da mesma linha, quando existe um à vista, ou no mesmo. ──
type Spot = { c: number; r: number };
type Scene = { i: number; walks: number; dir: -1 | 0 | 1 };
const OFF: Scene = { i: -1, walks: 0, dir: 0 };
type Line = { pt: string; en: string };
const HINT: Line = { pt: "Passa o mouse num quadro. Ele acorda.", en: "Hover a frame. It wakes up." };
const COFFEE: Line = { pt: "Pausa pro café. Pode rolar.", en: "Coffee break. Keep scrolling." };
const END: Line = { pt: "Chegou no fim. Bora conversar?", en: "That's the end. Shall we talk?" };
const WALKED: Line = { pt: "Dei uma volta. Café intacto.", en: "Took a walk. Coffee intact." };
const MAX_WALKS = 3;
const BACK: Line = { pt: "Voltou? Gostou de algum.", en: "Back again? You liked one." };

export function CorvoSpots({ spots, lang, paused }: { spots: Spot[]; lang: "pt" | "en"; paused: boolean }) {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  // quem está em cena, quantas voltas já deu e para que lado anda (0 = parado)
  const [scene, setScene] = useState<Scene>(OFF);
  const seen = useRef(new Map<Element, number>());
  const gap = useRef(0);
  const sig = spots.map((s) => s.r + "," + s.c).join("|");

  useEffect(() => {
    setScene(OFF);
    seen.current.clear();
    const els = refs.current.slice(0, spots.length).filter((x): x is HTMLDivElement => !!x);
    if (!els.length || paused) return;
    const vis = (el: Element) => seen.current.get(el) || 0;
    const home = els[0].closest(".arc-grid")?.querySelector(".arc-crow") || null;
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => seen.current.set(e.target, e.intersectionRatio));
        setScene((cur) => {
          if (home && vis(home) > 0.2) return OFF;
          // quem já está em cena fica até quase sair; senão entra o mais visível
          if (cur.i >= 0 && vis(els[cur.i]) > 0.3) return cur;
          let best = -1, top = 0.6;
          els.forEach((el, i) => { if (vis(el) >= top) { top = vis(el); best = i; } });
          return best < 0 ? OFF : { i: best, walks: 0, dir: 0 };
        });
      },
      { threshold: [0, 0.2, 0.3, 0.6, 0.8, 1] }
    );
    els.forEach((el) => io.observe(el));
    if (home) io.observe(home);
    return () => { io.disconnect(); window.clearTimeout(gap.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, paused]);

  // o espaço vizinho na mesma linha, se estiver à vista
  const neighbor = (i: number) => {
    const n = spots.findIndex((s, k) => k !== i && s.r === spots[i].r && (seen.current.get(refs.current[k] as Element) || 0) >= 0.6);
    return n < 0 ? i : n;
  };
  const leave = (i: number) =>
    setScene((cur) => (cur.i !== i || cur.dir || cur.walks >= MAX_WALKS ? cur : { ...cur, dir: spots[neighbor(i)].c < spots[i].c ? -1 : 1 }));
  const arrive = (i: number) => {
    const to = neighbor(i);
    window.clearTimeout(gap.current);
    gap.current = window.setTimeout(
      () => setScene((cur) => (cur.i === i && cur.dir ? { i: to, walks: cur.walks + 1, dir: 0 } : cur)),
      to === i ? 500 : 900
    );
  };

  return (
    <>
      {spots.map((s, i) => {
        const here = scene.i === i;
        return (
          <div key={s.r + "-" + s.c} ref={(el) => { refs.current[i] = el; }} className="arc-spot" aria-hidden="true"
            style={{ gridColumn: `${s.c + 1} / span 1`, gridRow: `${s.r + 1} / span 1` }}>
            <CorvoPeek on={here && !scene.dir} walks={here ? scene.walks : 0} index={i} lang={lang} onRest={leave} />
            {here && scene.dir !== 0 && (
              <span className={"crow-walk" + (scene.dir < 0 ? " back" : "")}>
                <span className="crow-walk-go" onAnimationEnd={(e) => { if (e.target === e.currentTarget) arrive(i); }}>
                  <span className="crow-walk-legs" style={{ backgroundImage: `url("${withBasePath("/corvo/passos.webp")}")` }} />
                </span>
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}

function CorvoPeek({ on, walks, index, lang, onRest }: { on: boolean; walks: number; index: number; lang: "pt" | "en"; onRest: (i: number) => void }) {
  const [face, setFace] = useState<CorvoFace>("neutro");
  const [say, setSay] = useState<"" | "alert" | "talk">("");
  const [typed, setTyped] = useState(0);
  const [line, setLine] = useState("");
  const visits = useRef(0);
  const rested = useRef(onRest);
  rested.current = onRest;

  useEffect(() => {
    if (!on) { setSay(""); return; }
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    // a primeira casa ensina a usar a grade; as que sobram ficam no fim dela
    const lines = [index > 0 ? END : canHover ? HINT : COFFEE, BACK, COFFEE];
    const text = (walks ? WALKED : lines[visits.current % lines.length])[lang];
    if (!walks) visits.current += 1;
    setLine(text);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFace("animado"); setTyped(text.length); setSay("talk");
      return;
    }
    const ts: number[] = [];
    let type = 0;
    const at = (ms: number, fn: () => void) => ts.push(window.setTimeout(fn, ms));
    setTyped(0);
    if (walks < MAX_WALKS) at(walks > 1 ? 4500 : 1050 + text.length * 30 + 5200, () => rested.current(index));
    if (walks > 1) {
      // já contou da volta: das próximas vezes só aparece
      setFace("animado");
      at(700, () => setFace("sorriso"));
      at(3000, () => setFace("neutro"));
      return () => ts.forEach((x) => window.clearTimeout(x));
    }
    // sobe com cara de sono, percebe a pessoa, fala e termina sorrindo
    setFace("neutro");
    at(380, () => { setFace("animado"); setSay("alert"); });
    at(1050, () => {
      setSay("talk");
      let i = 0;
      type = window.setInterval(() => { i += 1; setTyped(i); if (i >= text.length) window.clearInterval(type); }, 30);
    });
    const rest = (ms: number, f: CorvoFace) => at(ms, () => { setFace(f); rest(2400 + Math.random() * 2000, f === "neutro" ? "animado" : "neutro"); });
    at(1050 + text.length * 30 + 150, () => { setFace("sorriso"); rest(2600, "animado"); });
    return () => { ts.forEach((x) => window.clearTimeout(x)); window.clearInterval(type); };
  }, [on, walks, index, lang]);

  return (
    <span className={"crow-peek" + (on ? " on" : "")}>
      <span className="crow-peek-bird">
        {FACES.map((f) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f} src={withBasePath(`/corvo/retrato-${f}.webp`)} alt="" className={f === face ? "on" : ""} loading="lazy" draggable={false} />
        ))}
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={"crow-peek-alert" + (say === "alert" ? " on" : "")} src={withBasePath("/corvo/balao-alerta.webp")} alt="" draggable={false} />
      <span className={"crow-peek-say" + (say === "talk" ? " on" : "")} style={{ borderImageSource: `url("${withBasePath("/corvo/balao-fala.webp")}")` }}>
        <span className="crow-peek-txt">{line.slice(0, typed)}<span className="crow-ghost">{line.slice(typed)}</span></span>
      </span>
    </span>
  );
}

export type CorvoFace = "neutro" | "animado" | "sorriso";
const FACES: CorvoFace[] = ["neutro", "animado", "sorriso"];
export type CorvoButton = { label: string; primary?: boolean; onClick: () => void };

export function CorvoDialog({ face, title, sub, buttons, onClose, lang, perch = true }: {
  face: CorvoFace; title: string; sub?: string; buttons: CorvoButton[]; onClose: () => void; lang: "pt" | "en"; perch?: boolean;
}) {
  const [typed, setTyped] = useState(0);
  const [shown, setShown] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(r); }, []);
  // a fala aparece letra a letra, como num jogo
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setTyped(title.length); return; }
    setTyped(0);
    let i = 0;
    const id = window.setInterval(() => { i += 1; setTyped(i); if (i >= title.length) window.clearInterval(id); }, 26);
    return () => window.clearInterval(id);
  }, [title]);
  const done = typed >= title.length;
  const skip = useCallback(() => setTyped(title.length), [title]);
  return (
    <div className={"crow-dlg" + (shown ? " in" : "")} role="dialog" aria-live="polite" aria-label={lang === "en" ? "The crow" : "O corvo"} onClick={(e) => { e.stopPropagation(); if (!done) skip(); }}>
      {perch && <CorvoPerch />}
      <div className="crow-face">
        <span className="crow-face-box" />
        {FACES.map((f) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f} src={withBasePath(`/corvo/retrato-${f}.webp`)} alt="" className={f === face ? "on" : ""} draggable={false} />
        ))}
      </div>
      <div className="crow-txt">
        <p className="crow-who">
          <span className="crow-name">{lang === "en" ? "Crow" : "Corvo"}</span>
          <span className="crow-role">{lang === "en" ? "Set assistant" : "Assistente de set"}</span>
        </p>
        <p className="crow-line" aria-label={title}>
          <span aria-hidden="true">{title.slice(0, typed)}</span>
          <span aria-hidden="true" className="crow-ghost">{title.slice(typed)}</span>
        </p>
        {sub && <p className={"crow-sub" + (done ? " on" : "")}>{sub}</p>}
        <div className={"crow-btns" + (done ? " on" : "")}>
          {buttons.map((b, i) => (
            <button key={i} type="button" className={"crow-btn" + (b.primary ? " pri" : "")} data-cursor="click" onClick={(e) => { e.stopPropagation(); b.onClick(); }}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="crow-x" data-cursor="click" aria-label={lang === "en" ? "Close" : "Fechar"} onClick={(e) => { e.stopPropagation(); onClose(); }}>
        <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
