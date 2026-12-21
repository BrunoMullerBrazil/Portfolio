"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/*
 * MotionSystem — the single motion engine for the whole page.
 *
 * Concept: the portfolio is watched like a film. Scrolling is scrubbing a
 * timeline — a timecode runs, scenes are named, cuts are directional, type
 * leans with camera speed, the page ends on credits that bookend the
 * loader. Every effect below is one of those ideas, nothing is decoration
 * for its own sake.
 *
 * One IntersectionObserver for reveals, one rAF loop for every scroll /
 * pointer-linked value. Transforms are written through the independent
 * `translate` / `scale` properties so they compose with the element's own
 * CSS `transform` (reveals, hovers, centering) instead of overwriting it.
 *
 *   foco      .reveal                    blur → sharp + short rise
 *   máscara   .m-head .mline             line/chars rise behind a frame edge
 *   corte     WorkIntro + CSS            directional wipe between projects
 *   depth     [data-depth="0.05"]        scroll parallax (+ slower, − faster)
 *   dolly     [data-dolly]               frame scales in as it enters
 *             [data-dolly="1.08"]        …or arrives close (bigger) and backs off
 *   lente     [data-belt]                the lower half of the screen is one
 *                                        fisheye lens: every block shows its own
 *                                        crop of the same screen-space map, so the
 *                                        curve runs uniformly across blocks (was
 *                                        toward the viewer), and flattens
 *                                        as it rises (perspective rotateX)
 *   scrub     [data-progress="a b"]      writes --prog 0→1 (top at a·vh →
 *                                        bottom at b·vh); CSS maps it
 *   kinetic   [data-kinetic]             Franie chars: weight follows the
 *                                        cursor, italic follows scroll speed
 *             [data-kinetic-block]       italic only (hero greeting)
 *   lens      [data-lens]                media drifts against the cursor
 *   spot      [data-spot]                --mx/--my under the pointer
 *   scenes    [data-scene]               timecode HUD + active nav link
 *
 * Everything is skipped under prefers-reduced-motion.
 */

const MAG_SELECTOR = ".about-traj, .svc-cta-btn, .cine-arrow, .cine-filter, .cine-play, .arc-open";
const MAG_DIST = 90;
const MAG_FORCE = 0.32;
const DEPTH_CLAMP = 90;
const DOLLY_FROM = 0.9;
// lente: uma só, a da tela. Do centro para cima, nenhuma distorção.
// lente desligada: entortava blocos e textos na metade de baixo da tela
const LENS_ON = false;
const LENS_TOP = 0.5;
const LENS_PX = 0.2; // força do deslocamento, em fração da largura da tela
const CA_MAX = 5; // px de separação vermelho/ciano no movimento mais rápido
const FPS = 24;

type Track = {
  el: HTMLElement;
  depth: number;
  dolly: boolean;
  from: number; // dolly start scale (<1 vem de longe, >1 chega perto)
  belt: boolean;
  rx: number; // esteira: inclinação atual (graus)
  bulge: number; // lente: estufa na horizontal perto da base
  ca: number; // aberração cromática (px), segue a velocidade da curva
  caOn: boolean;
  lens: SVGFEDisplacementMapElement | null; // olho de peixe: filtro SVG do bloco…
  lensImg: SVGFEImageElement | null; // …que recorta o mapa da tela na posição do bloco
  lensF: SVGFilterElement | null;
  lensId: string;
  lensOn: boolean; // o bloco está na metade de baixo da tela
  lx: number;
  ly: number;
  lw: number;
  lh: number;
  e: number; // quanto do bloco está na metade de baixo (0–1), pesa a aberração
  filterStr: string;
  y: number;
  s: number;
  vs: number; // dolly scale velocity (spring)
  prog: boolean;
  pa: number;
  pb: number;
  p: number;
  active: boolean;
};

type Kin = {
  el: HTMLElement;
  block: boolean;
  base: number;
  chars: HTMLElement[];
  cw: number[];
  dirty: boolean;
  ital: number;
  written: string;
  active: boolean;
};

