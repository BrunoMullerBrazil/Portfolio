"use client";

import { useEffect, useId, useRef } from "react";

/*
 * Película — põe os SVGs do elemento-pai (o logo dos créditos) com cara de projeção
 * analógica: a cada quadro (24 fps) o foco muda (às vezes nítido, às vezes
 * borrado, às vezes só na horizontal), a borda se corrói um pouco, o logo
 * treme um ou dois pixels e cintila; por cima, poeira que muda a cada quadro
 * e riscos verticais que aparecem em rajadas curtas, como película arranhada.
 * Só roda enquanto está na tela. Em movimento reduzido, nada disso acontece.
 */

const FPS = 24;

export default function FilmGrit() {
  const uid = useId().replace(/:/g, "");
  const fid = `film-grit-${uid}`;
  const rootRef = useRef<HTMLSpanElement>(null);
  const dustRef = useRef<HTMLCanvasElement>(null);
  const turbRef = useRef<SVGFETurbulenceElement>(null);
  const dispRef = useRef<SVGFEDisplacementMapElement>(null);
  const blurRef = useRef<SVGFEGaussianBlurElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const host = root?.parentElement;
    const dust = dustRef.current;
    if (!root || !host || !dust) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // o filtro vai nos SVGs do logo, não na poeira (que fica nítida por cima)
    const art = Array.from(host.querySelectorAll<SVGSVGElement>(":scope > svg"));
    art.forEach((el) => (el.style.filter = `url(#${fid})`));
    const ctx = dust.getContext("2d")!;
    let raf = 0;
    let last = 0;
    let visible = false;
    // rajada de riscos: quantos quadros faltam e onde estão as linhas
    let burst = 0;
    let gap = 8;
    let lines: number[] = [];

    function size() {
      const r = dust!.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      dust!.width = Math.max(1, Math.round(r.width * dpr));
      dust!.height = Math.max(1, Math.round(r.height * dpr));
    }

    function frame(now: number) {
      raf = visible ? requestAnimationFrame(frame) : 0;
      if (now - last < 1000 / FPS) return;
      last = now;
      const R = Math.random;

      // foco: a maior parte do tempo macio, de vez em quando nítido ou bem borrado
      const k = R();
      const bx = k < 0.15 ? 0.25 + R() * 0.3 : k > 0.86 ? 3 + R() * 2.5 : 1.1 + R() * 1.6;
      const by = R() < 0.25 ? bx * (0.3 + R() * 0.3) : bx * (0.75 + R() * 0.3); // às vezes só na horizontal
      blurRef.current?.setAttribute("stdDeviation", `${bx.toFixed(2)} ${by.toFixed(2)}`);
      turbRef.current?.setAttribute("seed", String(Math.floor(R() * 999)));
      dispRef.current?.setAttribute("scale", (2 + R() * 4).toFixed(1));
      host!.style.translate = `${((R() - 0.5) * 2.4).toFixed(2)}px ${((R() - 0.5) * 1.6).toFixed(2)}px`;
      host!.style.opacity = (0.86 + R() * 0.14).toFixed(3);

      // poeira e riscos
      const W = dust!.width;
      const H = dust!.height;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#e8e4da";
      ctx.strokeStyle = "#e8e4da";
      const n = 14 + Math.floor(R() * 22);
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = 0.25 + R() * 0.6;
        const x = R() * W;
        const y = H * (0.15 + R() * 0.85);
        const s = (0.6 + R() * 1.8) * (W / 600);
        if (R() < 0.12) {
          // fiapo
          ctx.lineWidth = Math.max(0.6, s * 0.5);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + (R() - 0.5) * 14 * s, y + (R() - 0.5) * 10 * s, x + (R() - 0.5) * 18 * s, y + (R() - 0.5) * 12 * s);
          ctx.stroke();
        } else ctx.fillRect(x, y, s, s * (0.6 + R() * 0.8));
      }
      if (burst <= 0 && --gap <= 0) {
        burst = 3 + Math.floor(R() * 3);
        gap = 8 + Math.floor(R() * 14);
        lines = Array.from({ length: 1 + Math.floor(R() * 3) }, () => W * (0.55 + R() * 0.42));
      }
      if (burst > 0) {
        burst--;
        lines.forEach((lx) => {
          ctx.globalAlpha = 0.35 + R() * 0.5;
          ctx.lineWidth = Math.max(0.7, W / 900);
          ctx.beginPath();
          const x0 = lx + (R() - 0.5) * 3;
          ctx.moveTo(x0, H * R() * 0.2);
          ctx.lineTo(x0 + (R() - 0.5) * 4, H * (0.75 + R() * 0.25));
          ctx.stroke();
        });
      }
      ctx.globalAlpha = 1;
    }

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible && !raf) {
          size();
          raf = requestAnimationFrame(frame);
        }
      },
      { rootMargin: "10% 0px" }
    );
    io.observe(host);
    window.addEventListener("resize", size);
    return () => {
      io.disconnect();
      window.removeEventListener("resize", size);
      if (raf) cancelAnimationFrame(raf);
      art.forEach((el) => el.style.removeProperty("filter"));
      host.style.removeProperty("translate");
      host.style.removeProperty("opacity");
    };
  }, [fid]);

  return (
    <span ref={rootRef} className="film-grit" aria-hidden="true">
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id={fid} x="-15%" y="-30%" width="130%" height="160%" colorInterpolationFilters="sRGB">
          <feTurbulence ref={turbRef} type="fractalNoise" baseFrequency="0.8" numOctaves={2} seed={1} result="n" />
          <feDisplacementMap ref={dispRef} in="SourceGraphic" in2="n" scale={3} xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur ref={blurRef} in="d" stdDeviation="1.2 1.2" result="b" />
          {/* contraste no alfa: a borda borrada vira uma borda que "vaza", como cópia */}
          <feComponentTransfer in="b">
            <feFuncA type="linear" slope={1.5} intercept={-0.08} />
          </feComponentTransfer>
        </filter>
      </svg>
      <canvas ref={dustRef} className="film-grit-dust" />
    </span>
  );
}
