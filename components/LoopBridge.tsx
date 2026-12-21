"use client";

import { useEffect, useRef } from "react";

/*
 * Loop — o site termina onde começa, e a passagem é um glitch.
 *
 * Segue a receita do pacote "Glitch Transitions" (After Effects): a imagem
 * que está na tela é empurrada por um mapa de deslocamento em blocos (GMAP),
 * as cores se separam (RGB) e o matiz gira; placas de glitch (GLTT) entram
 * cortadas por 1–2 quadros. Tudo anda a 15 fps, como no template.
 *
 * Saída: quando a última tela (mesmo fundo da abertura) sobe, o fim do site
 * entorta, preso ao scroll e mais forte quanto mais rápido se rola. No pico,
 * uma placa cobre a tela, o scroll volta ao topo e a abertura chega com a
 * mesma distorção, que segura e se desfaz em ~0,85 s (evento "site:loop",
 * ouvido pelo Hero). Até os quadros carregarem, um ruído faz as vezes do mapa.
 */

// seções que entortam na saída; na chegada, a abertura
const OUT = ["#services", "#contact", "footer.credits", ".loop-bridge"];
const IN = "#hero-sticky";
const OPEN_MS = 850;
const HOLD = 0.22; // fração da chegada que segura o pico antes de desfazer
const FPS = 15;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Assets = { maps: string[][]; plates: HTMLCanvasElement[][] };

/** Corta cada tira em 15 quadros: mapas viram data URLs (para o feImage), placas viram canvas. */
async function loadAssets(): Promise<Assets> {
  const { MAPS, PLATES, FRAMES } = await import("./loopAssets");
  const img = (src: string) =>
    new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });
  const cut = (im: HTMLImageElement) => {
    const w = im.width / FRAMES;
    return Array.from({ length: FRAMES }, (_, f) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = im.height;
      c.getContext("2d")!.drawImage(im, f * w, 0, w, im.height, 0, 0, w, im.height);
      return c;
    });
  };
  const maps = (await Promise.all(MAPS.map(img))).map((im) => cut(im).map((c) => c.toDataURL("image/png")));
  const plates = (await Promise.all(PLATES.map(img))).map(cut);
  return { maps, plates };
}

