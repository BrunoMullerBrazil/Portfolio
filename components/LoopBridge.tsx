"use client";

import { useEffect, useRef } from "react";
import { LoopStinger, STINGER_FRAMES } from "./loopStinger";

/*
 * Loop — o site termina onde começa.
 *
 * Depois dos créditos vem uma última tela, mais alta que a janela. Enquanto
 * ela passa, um stinger (pincelada, luz, pixel-sort, datamosh, barras de
 * cor) toca por cima de tudo, preso ao scroll: cada trecho rolado avança
 * um quadro, e voltar rebobina. Scroll rápido soma um tranco de glitch.
 * O último quadro é preto; nele o scroll volta ao topo sem salto visível e a
 * abertura toca de novo (evento "site:loop", ouvido pelo Hero).
 */

// o stinger começa quando o topo da ponte chega a 55% da tela: antes disso,
// o logo dos créditos fica inteiro e visível
const START = 0.55;

export default function LoopBridge() {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const bridge = ref.current;
    const canvas = canvasRef.current;
    if (!bridge || !canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = reduced ? null : new LoopStinger(canvas);
    st?.resize(window.innerWidth, window.innerHeight);

    let raf = 0;
    let armed = true;
    let shownFrame = -1;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let vel = 0;

    function jumpToTop() {
      const lenis = window._lenis;
      if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
      else window.scrollTo(0, 0);
      lastY = 0;
      window.dispatchEvent(new Event("site:loop"));
      window.setTimeout(() => (armed = true), 600);
    }

    function hide() {
      if (shownFrame !== -1) {
        canvas!.style.visibility = "hidden";
        shownFrame = -1;
      }
    }

    function frame(now: number) {
      raf = 0;
      const y = window.scrollY;
      const dt = Math.max(8, now - lastT);
      vel += (Math.abs(y - lastY) / dt - vel) * 0.3;
      lastY = y;
      lastT = now;

      const vh = window.innerHeight;
      const r = bridge!.getBoundingClientRect();
      // 0 quando a ponte aparece, 1 no fim do scroll (base da ponte na base da tela)
      const span = Math.max(1, r.height - vh * (1 - START));
      const p = (vh * START - r.top) / span;

      if (armed && p >= 0.995) {
        armed = false;
        hide();
        jumpToTop();
        return;
      }
      if (p <= 0 || !st) {
        hide();
      } else {
        const f = Math.min(STINGER_FRAMES - 1, Math.floor(p * STINGER_FRAMES));
        const jolt = Math.min(1, Math.max(0, (vel - 0.8) / 3));
        if (f !== shownFrame || jolt > 0.05) {
          if (shownFrame === -1) canvas!.style.visibility = "visible";
          st.draw(f, jolt);
          shownFrame = f;
        }
      }
      // continua enquanto o scroll ainda corre (o Lenis desliza depois do gesto)
      if (vel > 0.01) raf = requestAnimationFrame(frame);
    }

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onResize = () => {
      st?.resize(window.innerWidth, window.innerHeight);
      shownFrame = shownFrame === -1 ? -1 : -2; // redesenha no próximo quadro
      onScroll();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div ref={ref} className="loop-bridge" aria-hidden="true" />
      <canvas ref={canvasRef} className="loop-stinger" aria-hidden="true" />
    </>
  );
}
