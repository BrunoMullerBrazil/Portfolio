"use client";

import { useEffect, useRef } from "react";
import { LOGO_BODY, LOGO_DOTS } from "./Logo";
import { heroIntro } from "@/lib/heroIntro";

/*
 * Loader — o nome é a barra.
 *
 * "Müller" começa apagado e enche da esquerda para a direita com o que já
 * carregou de verdade (fontes e página). Cheio, as letras viram janela para a
 * home e a câmera entra por uma haste do M até ela tomar a tela.
 *
 * O vídeo não faz parte disso: quando ele começa a tocar, o corvo entra e o
 * puxa até o lugar (lib/heroIntro.ts, heroArrival.ts). A pessoa já está lendo
 * a home e nunca espera por ele.
 */

const VB = { x: 160, y: 720, w: 1700, h: 480 };
// miolo da haste do M, em unidades do logo, e a folga em volta dele
const DIVE = { x: 762, y: 917, room: 58 };
const SLANT = 175; // a frente da barra tem a inclinação das letras

// barra (segundos)
const BAR_MIN = 1.0; // com tudo em cache a barra ainda se lê
const BAR_MIN_QUICK = 0.4; // volta na mesma visita
const PAGE_WAIT = 3.4; // depois disso abre com o que tiver
const REEL_WAIT = 2500; // ms com a home aberta; depois o corvo traz o card assim mesmo

// passagem (segundos depois da barra cheia)
const P_WINDOW = [0.42, 0.72]; // branco → janela, já crescendo
const P_DIVE = [0.18, 0.92];
const P_SITE = 0.5; // o texto da home entra ainda visto pela letra
const MASK_PAD = 120; // sobra em volta da tela, para o desfoque não abrir a borda
const P_FADE = 0.55; // saída sem mergulho (página já rolada)

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const span = (t: number, [a, b]: number[]) => clamp01((t - a) / (b - a));
const inOut = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4);
const outQuart = (x: number) => 1 - (1 - x) ** 4;