export default function LoopBridge() {
  const ref = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLCanvasElement>(null);
  const noiseRef = useRef<SVGFETurbulenceElement>(null);
  const tearRef = useRef<SVGFEFuncRElement>(null);
  const warpNRef = useRef<SVGFEDisplacementMapElement>(null);
  const redNRef = useRef<SVGFEOffsetElement>(null);
  const cyanNRef = useRef<SVGFEOffsetElement>(null);
  const mapRef = useRef<SVGFEImageElement>(null);
  const warpMRef = useRef<SVGFEDisplacementMapElement>(null);
  const redMRef = useRef<SVGFEOffsetElement>(null);
  const cyanMRef = useRef<SVGFEOffsetElement>(null);

  useEffect(() => {
    const bridge = ref.current;
    const plate = plateRef.current;
    if (!bridge || !plate) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const px = plate.getContext("2d")!;

    let assets: Assets | null = null;
    let loading = false;
    let raf = 0;
    let armed = true;
    let opening = false;
    let openStart = 0;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let vel = 0;
    let lastTick = 0;
    let tick = 0;
    let cover = 0; // quadros de placa opaca ainda por mostrar (cobre o corte)
    let warped: HTMLElement[] = [];
    let css = "";

    function sizePlate() {
      plate!.width = Math.round(window.innerWidth / 2);
      plate!.height = Math.round(window.innerHeight / 2);
    }
    sizePlate();

    // carrega os quadros quando o fim do site estiver a umas duas telas
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || loading || reduced) return;
        loading = true;
        loadAssets()
          .then((a) => (assets = a))
          .catch(() => {});
      },
      { rootMargin: "200% 0px" }
    );
    io.observe(bridge);

    function setTargets(els: HTMLElement[]) {
      warped.forEach((el) => {
        if (!els.includes(el)) el.style.removeProperty("filter");
      });
      warped = els;
    }

    function clear() {
      setTargets([]);
      plate!.style.visibility = "hidden";
      css = "";
    }

    function drawPlate(opaque: boolean, a: number) {
      if (!assets) return false;
      const R = Math.random;
      const set = assets.plates[Math.floor(R() * assets.plates.length)];
      const fr = set[Math.floor(R() * set.length)];
      const W = plate!.width;
      const H = plate!.height;
      px.clearRect(0, 0, W, H);
      // cobre a tela, cortando o que sobra (as placas são quadradas)
      const s = Math.max(W / fr.width, H / fr.height);
      px.globalAlpha = a;
      px.drawImage(fr, (W - fr.width * s) / 2, (H - fr.height * s) / 2, fr.width * s, fr.height * s);
      px.globalAlpha = 1;
      plate!.style.mixBlendMode = opaque ? "normal" : "screen";
      plate!.style.visibility = "visible";
      return true;
    }

    // I: força do glitch, 0 → 1
    function paint(I: number, now: number) {
      if (I < 0.01 && !cover) {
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

      // muda em quadros, como o template: 15 por segundo
      if (now - lastTick >= 1000 / FPS) {
        lastTick = now;
        tick++;
        const R = Math.random;
        const vw = window.innerWidth;
        const kick = R() < 0.2 ? 1.7 : 1;
        const shift = Math.pow(I, 1.2) * 0.22 * kick; // em fração da largura
        const split = I * (8 + R() * 20); // px
        if (assets) {
          const m = assets.maps[tick % 4 < 2 ? 0 : 1];
          mapRef.current?.setAttribute("href", m[Math.floor(R() * m.length)]);
          warpMRef.current?.setAttribute("scale", shift.toFixed(3));
          redMRef.current?.setAttribute("dx", (split / vw).toFixed(4));
          cyanMRef.current?.setAttribute("dx", (-split / vw).toFixed(4));
        } else {
          noiseRef.current?.setAttribute("baseFrequency", `${(0.0006 + R() * 0.002).toFixed(4)} ${(0.008 + R() * 0.07).toFixed(4)}`);
          noiseRef.current?.setAttribute("seed", String(Math.floor(R() * 999)));
          const tear = Array.from({ length: 12 }, () => (R() < 0.5 ? 0.5 : clamp(0.5 + (R() - 0.5) * 1.6, 0, 1)).toFixed(2));
          tearRef.current?.setAttribute("tableValues", tear.join(" "));
          warpNRef.current?.setAttribute("scale", (shift * vw).toFixed(1));
          redNRef.current?.setAttribute("dx", split.toFixed(1));
          cyanNRef.current?.setAttribute("dx", (-split).toFixed(1));
        }
        // matiz gira de quadro em quadro, como o Color Balance do template
        const hue = I > 0.25 && R() < 0.5 ? Math.round((R() - 0.5) * 140 * I) : 0;
        css =
          `url(#${assets ? "loop-warp-map" : "loop-warp"}) ` +
          `contrast(${(1 + I * 0.5).toFixed(2)}) saturate(${(1 + I * 0.8).toFixed(2)})` +
          (hue ? ` hue-rotate(${hue}deg)` : "");

        // placas: no corte cobrem a tela; no resto, entram em flashes de 1 quadro
        let shown = false;
        if (cover > 0) {
          cover--;
          shown = drawPlate(true, 1);
        } else if (I > 0.45 && R() < 0.35 * I) shown = drawPlate(false, 0.55 + R() * 0.4);
        if (!shown) plate!.style.visibility = "hidden";
      }
      els.forEach((el) => (el.style.filter = css));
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
        cover = 2; // dois quadros de placa cheia escondem o salto
        lastTick = 0;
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
        if (t >= 1 && !cover) {
          opening = false;
          clear();
        } else raf = requestAnimationFrame(frame);
        return;
      }

      const vh = window.innerHeight;
      const top = bridge!.getBoundingClientRect().top;
      // 0 com o topo da última tela a 60% da tela (antes disso o rodapé, com
      // Privacidade e Cookies, fica limpo e clicável); 1 com ele a 15%
      const p = (vh * 0.6 - top) / (vh * 0.45);
      if (armed && p >= 1) {
        armed = false;
        jumpToTop(now);
        paint(1, now);
        raf = requestAnimationFrame(frame);
        return;
      }
      if (!reduced) paint(p <= 0 ? 0 : clamp(Math.pow(p, 1.6) + jolt * 0.25 * p, 0, 1), now);
      // continua enquanto o scroll corre e, parado dentro da passagem, o glitch
      // segue fervendo no mesmo ponto (como um vídeo pausado num quadro vivo)
      if (vel > 0.01 || (p > 0 && !reduced)) raf = requestAnimationFrame(frame);
    }

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", sizePlate);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", sizePlate);
      if (raf) cancelAnimationFrame(raf);
      clear();
    };
  }, []);

  return (
    <>
      <div ref={ref} className="loop-bridge" aria-hidden="true" />
      <canvas ref={plateRef} className="loop-bars" aria-hidden="true" />
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        {/* com os quadros do template: o mapa GMAP empurra a imagem em blocos */}
        <filter id="loop-warp-map" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
          <feImage ref={mapRef} x={0} y={0} width={1} height={1} preserveAspectRatio="none" result="map" />
          {/* só na horizontal: o canal azul vira 0,5 (sem deslocamento vertical) */}
          <feColorMatrix in="map" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 0 0 0.5  0 0 0 0 1" result="m" />
          <feDisplacementMap ref={warpMRef} in="SourceGraphic" in2="m" scale={0} xChannelSelector="R" yChannelSelector="B" result="w" />
          <feColorMatrix in="w" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
          <feOffset ref={redMRef} in="r" dx={0} dy={0} result="ro" />
          <feColorMatrix in="w" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="gb" />
          <feOffset ref={cyanMRef} in="gb" dx={0} dy={0} result="gbo" />
          <feBlend in="ro" in2="gbo" mode="screen" />
        </filter>
        {/* reserva, até os quadros chegarem: ruído em degraus faz as vezes do mapa */}
        <filter id="loop-warp" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence ref={noiseRef} type="fractalNoise" baseFrequency="0.001 0.04" numOctaves={1} seed={3} result="n" />
          <feColorMatrix in="n" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0.3 0 0 0.35  0 0 0 0 1" result="nm" />
          <feComponentTransfer in="nm" result="nq">
            <feFuncR ref={tearRef} type="discrete" tableValues="0.5 0.5 0.3 0.5 0.7 0.5 0.5 0.2 0.5 0.8 0.5 0.5" />
          </feComponentTransfer>
          <feDisplacementMap ref={warpNRef} in="SourceGraphic" in2="nq" scale={0} xChannelSelector="R" yChannelSelector="B" result="w" />
          <feColorMatrix in="w" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
          <feOffset ref={redNRef} in="r" dx={0} dy={0} result="ro" />
          <feColorMatrix in="w" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="gb" />
          <feOffset ref={cyanNRef} in="gb" dx={0} dy={0} result="gbo" />
          <feBlend in="ro" in2="gbo" mode="screen" />
        </filter>
      </svg>
    </>
  );
}
