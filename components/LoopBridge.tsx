"use client";

import { useEffect, useRef } from "react";

/*
 * Loop — o site termina onde começa.
 *
 * Depois dos créditos vem uma última tela com o mesmo fundo da abertura.
 * Enquanto ela sobe, uma cortina fecha a tela numa linha de luz, presa ao
 * scroll: rolar para baixo fecha, rolar para cima abre de volta. O glitch
 * (faixas deslocadas, cor separada) cresce com a velocidade do scroll.
 * Quando a tela fecha de vez, o scroll volta ao topo escondido atrás da
 * linha, a abertura toca de novo (evento "site:loop", ouvido pelo Hero) e a
 * cortina abre com um último tranco de glitch.
 */

// a cortina começa a fechar quando o topo da ponte passa de 90% da tela
const CLOSE_FROM = 0.9;
const OPEN_MS = 640;
const SLICES = 7;
const GLITCH_FPS = 24;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export default function LoopBridge() {
  const ref = useRef<HTMLDivElement>(null);
  const stRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bridge = ref.current;
    const st = stRef.current;
    if (!bridge || !st) return;
    const curTop = st.querySelector<HTMLElement>(".ls-top")!;
    const curBot = st.querySelector<HTMLElement>(".ls-bot")!;
    const line = st.querySelector<HTMLElement>(".ls-line")!;
    const spark = st.querySelector<HTMLElement>(".ls-spark")!;
    const slices = Array.from(st.querySelectorAll<HTMLElement>(".ls-g"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let shown = false;
    let opening = false;
    let openStart = 0;
    let armed = true;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let vel = 0; // px por ms, suavizado
    let lastJit = 0;
    let twk = 1; // cintilação do ponto de luz
    let rot = 0;

    function jumpToTop() {
      const lenis = window._lenis;
      if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
      else window.scrollTo(0, 0);
      lastY = 0;
      window.dispatchEvent(new Event("site:loop"));
    }

    // c: 0 aberta → 1 fechada numa linha · g: força do glitch, 0 → 1
    function paint(c: number, g: number, now: number) {
      const vis = c > 0.002 || g > 0.03;
      if (vis !== shown) {
        st!.style.visibility = vis ? "visible" : "hidden";
        shown = vis;
      }
      if (!vis) return;
      const off = ((1 - c) * 100).toFixed(2);
      curTop.style.transform = `translateY(-${off}%)`;
      curBot.style.transform = `translateY(${off}%)`;
      // TV antiga: a imagem vira uma linha, a linha encolhe até um ponto e o
      // ponto brilha (o sparkle). Na volta, o caminho inverso.
      const lo = clamp((c - 0.5) / 0.25, 0, 1); // a linha acende
      const shrink = smooth(clamp((c - 0.74) / 0.2, 0, 1)); // e encolhe até virar ponto
      line.style.opacity = (lo * (1 - shrink * 0.7)).toFixed(3);
      line.style.transform = `scaleX(${(1 - shrink * 0.995).toFixed(4)}) scaleY(${(1 + g).toFixed(2)})`;
      const sp = smooth(clamp((c - 0.84) / 0.16, 0, 1));
      spark.style.opacity = clamp(sp * twk, 0, 1).toFixed(3);
      spark.style.transform = `scale(${(0.2 + 0.8 * sp * twk).toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
      // glitch em quadros, como vídeo: muda 24 vezes por segundo, não a cada frame
      if (now - lastJit < 1000 / GLITCH_FPS) return;
      lastJit = now;
      twk = 0.82 + Math.random() * 0.3;
      rot = (Math.random() - 0.5) * 8;
      slices.forEach((s) => {
        if (Math.random() > g * 1.2) {
          s.style.opacity = "0";
          return;
        }
        const h = 1 + Math.random() * 8 * (0.4 + g);
        s.style.top = `${(Math.random() * (100 - h)).toFixed(1)}%`;
        s.style.height = `${h.toFixed(1)}%`;
        s.style.transform = `translateX(${((Math.random() - 0.5) * 140 * g).toFixed(1)}px)`;
        s.style.opacity = (0.35 + Math.random() * 0.65 * g).toFixed(2);
      });
    }

    function frame(now: number) {
      raf = 0;
      const y = window.scrollY;
      const dt = Math.max(8, now - lastT);
      const v = Math.abs(y - lastY) / dt;
      vel += (v - vel) * 0.25;
      lastY = y;
      lastT = now;
      const speed = clamp(vel / 3, 0, 1); // ~3px/ms já é scroll rápido

      if (opening) {
        const t = clamp((now - openStart) / OPEN_MS, 0, 1);
        paint(1 - easeOut(t), (1 - t) * (0.85 + speed * 0.4), now);
        if (t >= 1) {
          opening = false;
          paint(0, 0, now);
          window.setTimeout(() => (armed = true), 300);
        }
        raf = requestAnimationFrame(frame);
        return;
      }

      const vh = window.innerHeight;
      const top = bridge!.getBoundingClientRect().top;
      const p = clamp((vh * CLOSE_FROM - top) / (vh * CLOSE_FROM), 0, 1);

      if (armed && top <= 1) {
        armed = false;
        jumpToTop();
        opening = true;
        openStart = now;
        paint(1, 1, now);
        raf = requestAnimationFrame(frame);
        return;
      }

      // fecha preso ao scroll; o glitch soma a posição e a velocidade
      const c = smooth(clamp((p - 0.12) / 0.88, 0, 1));
      const g = p > 0 ? clamp(p * 0.35 + speed * 0.9 * (0.3 + p), 0, 1) : 0;
      paint(c, g, now);

      // segue rodando enquanto a cortina aparece ou o scroll ainda anda
      if (shown || vel > 0.02) raf = requestAnimationFrame(frame);
    }

    const onScroll = () => {
      if (reduced) {
        const top = bridge.getBoundingClientRect().top;
        if (armed && top <= 1) {
          armed = false;
          jumpToTop();
          window.setTimeout(() => (armed = true), 600);
        }
        return;
      }
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div ref={ref} className="loop-bridge" aria-hidden="true" />
      <div ref={stRef} className="loop-stinger" aria-hidden="true">
        <div className="ls-cur ls-top" />
        <div className="ls-cur ls-bot" />
        {Array.from({ length: SLICES }, (_, i) => (
          <div className="ls-g" key={i} />
        ))}
        <div className="ls-line" />
        <div className="ls-spark" />
      </div>
    </>
  );
}