type Mag = { el: HTMLElement; x: number; y: number; vx: number; vy: number; tx: number; ty: number };
type Lens = { el: HTMLElement; host: HTMLElement; x: number; y: number; s: number; vx: number; vy: number; vs: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const pad2 = (n: number) => (n < 10 ? "0" : "") + n;

/*
 * Damped spring, integrated per frame (semi-implicit Euler, sub-stepped so
 * a long frame can't blow it up). zeta < 1 overshoots a little and settles:
 *   magnets  k 220, ζ .5  — tactile, ~15% overshoot, the only "bouncy" one
 *   lens     k  90, ζ .7  — a handheld camera drifting and settling
 *   dolly    k 120, ζ .78 — a dolly-in that lands with ~2% settle
 */
function spring(x: number, v: number, target: number, dt: number, k: number, zeta: number): [number, number] {
  const c = 2 * Math.sqrt(k) * zeta;
  const steps = Math.ceil(dt / (1 / 120));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    v += (-k * (x - target) - c * v) * h;
    x += v * h;
  }
  return [x, v];
}

function timecode(sec: number) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  const ff = Math.floor((s % 1) * FPS);
  return `${pad2(h)}:${pad2(m)}:${pad2(ss)}:${pad2(ff)}`;
}

export default function MotionSystem() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    root.classList.toggle("motion-reduced", reduced);

    // ── Reveals ───────────────────────────────────────────────────────
    // Saída: perto da borda de cima o bloco evapora (--xo 0→1), preso ao scroll
    const settled = new Set<HTMLElement>();
    const revealIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            revealIO.unobserve(e.target);
            // [data-guided] headings wait for the guide dot to land on their
            // marker (components/Guide.tsx adds .visible); the timeout is a
            // safety net so a heading can never stay hidden.
            const el = e.target as HTMLElement;
            const wait = el.hasAttribute("data-guided") ? 1800 : 0;
            setTimeout(() => {
              el.classList.add("visible");
              // depois da entrada a saída assume (presa ao scroll)
              setTimeout(() => { el.classList.add("settled"); settled.add(el); }, 1700);
            }, wait);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    function observeReveal(el: Element) {
      if (el.classList.contains("visible")) return;
      if (reduced) el.classList.add("visible");
      else revealIO.observe(el);
    }

    // ── Registries ────────────────────────────────────────────────────
    const tracks = new Map<HTMLElement, Track>();
    const kins = new Map<HTMLElement, Kin>();
    const lenses = new Map<HTMLElement, Lens>();
    let scenes: HTMLElement[] = [];

    const activeIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          const el = e.target as HTMLElement;
          const t = tracks.get(el);
          if (t) t.active = e.isIntersecting;
          const k = kins.get(el);
          if (k) k.active = e.isIntersecting;
        });
      },
      { rootMargin: "25% 0px 25% 0px" }
    );

    /*
     * Olho de peixe de verdade: cada bloco da esteira ganha um filtro SVG
     * (feDisplacementMap) com um mapa de lente. O mapa puxa a imagem para
     * fora nas bordas e curva as linhas, mais forte na parte de baixo do
     * bloco; a força (scale) segue a distância até a base da tela.
     */
    let lensDefs: SVGDefsElement | null = null;
    let lensSvg: SVGSVGElement | null = null;
    let lensMap = "";
    const lensRun = Math.random().toString(36).slice(2, 7); // ids únicos por montagem
    function makeLens() {
      const NS = "http://www.w3.org/2000/svg";
      if (!lensDefs) {
        const svg = document.createElementNS(NS, "svg") as SVGSVGElement;
        lensSvg = svg;
        svg.setAttribute("width", "0");
        svg.setAttribute("height", "0");
        svg.setAttribute("aria-hidden", "true");
        svg.style.position = "absolute";
        lensDefs = document.createElementNS(NS, "defs");
        svg.appendChild(lensDefs);
        document.body.appendChild(svg);
        const N = 128;
        const c = document.createElement("canvas");
        c.width = c.height = N;
        const g = c.getContext("2d")!;
        const img = g.createImageData(N, N);
        // mapa da TELA inteira (x, y de 0 a 1): metade de cima neutra, embaixo
        // a imagem estica para fora e as linhas curvam — mais forte na base
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const u = x / (N - 1) - 0.5, v = y / (N - 1);
            const k = clamp((v - LENS_TOP) / (1 - LENS_TOP), 0, 1);
            const w = Math.pow(k * k * (3 - 2 * k), 1.2);
            const dx = -u * w * 0.9; // amostra para dentro → estica para fora
            const dy = u * u * 4 * w * 0.35 - w * 0.05; // bordas sobem, base curva
            const i = (y * N + x) * 4;
            img.data[i] = Math.round(clamp(0.5 + dx, 0, 1) * 255);
            img.data[i + 1] = Math.round(clamp(0.5 + dy, 0, 1) * 255);
            img.data[i + 2] = 128;
            img.data[i + 3] = 255;
          }
        g.putImageData(img, 0, 0);
        lensMap = c.toDataURL("image/png");
      }
      const id = `belt-lens-${lensRun}-${lensDefs!.childElementCount}`;
      const f = document.createElementNS(NS, "filter");
      f.setAttribute("id", id);
      f.setAttribute("x", "0");
      f.setAttribute("y", "0");
      f.setAttribute("width", "1");
      f.setAttribute("height", "1");
      f.setAttribute("filterUnits", "userSpaceOnUse");
      f.setAttribute("primitiveUnits", "userSpaceOnUse");
      f.setAttribute("color-interpolation-filters", "sRGB");
      const fi = document.createElementNS(NS, "feImage");
      fi.setAttribute("href", lensMap);
      fi.setAttribute("x", "0");
      fi.setAttribute("y", "0");
      fi.setAttribute("width", "1");
      fi.setAttribute("height", "1");
      fi.setAttribute("preserveAspectRatio", "none");
      fi.setAttribute("result", "map");
      const dm = document.createElementNS(NS, "feDisplacementMap") as SVGFEDisplacementMapElement;
      dm.setAttribute("in", "SourceGraphic");
      dm.setAttribute("in2", "map");
      dm.setAttribute("scale", "0");
      dm.setAttribute("xChannelSelector", "R");
      dm.setAttribute("yChannelSelector", "G");
      f.appendChild(fi);
      f.appendChild(dm);
      lensDefs!.appendChild(f);
      return { id, dm, fi: fi as SVGFEImageElement, f };
    }

    function registerTrack(el: HTMLElement) {
      if (tracks.has(el)) return;
      const prog = el.hasAttribute("data-progress");
      if (reduced) {
        if (prog) el.style.setProperty("--prog", "1");
        return;
      }
      const dolly = el.hasAttribute("data-dolly");
      const belt = el.hasAttribute("data-belt");
      const lensSlot = belt && LENS_ON && !isTouch ? makeLens() : null;
      const fromAttr = parseFloat(el.dataset.dolly || "");
      // no celular a distância é menor: a tela é pequena e o gesto é curto
      const from0 = Number.isFinite(fromAttr) && fromAttr > 0 ? fromAttr : DOLLY_FROM;
      const from = window.innerWidth <= 768 ? 1 + (from0 - 1) * 0.6 : from0;
      const [pa, pb] = (el.dataset.progress || "1 0").trim().split(/\s+/).map(Number);
      tracks.set(el, {
        el,
        depth: parseFloat(el.dataset.depth || "0") || 0,
        dolly,
        from,
        belt,
        rx: 0,
        bulge: 0,
        ca: 0,
        caOn: false,
        lens: lensSlot ? lensSlot.dm : null,
        lensImg: lensSlot ? lensSlot.fi : null,
        lensF: lensSlot ? lensSlot.f : null,
        lensId: lensSlot ? lensSlot.id : "",
        lensOn: false,
        lx: 0,
        ly: 0,
        lw: 0,
        lh: 0,
        e: 0,
        filterStr: "",
        y: 0,
        s: dolly ? from : 1,
        vs: 0,
        prog,
        pa: Number.isFinite(pa) ? pa : 1,
        pb: Number.isFinite(pb) ? pb : 0,
        p: -1,
        active: false,
      });
      if (prog) el.style.setProperty("--prog", "0");
      activeIO.observe(el);
    }

    function registerKin(el: HTMLElement) {
      if (reduced || kins.has(el)) return;
      const block = el.hasAttribute("data-kinetic-block");
      const attr = parseFloat(el.dataset.kinetic || "");
      const base = Number.isFinite(attr) ? attr : parseFloat(getComputedStyle(el).fontWeight) || 40;
      kins.set(el, { el, block, base, chars: [], cw: [], dirty: true, ital: 0, written: "", active: false });
      activeIO.observe(el);
    }

    function registerLens(el: HTMLElement) {
      if (reduced || isTouch || lenses.has(el)) return;
      const host = (el.closest("[data-cursor]") as HTMLElement) || el.parentElement || el;
      lenses.set(el, { el, host, x: 0, y: 0, s: 1, vx: 0, vy: 0, vs: 0 });
    }

    function scan(scope: ParentNode) {
      const self = scope instanceof Element ? [scope] : [];
      const pick = (sel: string) => [
        ...self.filter((e) => e.matches(sel)),
        ...Array.from(scope.querySelectorAll(sel)),
      ] as HTMLElement[];
      pick(".reveal").forEach(observeReveal);
      pick("[data-depth],[data-dolly],[data-belt],[data-progress]").forEach(registerTrack);
      pick("[data-kinetic],[data-kinetic-block]").forEach(registerKin);
      pick("[data-lens]").forEach(registerLens);
      if (pick("[data-scene]").length) {
        scenes = Array.from(document.querySelectorAll<HTMLElement>("[data-scene]"));
      }
    }
    scan(document);

    // Late nodes (language switch, project swaps, new routes). Text inside
    // a kinetic headline changing marks it dirty so its chars re-index.
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        m.addedNodes.forEach((n) => {
          if (n.nodeType === 1) scan(n as Element);
        });
        const host = (m.target as Element).closest?.("[data-kinetic]") as HTMLElement | null;
        if (host) {
          const k = kins.get(host);
          if (k) k.dirty = true;
        }
      }
      refreshMagnets();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    // ── Pointer ───────────────────────────────────────────────────────
    let magnets: Mag[] = [];
    function refreshMagnets() {
      if (reduced || isTouch) return;
      const els = Array.from(document.querySelectorAll<HTMLElement>(MAG_SELECTOR));
      magnets = els.map((el) => magnets.find((m) => m.el === el) || { el, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 });
    }
    refreshMagnets();

    let px = -9999;
    let py = -9999;
    let pointerDirty = false;
    function onPointer(e: PointerEvent) {
      if (e.pointerType === "touch") return;
      px = e.clientX;
      py = e.clientY;
      pointerDirty = true;
      const spot = (e.target as Element | null)?.closest?.("[data-spot]") as HTMLElement | null;
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${(px - r.left).toFixed(0)}px`);
        spot.style.setProperty("--my", `${(py - r.top).toFixed(0)}px`);
      }
    }
    function onLeave() {
      px = -9999;
      py = -9999;
      pointerDirty = true;
    }
    if (!reduced && !isTouch) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    // ── Anchor links glide through Lenis ──────────────────────────────
    function onAnchorClick(e: MouseEvent) {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const id = a.getAttribute("href")!.slice(1);
      const target = id ? document.getElementById(id) : null;
      const lenis = window._lenis;
      if (!target || !lenis || reduced) return;
      e.preventDefault();
      lenis.scrollTo(target, { duration: 1.6, easing: (t: number) => 1 - Math.pow(1 - t, 4) });
    }
    document.addEventListener("click", onAnchorClick);

    // ── HUD / nav refs ────────────────────────────────────────────────
    const tc = document.getElementById("tc");
    const tcTime = document.getElementById("tc-time");
    const tcNum = document.getElementById("tc-num");
    const tcLabel = document.getElementById("tc-label");
    const runtime = parseFloat(tc?.dataset.runtime || "96") || 96;
    const nav = document.getElementById("nav-dark");
    const navInd = nav?.querySelector<HTMLElement>(".nav-ind") || null;
    let sceneKey = "";
    let navTarget: HTMLElement | null = null;

    function placeNavInd() {
      if (!nav || !navInd) return;
      if (!navTarget) {
        navInd.style.opacity = "0";
        return;
      }
      const nr = nav.getBoundingClientRect();
      const lr = navTarget.getBoundingClientRect();
      navInd.style.opacity = "1";
      navInd.style.transform = `translateX(${(lr.left - nr.left + lr.width / 2).toFixed(1)}px)`;
    }

    function updateScene(vh: number, force: boolean) {
      if (!scenes.length) return;
      let cur: HTMLElement | null = null;
      for (const s of scenes) {
        if (s.getBoundingClientRect().top <= vh * 0.5) cur = s;
      }
      if (!cur) cur = scenes[0];
      const num = cur.dataset.scene || "";
      const label = cur.dataset.sceneLabel || "";
      const key = num + "|" + label;
      if (key === sceneKey && !force) return;
      sceneKey = key;
      if (tcNum) tcNum.textContent = num;
      if (tcLabel) {
        tcLabel.textContent = label;
        tcLabel.classList.remove("roll");
        void tcLabel.offsetWidth;
        tcLabel.classList.add("roll");
      }
      if (nav) {
        const links = nav.querySelectorAll<HTMLAnchorElement>("a[href^='#']");
        navTarget = null;
        links.forEach((a) => {
          const on = a.getAttribute("href") === "#" + cur!.id;
          a.classList.toggle("active", on);
          if (on) navTarget = a;
        });
        placeNavInd();
      }
    }

    function onResize() {
      placeNavInd();
      kins.forEach((k) => (k.dirty = true));
    }
    window.addEventListener("resize", onResize);

    if (reduced) {
      updateScene(window.innerHeight, true);
      const onScrollReduced = () => {
        updateScene(window.innerHeight, false);
        if (tcTime) {
          const max = root.scrollHeight - window.innerHeight;
          tcTime.textContent = timecode((max > 0 ? window.scrollY / max : 0) * runtime);
        }
      };
      window.addEventListener("scroll", onScrollReduced, { passive: true });
      return () => {
        revealIO.disconnect();
        activeIO.disconnect();
        mo.disconnect();
        document.removeEventListener("click", onAnchorClick);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("scroll", onScrollReduced);
      };
    }

    // ── Marquee ───────────────────────────────────────────────────────
    let marquee: Animation | null = null;
    let rate = 1;
    function findMarquee() {
      const track = document.querySelector<HTMLElement>(".client-track");
      marquee = track?.getAnimations?.()[0] ?? null;
    }
    findMarquee();

    // ── The loop ──────────────────────────────────────────────────────
    let raf = 0;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let lastP = -1;
    let velocity = 0;
    let playing = false;
    let frameNo = 0;
    updateScene(window.innerHeight, true);

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      frameNo++;
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const sy = window.scrollY;
      const dt = Math.max(1, now - lastT);
      const dts = Math.min(dt, 50) / 1000; // seconds, capped for springs
      const dy = sy - lastY;
      lastT = now;
      lastY = sy;
      velocity = lerp(velocity, dy / dt, 0.2); // px/ms, signed
      const speed = Math.abs(velocity);
      const small = vw <= 768;
      const fs = document.fullscreenElement;
      const scrolled = dy !== 0;

      // Saída dos reveals: começa com o topo a 15% da tela
      if ((scrolled || frameNo % 30 === 0) && !reduced && settled.size) {
        const zone = vh * 0.15;
        settled.forEach((el) => {
          const r = el.getBoundingClientRect();
          let xo = 0;
          if (r.bottom > 0 && r.top < zone) {
            xo = clamp((zone - r.top) / (zone + r.height * 0.6), 0, 1);
          } else if (r.bottom <= 0) xo = 1;
          const v = xo.toFixed(3);
          if (el.dataset.xo !== v) {
            el.dataset.xo = v;
            el.style.setProperty("--xo", v);
          }
        });
      }

      // Progress → nav hairline + timecode
      const max = root.scrollHeight - vh;
      const p = max > 0 ? clamp(sy / max, 0, 1) : 0;
      if (Math.abs(p - lastP) > 0.0002) {
        // on the nav, not on <html>: a custom property on the root is
        // inherited by every element, so it restyled the whole page per frame
        nav?.style.setProperty("--scroll-p", p.toFixed(4));
        if (tcTime) tcTime.textContent = timecode(p * runtime);
        lastP = p;
      }
      const isPlaying = speed > 0.03;
      if (tc && isPlaying !== playing) {
        playing = isPlaying;
        tc.dataset.state = playing ? "play" : "pause";
      }
      if (scrolled || frameNo % 30 === 0) updateScene(vh, false);

      // ── Tracks: depth / dolly / scrub (reads, then writes)
      const writes: [Track, number, number, number][] = [];
      const progWrites: [Track, number][] = [];
      tracks.forEach((t) => {
        if (!t.active) return;
        if (fs && (fs === t.el || fs.contains(t.el))) {
          writes.push([t, 0, 1, 0]);
          return;
        }
        const r = t.el.getBoundingClientRect();
        if (t.prog) {
          const span = vh * (t.pa - t.pb) + r.height;
          const pv = span > 0 ? clamp((vh * t.pa - (r.top - t.y)) / span, 0, 1) : 1;
          if (Math.abs(pv - t.p) > 0.0008) progWrites.push([t, pv]);
          if (!t.depth && !t.dolly && !t.belt) return;
        }
        const cy = r.top + r.height / 2 - t.y;
        let ty = 0;
        if (t.depth) {
          const d = small ? t.depth * 0.5 : t.depth;
          ty = clamp((vh / 2 - cy) * d, -DEPTH_CLAMP, DEPTH_CLAMP);
        }
        let ts = 1;
        if (t.dolly) {
          const h0 = r.height / t.s;
          const top0 = cy - h0 / 2;
          const prog = clamp((vh - top0) / (vh * 0.75), 0, 1);
          ts = t.from + (1 - t.from) * easeOut(prog);
        }
        if (t.belt) {
          // posição do bloco na tela: é ela que escolhe o pedaço do mapa da lente
          t.lx = r.left;
          t.ly = r.top - t.y;
          t.lw = t.el.offsetWidth;
          t.lh = t.el.offsetHeight;
          t.lensOn = r.bottom > vh * LENS_TOP + 2 && r.top < vh;
          t.e = clamp((r.bottom - vh * LENS_TOP) / (vh * (1 - LENS_TOP)), 0, 1);
        }
        writes.push([t, ty, ts, 0]);
      });

      // ── Kinetic type: reads
      // Touch: no speed-italics. Moving a variable-font axis re-shapes the
      // text every frame, and on a phone it costs far more than it reads.
      const italTarget = isTouch ? 0 : clamp(speed * 34, 0, 100);
      type KinRead = { k: Kin; rects: DOMRect[] | null };
      const kinReads: KinRead[] = [];
      kins.forEach((k) => {
        if (!k.active) return;
        if (k.dirty) {
          k.chars = k.block ? [] : Array.from(k.el.querySelectorAll<HTMLElement>(".ch"));
          k.cw = k.chars.map(() => k.base);
          k.chars.forEach((c) => c.style.removeProperty("font-variation-settings"));
          k.written = "";
          k.dirty = false;
        }
        let rects: DOMRect[] | null = null;
        if (!k.block && !isTouch && k.chars.length) {
          const r = k.el.getBoundingClientRect();
          const R = clamp(r.height * 1.6, 90, 220);
          const near = px > r.left - R && px < r.right + R && py > r.top - R && py < r.bottom + R;
          const unsettled = k.cw.some((w) => Math.abs(w - k.base) > 0.4);
          if (near || unsettled) rects = k.chars.map((c) => c.getBoundingClientRect());
        }
        kinReads.push({ k, rects });
      });

      // ── Lens: reads
      const lensReads: [Lens, number, number, number][] = [];
      let lensMoving = false;
      lenses.forEach((l) => {
        if (l.vx || l.vy || l.vs || l.x || l.y || l.s !== 1) lensMoving = true;
      });
      if (lenses.size && (pointerDirty || scrolled || lensMoving || frameNo % 4 === 0)) {
        lenses.forEach((l) => {
          if (!l.el.isConnected) {
            lenses.delete(l.el);
            return;
          }
          if (fs && fs.contains(l.el)) {
            lensReads.push([l, 0, 0, 1]);
            return;
          }
          const r = l.host.getBoundingClientRect();
          const inside = px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
          if (inside) {
            const nx = (px - (r.left + r.width / 2)) / r.width;
            const ny = (py - (r.top + r.height / 2)) / r.height;
            lensReads.push([l, -nx * 18, -ny * 12, 1.05]);
          } else lensReads.push([l, 0, 0, 1]);
        });
      }

      // ── Magnets: reads
      let magRects: DOMRect[] | null = null;
      if (magnets.length && (pointerDirty || scrolled || magnets.some((m) => m.x || m.y || m.vx || m.vy))) {
        magRects = magnets.map((m) => m.el.getBoundingClientRect());
      }
      pointerDirty = false;

      // ════════ writes ════════
      progWrites.forEach(([t, pv]) => {
        t.p = pv;
        t.el.style.setProperty("--prog", pv.toFixed(4));
      });
      writes.forEach(([t, ty, ts, ta]) => {
        const ny = lerp(t.y, ty, 0.18);
        let ns = t.s;
        if (t.dolly) [ns, t.vs] = spring(t.s, t.vs, ts, dts, 120, 0.78);
        if (t.belt) {
          // aberração + glitch: velocidade do scroll × quanto o bloco está na lente
          const caT = small ? 0 : clamp(speed * 2.4 * t.e, 0, CA_MAX);
          t.ca = caT > t.ca ? lerp(t.ca, caT, 0.5) : lerp(t.ca, caT, 0.12);
          const parts: string[] = [];
          if (t.lens && t.lensImg && t.lensF && t.lensOn) {
            // o mapa cobre a tela; no espaço do bloco ele começa em (-x, -y)
            t.lensImg.setAttribute("x", (-t.lx).toFixed(1));
            t.lensImg.setAttribute("y", (-t.ly).toFixed(1));
            t.lensImg.setAttribute("width", String(vw));
            t.lensImg.setAttribute("height", String(vh));
            t.lensF.setAttribute("width", String(t.lw));
            t.lensF.setAttribute("height", String(t.lh));
            t.lens.setAttribute("scale", (vw * LENS_PX).toFixed(1));
            parts.push(`url(#${t.lensId})`);
          }
          if (t.ca > 0.35) {
            const c = t.ca.toFixed(2);
            parts.push(`drop-shadow(${c}px 0 0 rgba(255,40,70,.55)) drop-shadow(-${c}px 0 0 rgba(40,220,255,.5))`);
          }
          const fs = parts.join(" ");
          if (fs !== t.filterStr) {
            if (fs) t.el.style.setProperty("filter", fs);
            else t.el.style.removeProperty("filter"); // devolve o filtro do .reveal
            t.filterStr = fs;
          }
        }
        if (Math.abs(ny - t.y) > 0.01 || Math.abs(ns - t.s) > 0.00005) {
          t.y = ny;
          t.s = ns;
          if (t.depth) t.el.style.setProperty("translate", `0 ${ny.toFixed(2)}px`);
          if (t.dolly) t.el.style.setProperty("scale", ns.toFixed(4));
        }
        // glitch: tranco horizontal curto enquanto a aberração está forte
        if (t.belt && t.ca > 1.2) {
          const j = (Math.random() < 0.35 ? (Math.random() - 0.5) * t.ca * 2.2 : 0).toFixed(2);
          t.el.style.setProperty("translate", `${j}px ${t.y.toFixed(2)}px`);
          t.el.dataset.glitch = "1";
        } else if (t.el.dataset.glitch) {
          t.el.style.setProperty("translate", `0 ${t.y.toFixed(2)}px`); // o tranco não fica parado fora do lugar
          delete t.el.dataset.glitch;
        }
      });

      kinReads.forEach(({ k, rects }) => {
        // fast attack, slow release — type leans in as you push, settles after
        k.ital = lerp(k.ital, italTarget, italTarget > k.ital ? 0.22 : 0.07);
        if (k.ital < 0.15 && italTarget === 0) k.ital = 0;
        const it = k.ital.toFixed(1);
        const elVal = k.block ? (k.ital ? `'ital' ${it}` : "") : `'wght' ${k.base}, 'ital' ${it}`;
        if (elVal !== k.written) {
          if (elVal) k.el.style.setProperty("font-variation-settings", elVal);
          else k.el.style.removeProperty("font-variation-settings");
          k.written = elVal;
        }
        if (!rects) return;
        const R = clamp((rects[0]?.height || 60) * 2.2, 90, 240);
        k.chars.forEach((c, i) => {
          const r = rects[i];
          const d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
          const prox = d < R ? easeOut(1 - d / R) : 0;
          const target = k.base + (100 - k.base) * prox;
          const w = lerp(k.cw[i], target, 0.2);
          k.cw[i] = Math.abs(w - k.base) < 0.4 && !prox ? k.base : w;
          if (k.cw[i] === k.base) c.style.removeProperty("font-variation-settings");
          else c.style.setProperty("font-variation-settings", `'wght' ${k.cw[i].toFixed(1)}, 'ital' ${it}`);
        });
      });

      lensReads.forEach(([l, tx, ty, ts]) => {
        [l.x, l.vx] = spring(l.x, l.vx, tx, dts, 90, 0.7);
        [l.y, l.vy] = spring(l.y, l.vy, ty, dts, 90, 0.7);
        [l.s, l.vs] = spring(l.s, l.vs, ts, dts, 90, 0.7);
        const still = Math.abs(l.vx) + Math.abs(l.vy) + Math.abs(l.vs) * 100 < 0.05;
        if (Math.abs(l.x) < 0.02 && Math.abs(l.y) < 0.02 && Math.abs(l.s - 1) < 0.0005 && ts === 1 && still) {
          l.x = l.y = l.vx = l.vy = l.vs = 0;
          l.s = 1;
          l.el.style.removeProperty("translate");
          l.el.style.removeProperty("scale");
        } else {
          l.el.style.setProperty("translate", `${l.x.toFixed(2)}px ${l.y.toFixed(2)}px`);
          l.el.style.setProperty("scale", l.s.toFixed(4));
        }
      });

      if (magRects) {
        magnets.forEach((m, i) => {
          const r = magRects![i];
          const cx = r.left + r.width / 2 - m.x;
          const cyM = r.top + r.height / 2 - m.y;
          const dx = px - cx;
          const dyM = py - cyM;
          const dist = Math.hypot(dx, dyM);
          if (dist < MAG_DIST) {
            const pull = (1 - dist / MAG_DIST) * MAG_FORCE;
            m.tx = dx * pull;
            m.ty = dyM * pull;
          } else {
            m.tx = 0;
            m.ty = 0;
          }
          [m.x, m.vx] = spring(m.x, m.vx, m.tx, dts, 220, 0.5);
          [m.y, m.vy] = spring(m.y, m.vy, m.ty, dts, 220, 0.5);
          if (Math.abs(m.x) < 0.05 && Math.abs(m.y) < 0.05 && Math.abs(m.vx) + Math.abs(m.vy) < 0.5 && !m.tx && !m.ty) {
            m.x = m.y = m.vx = m.vy = 0;
            m.el.style.removeProperty("translate");
          } else {
            m.el.style.setProperty("translate", `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`);
          }
        });
      }

      // Marquee speeds up with scroll velocity
      if (marquee) {
        const target = 1 + Math.min(speed * 2.4, 5);
        const nr = lerp(rate, target, 0.06);
        if (Math.abs(nr - rate) > 0.005) {
          rate = nr;
          marquee.updatePlaybackRate(rate);
        }
      } else if (frameNo % 60 === 0) {
        findMarquee();
      }
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      revealIO.disconnect();
      activeIO.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("click", onAnchorClick);
      window.removeEventListener("resize", onResize);
      tracks.forEach((t) => {
        t.el.style.removeProperty("translate");
        t.el.style.removeProperty("scale");
        if (t.belt) {
          t.el.style.removeProperty("rotate");
          t.el.style.removeProperty("filter");
        }
      });
      lensSvg?.remove(); // sem isso, uma nova montagem deixava filtros antigos com o mesmo id
      kins.forEach((k) => {
        k.el.style.removeProperty("font-variation-settings");
        k.chars.forEach((c) => c.style.removeProperty("font-variation-settings"));
      });
      lenses.forEach((l) => {
        l.el.style.removeProperty("translate");
        l.el.style.removeProperty("scale");
      });
      magnets.forEach((m) => m.el.style.removeProperty("translate"));
      marquee?.updatePlaybackRate(1);
    };
  }, [pathname]);

  return null;
}
