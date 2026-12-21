"use client";

import { useEffect, useRef } from "react";

/*
 * Loop — o site termina onde começa, e a passagem é um glitch.
 *
 * O glitch distorce a própria imagem que está na tela, não desenha outra por
 * cima: quando a última tela (mesmo fundo da abertura) sobe, o fim do site
 * entorta em faixas horizontais (warp), as cores se separam (RGB) e lascas
 * de cor da paleta cortam a tela, tudo crescendo com o scroll e mais forte
 * quanto mais rápido se rola. No pico, o scroll volta ao topo e a abertura
 * chega com a mesma distorção, segura o pico e se desfaz em ~0,85 s. A distorção alta dos
 * dois lados esconde o corte (evento "site:loop", ouvido pelo Hero).
 */

// seções que entortam na saída; na chegada, a abertura
const OUT = ["#services", "#contact", "footer.credits", ".loop-bridge"];
const IN = "#hero-sticky";
const OPEN_MS = 850;
const HOLD = 0.22; // fração da chegada que segura o pico antes de desfazer
const FPS = 24;
const PALETTE = ["#1f63f2", "#f24a64", "#f5f03a", "#7cf2f2", "#f2a8f2", "#f6f6f2"];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default function LoopBridge() {
  const ref = useRef<HTMLDivElement>(null);
  const barsRef = useRef<HTMLCanvasElement>(null);
  const noiseRef = useRef<SVGFETurbulenceElement>(null);
  const warpRef = useRef<SVGFEDisplacementMapElement>(null);
  const tearRef = useRef<SVGFEFuncRElement>(null);
  const redRef = useRef<SVGFEOffsetElement>(null);
  const cyanRef = useRef<SVGFEOffsetElement>(null);

  useEffect(() => {
    const bridge = ref.current;
    const bars = barsRef.current;
    if (!bridge || !bars) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bx = bars.getContext("2d")!;

    let raf = 0;
    let armed = true;
    let opening = false;
    let openStart = 0;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let vel = 0;
    let lastJit = 0;
    let warped: HTMLElement[] = [];

    function sizeBars() {
      bars!.width = Math.round(window.innerWidth / 2);
      bars!.height = Math.round(window.innerHeight / 2);
    }
    sizeBars();

    function setTargets(els: HTMLElement[]) {
      warped.forEach((el) => {
        if (!els.includes(el)) el.style.removeProperty("filter");
      });
      warped = els;
    }

    function clear() {
      setTargets([]);
      bars!.style.visibility = "hidden";
    }

    // I: força do glitch, 0 → 1
    function paint(I: number, now: number) {
      if (I < 0.01) {
        clear();
        return;
      }
      const els = opening
        ? ([document.querySelector<HTMLElement>(IN)].filter(Boolean) as HTMLElement[])
        : OUT.map((s) => document.querySelector<HTMLElement>(s)).filter((el): el is HTMLElement => {
            if (!el) return false;
            const r = el.getBoundingClientRect();
            return r.bottom > 0 && r.top < window.innerHeight;
          });
      setTargets(els);
      const css = `url(#loop-warp) contrast(${(1 + I * 0.5).toFixed(2)}) saturate(${(1 + I * 0.8).toFixed(2)})`;
      els.forEach((el) => (el.style.filter = css));

      // muda em quadros, como vídeo: 24 vezes por segundo
      if (now - lastJit < 1000 / FPS) return;
      lastJit = now;
      const R = Math.random;
      const k = window.innerWidth / 1440;
      // faixas: largas e finas se alternam; de vez em quando um tranco maior
      const fy = 0.008 + R() * 0.07;
      noiseRef.current?.setAttribute("baseFrequency", `${(0.0006 + R() * 0.002).toFixed(4)} ${fy.toFixed(4)}`);
      noiseRef.current?.setAttribute("seed", String(Math.floor(R() * 999)));
      // rasgos: o ruído vira degraus; a maioria das fatias fica no lugar, algumas pulam
      const tear = Array.from({ length: 12 }, () => (R() < 0.5 ? 0.5 : clamp(0.5 + (R() - 0.5) * 1.6, 0, 1)).toFixed(2));
      tearRef.current?.setAttribute("tableValues", tear.join(" "));
      const kick = R() < 0.18 ? 1.8 : 1;
      warpRef.current?.setAttribute("scale", (Math.pow(I, 1.3) * 260 * k * kick).toFixed(1));
      const split = I * (10 + R() * 22) * k;
      redRef.current?.setAttribute("dx", split.toFixed(1));
      redRef.current?.setAttribute("dy", ((R() - 0.5) * I * 6).toFixed(1));
      cyanRef.current?.setAttribute("dx", (-split).toFixed(1));

      // lascas de cor da paleta cortando a tela
      const W = bars!.width;
      const H = bars!.height;
      bx.clearRect(0, 0, W, H);
      const n = I > 0.3 ? Math.floor(I * 9 * R()) : 0;
      for (let i = 0; i < n; i++) {
        bx.globalAlpha = 0.35 + R() * 0.5;
        bx.fillStyle = PALETTE[Math.floor(R() * PALETTE.length)];
        const h = 1 + R() * I * 26;
        const x = R() < 0.5 ? 0 : R() * W * 0.6;
        bx.fillRect(x, R() * H, W * (0.2 + R() * 0.8), h);
      }
      bx.globalAlpha = 1;
      bars!.style.visibility = n ? "visible" : "hidden";
    }

    function jumpToTop(now: number) {
      const lenis = window._lenis;
      if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
      else window.scrollTo(0, 0);
      lastY = 0;
      window.dispatchEvent(new Event("site:loop"));
      if (!reduced) {
        opening = true;
        openStart = now;
      }
      window.setTimeout(() => (armed = true), OPEN_MS + 200);
    }

    function frame(now: number) {
      raf = 0;
      const y = window.scrollY;
      const dt = Math.max(8, now - lastT);
      vel += (Math.abs(y - lastY) / dt - vel) * 0.3;
      lastY = y;
      lastT = now;
      const jolt = clamp((vel - 0.6) / 3, 0, 1);

      if (opening) {
        const t = clamp((now - openStart) / OPEN_MS, 0, 1);
        const fall = t < HOLD ? 1 : Math.pow(1 - (t - HOLD) / (1 - HOLD), 1.5);
        paint(fall * (1 + jolt * 0.2), now);
        if (t >= 1) {
          opening = false;
          clear();
        } else raf = requestAnimationFrame(frame);
        return;
      }

      const vh = window.innerHeight;
      const top = bridge!.getBoundingClientRect().top;
      // 0 quando a última tela entra por baixo; 1 com o topo dela a 15% da tela
      const p = (vh - top) / (vh * 0.85);
      if (armed && p >= 1) {
        armed = false;
        jumpToTop(now);
        paint(1, now);
        raf = requestAnimationFrame(frame);
        return;
      }
      if (!reduced) paint(p <= 0 ? 0 : clamp(Math.pow(p, 1.6) + jolt * 0.25 * p, 0, 1), now);
      // continua enquanto o scroll ainda corre (o Lenis desliza depois do gesto)
      if (vel > 0.01) raf = requestAnimationFrame(frame);
    }

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", sizeBars);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", sizeBars);
      if (raf) cancelAnimationFrame(raf);
      clear();
    };
  }, []);

  return (
    <>
      <div ref={ref} className="loop-bridge" aria-hidden="true" />
      <canvas ref={barsRef} className="loop-bars" aria-hidden="true" />
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <filter id="loop-warp" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          {/* ruído esticado na horizontal: vira faixas que puxam a imagem de lado */}
          <feTurbulence ref={noiseRef} type="fractalNoise" baseFrequency="0.001 0.04" numOctaves={1} seed={3} result="n" />
          <feColorMatrix in="n" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0.3 0 0 0.35  0 0 0 0 1" result="nm" />
          {/* em degraus: fatias retas com corte seco, não ondas */}
          <feComponentTransfer in="nm" result="nq">
            <feFuncR ref={tearRef} type="discrete" tableValues="0.5 0.5 0.3 0.5 0.7 0.5 0.5 0.2 0.5 0.8 0.5 0.5" />
          </feComponentTransfer>
          <feDisplacementMap ref={warpRef} in="SourceGraphic" in2="nq" scale={0} xChannelSelector="R" yChannelSelector="B" result="w" />
          {/* separação de cor: vermelho para um lado, ciano para o outro */}
          <feColorMatrix in="w" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
          <feOffset ref={redRef} in="r" dx={0} dy={0} result="ro" />
          <feColorMatrix in="w" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="gb" />
          <feOffset ref={cyanRef} in="gb" dx={0} dy={0} result="gbo" />
          <feBlend in="ro" in2="gbo" mode="screen" />
        </filter>
      </svg>
    </>
  );
}