export default function Loader() {
  const loaderRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<SVGPolygonElement>(null);
  const markRef = useRef<SVGSVGElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const maskRef = useRef<SVGSVGElement>(null);
  const holeRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const loader = loaderRef.current;
    const center = centerRef.current;
    const bar = barRef.current;
    const mark = markRef.current;
    const back = backRef.current;
    const mask = maskRef.current;
    const hole = holeRef.current;
    if (!loader || !center || !bar || !mark || !back || !mask || !hole) return;

    let finished = false;
    let raf = 0;
    const offs: (() => void)[] = [];
    let reelWait = 0;

    function done(landed = false) {
      if (finished) return;
      finished = true;
      // só conta como vista quando chegou ao fim
      try {
        sessionStorage.setItem("muller-intro", "1");
      } catch {}
      cancelAnimationFrame(raf);
      clearTimeout(failsafe);
      if (landed) {
        if (got.video) callCrow();
        else reelWait = window.setTimeout(callCrow, REEL_WAIT);
      } else {
        offs.forEach((f) => f());
        heroIntro.drop();
        document.body.classList.add("site-ready", "media-ready");
      }
      loader!.style.display = "none";
    }
    let called = false;
    function callCrow() {
      if (called) return;
      called = true;
      clearTimeout(reelWait);
      offs.forEach((f) => f());
      heroIntro.land();
    }
    // o que já carregou
    const got = { fonts: false, page: false, video: false };
    const failsafe = window.setTimeout(() => done(), 9000);

    if (window.matchMedia("(prefers-reduced-motion:reduce)").matches) {
      done();
      return;
    }

    let quick = false;
    try {
      quick = sessionStorage.getItem("muller-intro") === "1";
    } catch {}

    document.fonts?.ready.then(() => (got.fonts = true));
    if (document.readyState === "complete") got.page = true;
    else {
      const onLoad = () => (got.page = true);
      window.addEventListener("load", onLoad, { once: true });
      offs.push(() => window.removeEventListener("load", onLoad));
    }
    // o player do Vimeo avisa quando está pronto e quando a imagem anda
    const reel = document.querySelector<HTMLIFrameElement>("#heroMedia iframe");
    const onMessage = (e: MessageEvent) => {
      if (!reel || e.source !== reel.contentWindow || !/^https:\/\/player\.vimeo\.com$/.test(e.origin)) return;
      let m: { event?: string } = {};
      try {
        m = typeof e.data === "string" ? JSON.parse(e.data) : e.data || {};
      } catch {
        return;
      }
      if (m.event === "ready") {
        for (const value of ["playing", "timeupdate", "playProgress"])
          reel.contentWindow?.postMessage(JSON.stringify({ method: "addEventListener", value }), e.origin);
      } else if (m.event === "playing" || m.event === "timeupdate" || m.event === "playProgress") {
        got.video = true;
        if (finished) callCrow();
      }
    };
    window.addEventListener("message", onMessage);
    offs.push(() => window.removeEventListener("message", onMessage));

    const target = () => 0.2 + (got.fonts ? 0.3 : 0) + (got.page ? 0.5 : 0);

    // ── geometria ──
    const vw = window.innerWidth, vh = window.innerHeight;
    const box = mark.getBoundingClientRect();
    const s0 = box.width / VB.w;
    const from = { x: box.left + (DIVE.x - VB.x) * s0, y: box.top + (DIVE.y - VB.y) * s0 };
    const s1 = Math.max(Math.hypot(vw, vh) / 2 / DIVE.room, s0);

    function setBar(p: number) {
      const x = VB.x - SLANT + p * (VB.w + SLANT * 2);
      const l = VB.x - SLANT * 2, t = VB.y - 40, b = VB.y + VB.h + 40;
      bar!.setAttribute("points", `${l},${t} ${x + SLANT / 2},${t} ${x - SLANT / 2},${b} ${l},${b}`);
    }
    function setHole(k: number) {
      const s = s0 * Math.pow(s1 / s0, k ** 1.7);
      const e = inOut(k);
      hole!.setAttribute("transform", `translate(${lerp(from.x, vw / 2, e) + MASK_PAD} ${lerp(from.y, vh / 2, e) + MASK_PAD}) scale(${s}) translate(${-DIVE.x} ${-DIVE.y})`);
      // foco de lente: a letra desfoca ao chegar perto e some ao passar pela
      // câmera; o vídeo atrás fica sempre nítido
      const blur = Math.min(34, Math.max(vw, vh) * 0.024) * clamp01((k - 0.3) / 0.6) ** 1.5;
      mask!.style.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : "";
      mask!.style.opacity = (1 - clamp01((k - 0.82) / 0.18)).toFixed(3);
      return s / s0;
    }

    let t0 = 0, last = 0, p = 0, full = 0;
    let dive = false;

    function tick(now: number) {
      if (!t0) t0 = last = now;
      const el = (now - t0) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!full) {
        const min = quick ? BAR_MIN_QUICK : BAR_MIN;
        const late = el > PAGE_WAIT;
        // esperando algo que demora, a barra segue andando devagar até quase o fim
        const real = target();
        const goal = late ? 1 : real > 0.99 ? 1 : Math.max(real, Math.min(0.94, real + Math.max(0, el - 0.8) * 0.09));
        // persegue o carregamento real sem saltar nem parar de vez
        p = Math.min(goal, p + Math.max((goal - p) * 7, 0.05) * dt, el / min);
        if (goal === 1 && p > 0.985) p = 1;
        setBar(p);
        if (p === 1) {
          full = now;
          dive = window.scrollY < 4; // só mergulha com a página no topo
          if (dive) {
            setHole(0);
            heroIntro.hold();
            document.body.classList.add("media-ready");
          } else document.body.classList.add("site-ready", "media-ready");
        }
        raf = requestAnimationFrame(tick);
        return;
      }

      const t = (now - full) / 1000;
      if (!dive) {
        loader!.style.opacity = (1 - outQuart(clamp01(t / P_FADE))).toFixed(3);
        if (t < P_FADE) raf = requestAnimationFrame(tick);
        else done();
        return;
      }

      const k = span(t, P_DIVE);
      if (t >= P_DIVE[0]) back!.style.display = "none";
      const grow = setHole(k);
      center!.style.opacity = (1 - span(t, P_WINDOW)).toFixed(3);
      center!.style.transform =
        `translate(${lerp(from.x, vw / 2, inOut(k)) - from.x}px,${lerp(from.y, vh / 2, inOut(k)) - from.y}px) scale(${grow})`;
      center!.style.filter = mask!.style.filter ? `blur(${(parseFloat(mask!.style.filter.slice(5)) / grow).toFixed(2)}px)` : "";
      if (t >= P_SITE) document.body.classList.add("site-ready");
      if (k < 1) raf = requestAnimationFrame(tick);
      else done(true);
    }

    // o zoom do nome sai do mesmo ponto que o da janela
    center.style.transformOrigin = `${from.x}px ${from.y}px`;
    setBar(0);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(failsafe);
      clearTimeout(reelWait);
      offs.forEach((f) => f());
    };
  }, []);

  const dots = LOGO_DOTS.join(" ");
  return (
    <div id="loader" ref={loaderRef} aria-hidden="true">
      <div id="ld-back" ref={backRef} />
      <svg id="ld-mask" ref={maskRef} style={{ inset: -MASK_PAD, width: `calc(100% + ${MASK_PAD * 2}px)`, height: `calc(100% + ${MASK_PAD * 2}px)` }}>
        <path ref={holeRef} fillRule="evenodd" d={`M-9000 -9000H11000V11000H-9000Z ${LOGO_BODY} ${dots}`} />
      </svg>
      <div id="ld-center" ref={centerRef}>
        <svg id="ld-logo" ref={markRef} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} xmlns="http://www.w3.org/2000/svg">
          <defs>
            <clipPath id="ld-bar">
              <polygon ref={barRef} points="0,0" />
            </clipPath>
          </defs>
          <path className="ld-track" d={`${LOGO_BODY} ${dots}`} />
          <path className="ld-fill" d={`${LOGO_BODY} ${dots}`} clipPath="url(#ld-bar)" />
        </svg>
      </div>
    </div>
  );
}
