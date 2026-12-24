"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Logo } from "./Logo";
import { CorvoHero } from "./Corvo";
import { withBasePath } from "@/lib/basePath";
import { setHeroStage } from "@/lib/heroIntro";
import { arrivalFrame, type Box } from "./heroArrival";
import { useLanguage, t } from "@/lib/LanguageContext";
import { dict } from "@/lib/translations";
import LanguageSwitcher from "./LanguageSwitcher";

function eic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const DESKTOP_VIMEO_ID = "1213900059";
const MOBILE_VIMEO_ID = "1218888270";
const DESKTOP_VIDEO_RATIO = 16 / 9;
const MOBILE_VIDEO_RATIO = 9 / 16;

function vimeoSrc(id: string) {
  return `https://player.vimeo.com/video/${id}?dnt=1&background=1&autoplay=1&muted=1&loop=1&title=0&byline=0&portrait=0`;
}

// Background mode can't play sound, so "watch with sound" opens the same reel
// in a regular player with controls.
function vimeoPlayerSrc(id: string) {
  return `https://player.vimeo.com/video/${id}?dnt=1&autoplay=1&title=0&byline=0&portrait=0`;
}

// Base (pre-scroll) size of the hero media card. The desktop floor (200x280)
// is too wide for phones — it collides with the greeting/signature text — so
// mobile gets its own, smaller floor.
function baseMediaSize(vw: number, vh: number) {
  if (vw <= 768) {
    // Deitado em repouso (16:9, quase a largura da tela) e em pé ao rolar: a
    // largura mal muda, a altura abre e o vídeo 9:16 se revela inteiro.
    const W0 = Math.min(vw - 48, vh * 0.56, 460);
    return { W0, H0: W0 * (9 / 16) };
  }
  // W0 used to be computed independently from vw (Math.min(Math.max(200,
  // vw * 0.28), 370)). Since H0 is computed independently from vh, the two
  // formulas only coincidentally matched the intended 200x280 (5:7) card
  // ratio on tall-viewport screens like MacBooks — on shorter-viewport
  // "smaller notebook" panels (1366x768, 1280x720 etc.) the container came
  // out noticeably more square, which changed how the 16:9 video gets
  // cropped to cover it and broke the designed composition. Deriving W0
  // from H0 keeps the card's ratio (and therefore the video crop) constant
  // across every desktop screen size.
  const H0 = Math.min(Math.max(280, vh * 0.54), 640);
  return { W0: H0 * (200 / 280), H0 };
}

export default function Hero() {
  const { lang } = useLanguage();
  const heroMediaRef = useRef<HTMLDivElement>(null);
  const heroTextsRef = useRef<HTMLDivElement>(null);
  const heroRoleRef = useRef<HTMLDivElement>(null);
  const heroScrollCueRef = useRef<HTMLDivElement>(null);
  const heroNavRef = useRef<HTMLDivElement>(null);
  const heroStickyRef = useRef<HTMLDivElement>(null);
  const crowRef = useRef<HTMLDivElement>(null);
  const ropeRef = useRef<SVGLineElement>(null);
  const rootRef = useRef<HTMLElement>(null);
  const soundBtnRef = useRef<HTMLButtonElement>(null);
  const reelCloseRef = useRef<HTMLButtonElement>(null);
  const [reel, setReel] = useState<{ id: string; vertical: boolean } | null>(null);

  const openReel = useCallback(() => {
    const vertical = window.innerWidth <= 768;
    setReel({ id: vertical ? MOBILE_VIMEO_ID : DESKTOP_VIMEO_ID, vertical });
  }, []);
  const closeReel = useCallback(() => {
    setReel(null);
    soundBtnRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!reel) return;
    window._lenis?.stop();
    reelCloseRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeReel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window._lenis?.start();
    };
  }, [reel, closeReel]);

  useEffect(() => {
    const hm = heroMediaRef.current;
    const ht = heroTextsRef.current;
    const hr = heroRoleRef.current;
    const hsc = heroScrollCueRef.current;
    const hn = heroNavRef.current;
    const hs = heroStickyRef.current;
    if (!hm || !ht || !hr || !hsc || !hn || !hs) return;

    document.body.classList.add("hero-mode");

    // ── Hero word reveal, triggered once the loader marks body.site-ready ──
    function doHeroReveal() {
      const words = rootRef.current?.querySelectorAll<HTMLElement>(".hg-w");
      words?.forEach((el, i) => {
        setTimeout(() => {
          el.style.transform = "translateY(0)";
          el.style.opacity = "1";
          el.style.filter = "blur(0px)";
        }, i * 130);
      });
    }
    // loop: ao voltar do fim para o começo, a abertura toca de novo
    function replayHero() {
      const words = rootRef.current?.querySelectorAll<HTMLElement>(".hg-w");
      words?.forEach((el) => {
        el.style.transition = "none";
        el.style.transform = "";
        el.style.opacity = "";
        el.style.filter = "";
      });
      void rootRef.current?.offsetHeight;
      words?.forEach((el) => (el.style.transition = ""));
      const st = heroStickyRef.current;
      st?.classList.remove("loop-in");
      void st?.offsetHeight;
      st?.classList.add("loop-in");
      window.setTimeout(doHeroReveal, 120);
    }
    window.addEventListener("site:loop", replayHero);
    let revealObserver: MutationObserver | null = null;
    if (document.body.classList.contains("site-ready")) {
      doHeroReveal();
    } else {
      revealObserver = new MutationObserver((mutations) => {
        mutations.forEach((m) => {
          if ((m.target as HTMLElement).classList.contains("site-ready")) {
            revealObserver?.disconnect();
            setTimeout(doHeroReveal, 80);
          }
        });
      });
      revealObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }

    // ── Mouse / scroll parallax on hero text ──
    let heroMX = 0,
      heroMY = 0,
      heroLX = 0,
      heroLY = 0,
      heroScrollY = 0;

    function applyHeroTransform() {
      ht!.style.transform =
        "translateY(" + heroScrollY.toFixed(1) + "px) translateX(" + (heroLX * -10).toFixed(1) + "px)";
      hr!.style.transform =
        "translateY(" + (heroScrollY * 0.6).toFixed(1) + "px) translateX(" + (heroLX * -5).toFixed(1) + "px)";
    }

    function onMouseMove(e: MouseEvent) {
      heroMX = e.clientX / window.innerWidth - 0.5;
      heroMY = e.clientY / window.innerHeight - 0.5;
    }
    // Mouse parallax: pointer devices only, and the loop only runs while the
    // hero is on screen and the text is still easing — it used to spin every
    // frame forever, on phones too.
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let raf = 0;
    let looping = false;
    function parallaxLoop() {
      heroLX += (heroMX - heroLX) * 0.07;
      heroLY += (heroMY - heroLY) * 0.07;
      const inHero = document.body.classList.contains("hero-mode");
      if (inHero) applyHeroTransform();
      if (inHero && (Math.abs(heroMX - heroLX) > 0.0005 || Math.abs(heroMY - heroLY) > 0.0005)) {
        raf = requestAnimationFrame(parallaxLoop);
      } else looping = false;
    }
    function kickParallax() {
      if (looping || !finePointer) return;
      looping = true;
      raf = requestAnimationFrame(parallaxLoop);
    }
    function onMouseMoveKick(e: MouseEvent) {
      onMouseMove(e);
      kickParallax();
    }
    if (finePointer) document.addEventListener("mousemove", onMouseMoveKick);

    // ── Sticky hero media resize + scroll-driven state ──
    let lastCss = "";
    // abertura: enquanto existe, o card segue esta caixa em vez da rolagem
    let act: Box | null = null;
    let actMix = 1; // 1 = só a cena, 0 = só a rolagem (saída suave se a pessoa rolar)
    let lastScale = "";
    // write a style only when its value changes — repeated identical writes
    // still invalidate style on every scroll frame
    const lastVals = new Map<string, string>();
    function put(el: HTMLElement, key: string, prop: string, v: string) {
      if (lastVals.get(key) === v) return;
      lastVals.set(key, v);
      // important: the cue and the role line have entrance animations that
      // fill forwards, and a filling animation beats a plain inline style —
      // they never faded out (the scroll cue sat on top of the full video)
      el.style.setProperty(prop, v, "important");
    }
    let mode = "";

    /*
     * Desktop composition (measured, so it holds at any width / language):
     *   - the signature sits on the baseline of "Bruno." — it closes the
     *     sentence instead of floating in the right third;
     *   - the card is centred in the free space between the text block and
     *   the signature (not on the viewport, where the wide headline crowded
     *     it), and glides to the viewport centre as it grows to full screen.
     * Layout offsets, not rects: they ignore the text's parallax transform
     * and the entrance animations.
     */
    let cardCx: number | null = null;
    function relBox(el: HTMLElement) {
      let x = 0, y = 0;
      let n: HTMLElement | null = el;
      while (n && n !== ht) {
        x += n.offsetLeft;
        y += n.offsetTop;
        n = n.offsetParent as HTMLElement | null;
      }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    }
    function layoutDesktop() {
      const vw = window.innerWidth;
      const sig = ht!.querySelector<HTMLElement>(".hero-signature");
      const img = sig?.querySelector<HTMLElement>("img");
      const greet = ht!.querySelector<HTMLElement>(".hero-greeting");
      const base = ht!.querySelector<HTMLElement>(".hg-base");
      if (vw <= 768 || !sig || !img || !greet || !base) {
        if (sig) {
          sig.style.translate = "";
          sig.classList.remove("sig-off");
        }
        cardCx = null;
        return;
      }
      // the body of the signature (its arches) sits ~78% down the image
      const b = relBox(base), im = relBox(img);
      sig.style.translate = "0 " + (b.y - (im.y + im.h * 0.78)).toFixed(1) + "px";
      const g = relBox(greet);
      const free0 = g.x + g.w;
      const { W0 } = baseMediaSize(vw, window.innerHeight);
      const need = W0 + 96; // the card plus a breath on each side
      if (im.x - free0 >= need) {
        sig.classList.remove("sig-off");
        cardCx = (free0 + im.x) / 2;
      } else if (vw - 48 - free0 >= need) {
        // narrow desktops / tablets: no room for all three — the signature
        // is the one that steps out, the card takes its space
        sig.classList.add("sig-off");
        cardCx = (free0 + vw - 48) / 2;
      } else {
        sig.classList.remove("sig-off");
        cardCx = null;
      }
    }

    // celular: o card começa no terço de baixo, abaixo do texto, e sobe
    // para o centro enquanto cresce para a tela cheia
    function mobileTop(cH: number, e: number) {
      const vh = window.innerHeight;
      const center = (vh - cH) / 2;
      const low = Math.min(vh * 0.48, vh - cH - 96);
      return low + (center - low) * e;
    }
    function setM(w: number, h: number, r: number, top: number) {
      const vw = window.innerWidth;
      const isMobile = vw <= 768;
      let leftVal: string, txVal: string;
      let cardX = vw / 2; // centro do card
      const mixed = act && actMix < 1;
      if (mixed) {
        w = act!.w * actMix + w * (1 - actMix);
        h = act!.h * actMix + h * (1 - actMix);
        r = act!.r * actMix + r * (1 - actMix);
        top = act!.top * actMix + top * (1 - actMix);
      }
      if (act && !mixed) {
        ({ w, h, r, top } = act);
        cardX = act.cx;
        leftVal = (cardX - w / 2).toFixed(1) + "px";
        txVal = "none";
      } else if (isMobile) {
        // celular: o card fica centrado, abaixo do texto (antes ficava
        // ancorado à direita, por cima do fim das linhas do título)
        if (mixed) cardX = act!.cx * actMix + cardX * (1 - actMix);
        leftVal = (cardX - w / 2).toFixed(1) + "px";
        txVal = "none";
      } else if (cardCx !== null) {
        const { W0 } = baseMediaSize(vw, window.innerHeight);
        const expansion = Math.max(0, Math.min((w - W0) / (vw - W0), 1));
        const cx = cardCx + (vw / 2 - cardCx) * expansion;
        cardX = mixed ? act!.cx * actMix + cx * (1 - actMix) : cx;
        leftVal = (cardX - w / 2).toFixed(1) + "px";
        txVal = "none";
      } else {
        leftVal = "50%";
        txVal = "translateX(-50%)";
      }
      const css =
        "position:absolute;overflow:hidden;cursor:none;z-index:5;" +
        "will-change:width,height,border-radius,top,left,transform;" +
        "width:" + w.toFixed(1) + "px;height:" + h.toFixed(1) + "px;border-radius:" + r.toFixed(2) + "px;top:" + top.toFixed(1) + "px;" +
        "left:" + leftVal + ";transform:" + txVal + ";";
      // Every write here relayouts the card and the Vimeo iframe inside it:
      // skip frames where nothing moved (most of the page, once the hero is
      // behind us).
      if (css === lastCss) return;
      lastCss = css;
      hm!.style.cssText = css;
      // o corvo pisa na borda de cima do card
      const crow = crowRef.current;
      if (crow) {
        crow.style.setProperty("--cw", w.toFixed(1) + "px");
        crow.style.transform = `translate(calc(${cardX.toFixed(1)}px - 50%),calc(${top.toFixed(1)}px - 97%))`;
      }

      const iframe = hm!.querySelector<HTMLIFrameElement>("iframe");
      if (iframe) {
        if (isMobile) {
          // o player tem o tamanho real do vídeo que cobre o card, em vez de um
          // player pequeno ampliado: o Vimeo escolhe a resolução por ele
          const iw = Math.max(w, h * MOBILE_VIDEO_RATIO), ih = iw / MOBILE_VIDEO_RATIO;
          lastScale = "";
          iframe.style.setProperty("width", iw.toFixed(1) + "px", "important");
          iframe.style.setProperty("height", ih.toFixed(1) + "px", "important");
          iframe.style.setProperty("left", ((w - iw) / 2).toFixed(1) + "px", "important");
          iframe.style.setProperty("top", ((h - ih) / 2).toFixed(1) + "px", "important");
          iframe.style.setProperty("transform", "none", "important");
          return;
        }
        const videoRatio = DESKTOP_VIDEO_RATIO;
        const containerRatio = w / h;
        const scale = containerRatio < videoRatio ? videoRatio / containerRatio : containerRatio / videoRatio;
        const scaleStr = scale.toFixed(4);
        if (scaleStr === lastScale && iframe.style.width) return;
        lastScale = scaleStr;
        iframe.style.setProperty("width", "100%", "important");
        iframe.style.setProperty("height", "100%", "important");
        iframe.style.setProperty("top", "0", "important");
        iframe.style.setProperty("left", "0", "important");
        iframe.style.setProperty("transform", "scale(" + scaleStr + ")", "important");
        iframe.style.setProperty("transform-origin", "center center", "important");
      }
    }

    // Only touch the iframe's src when isMobile actually flips (e.g. a phone
    // rotating past the 768px breakpoint) — resize fires continuously while
    // dragging a window, and resetting src on every tick would restart
    // playback each time.
    // The hero video (Vimeo player — the heaviest thing on the page) starts
    // loading only once the page itself has finished loading. The loader is
    // still on screen then, so it's ready by the time the letters open onto it.
    let videoAllowed = false;
    function allowVideo() {
      if (videoAllowed) return;
      videoAllowed = true;
      lastIsMobile = null;
      syncVideoSrc();
    }
    const onLoad = () => setTimeout(allowVideo, 150);
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });

    let lastIsMobile: boolean | null = null;
    function syncVideoSrc() {
      if (!videoAllowed) return;
      const isMobile = window.innerWidth <= 768;
      if (isMobile === lastIsMobile) return;
      lastIsMobile = isMobile;
      const iframe = hm!.querySelector<HTMLIFrameElement>("iframe");
      if (iframe) iframe.src = vimeoSrc(isMobile ? MOBILE_VIMEO_ID : DESKTOP_VIMEO_ID);
    }

    function initM() {
      const vh = window.innerHeight,
        vw = window.innerWidth;
      const { W0: W, H0: H } = baseMediaSize(vw, vh);
      syncVideoSrc();
      layoutDesktop();
      setM(W, H, 20, vw <= 768 ? mobileTop(H, 0) : (vh - H) / 2);
      // Visibility before the loader hands over is gated in CSS
      // (body:not(.media-ready)). Setting opacity inline here used to hide
      // the video again on every window resize after load.
    }
    initM();
    window.addEventListener("resize", initM);

    function updH() {
      const sy = window.scrollY,
        vh = window.innerHeight,
        vw = window.innerWidth;
      // Desktop's 3x-viewport expansion distance felt like too much
      // scrolling to reach the fullscreen video on a phone (reported by a
      // friend testing the deployed site) — shrink it on mobile only.
      const expandVh = vw <= 768 ? 1.8 : 3;
      const { W0, H0 } = baseMediaSize(vw, vh);
      const t1 = Math.min(sy / (vh * expandVh), 1),
        e1 = eic(t1);
      const cW = W0 + (vw - W0) * e1,
        cH = H0 + (vh - H0) * e1,
        cR = 20 * (1 - e1);
      const t2 = Math.max(0, Math.min((sy - vh * expandVh) / vh, 1)),
        e2 = eic(t2);
      setM(cW, cH, cR, (vw <= 768 ? mobileTop(cH, e1) : (vh - cH) / 2) - e2 * (vh + cH / 2));
      const uiF = Math.max(0, 1 - (t1 - 0.15) / 0.3);
      const uiS = uiF.toFixed(3);
      put(ht!, "ht", "opacity", uiS);
      put(hr!, "hr", "opacity", uiS);
      // the hero text is gone past ~45% of the expansion: stop moving it
      const hsy = -(Math.min(sy, vh * expandVh) * 0.18);
      if (hsy !== heroScrollY) {
        heroScrollY = hsy;
        applyHeroTransform();
      }
      put(hsc!, "hsc", "opacity", t1 < 0.02 ? "1" : t1 > 0.28 ? "0" : Math.max(0, 1 - (t1 - 0.02) / 0.26).toFixed(3));
      put(hn!, "hn", "opacity", uiS);
      // saída: com o vídeo cobrindo a tela, o chão da abertura já vira a cor
      // da página; o vídeo sobe escurecendo de baixo para cima e a borda dele
      // nunca aparece, seja qual for o quadro (até um branco). O escuro de
      // baixo chega antes de a tela soltar: depois disso a borda já entra
      const leaving = t2 > 0;
      if (leaving !== hs!.classList.contains("leaving")) hs!.classList.toggle("leaving", leaving);
      put(hs!, "out", "--out", Math.max(0, Math.min((t1 - 0.94) / 0.055, 1)).toFixed(3));
      put(hs!, "dim", "--dim", Math.min(t2 / 0.55, 1).toFixed(3));

      // Class changes on <body> restyle the whole page: only on a real flip
      // (it used to remove + re-add them on every scroll frame).
      const next = sy >= vh * (expandVh + 0.8) ? "dark" : "hero";
      if (next !== mode) {
        mode = next;
        const nd = document.getElementById("nav-dark");
        document.body.classList.toggle("hero-mode", next === "hero");
        document.body.classList.toggle("dark-mode", next === "dark");
        nd?.classList.toggle("visible", next === "dark");
      }
    }
    // Coalesce scroll events into one recompute per frame — updH() does
    // several style writes (including !important ones on the video iframe),
    // and running it once per raw 'scroll' event (which can fire many times
    // per frame during fast or reversed/momentum scrolling, especially on
    // mobile) was saturating the main thread and making the video visibly
    // stutter/freeze instead of resizing smoothly.
    let scrollRaf: number | null = null;
    function onScroll() {
      if (scrollRaf !== null) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = null;
        if (act && !actRaf && window.scrollY > 6) leaveAct(); // rolou antes de o corvo entrar
        updH();
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    // ── Chegada do vídeo: o corvo puxa o card até o lugar (heroArrival.ts) ──
    let actRaf = 0;
    const rope = ropeRef.current;
    const tellCrow = (phase: "wait" | "walk" | "stand" | "rest" | "off") =>
      crowRef.current?.dispatchEvent(new CustomEvent("crow:act", { detail: phase }));
    function restBox(): Box {
      const vw = window.innerWidth, vh = window.innerHeight;
      const { W0, H0 } = baseMediaSize(vw, vh);
      return { cx: vw > 768 && cardCx !== null ? cardCx : vw / 2, top: vw <= 768 ? mobileTop(H0, 0) : (vh - H0) / 2, w: W0, h: H0, r: 20 };
    }
    function endAct() {
      cancelAnimationFrame(actRaf);
      actRaf = 0;
      act = null;
      actMix = 1;
      lastCss = ""; // o último quadro da cena é igual ao repouso: força reposicionar o corvo
      hs!.classList.remove("arriving");
      rope?.setAttribute("opacity", "0");
      updH();
    }
    // a pessoa rolou no meio da cena: o card vai suave para onde a rolagem pede
    function leaveAct() {
      cancelAnimationFrame(actRaf);
      rope?.setAttribute("opacity", "0");
      tellCrow("off");
      document.body.classList.add("site-ready");
      const t0 = performance.now();
      const out = (now: number) => {
        actMix = 1 - eic(Math.min(1, Math.max(0, (now - t0) / 320)));
        if (actMix <= 0) return endAct();
        updH();
        actRaf = requestAnimationFrame(out);
      };
      actRaf = requestAnimationFrame(out);
    }
    function playArrival() {
      const crow = crowRef.current;
      // sem cena armada, ou a pessoa já rolou e o card foi para o lugar
      if (!act || !crow || actRaf) return;
      let t0 = 0, phase = "";
      const y0 = window.scrollY;
      const step = (now: number) => {
        if (!t0) t0 = now;
        const t = (now - t0) / 1000;
        if (Math.abs(window.scrollY - y0) > 6) return leaveAct();
        const sub = ht!.querySelector<HTMLElement>(".hero-subtitle");
        const sb = sub ? relBox(sub) : null;
        const textBottom = sb ? sb.y + sb.h : 0;
        // medido a cada quadro: a fonte e o tamanho da janela podem mudar no meio
        const f = arrivalFrame(t, restBox(), crow.offsetWidth, textBottom, window.innerHeight);
        if (f.done) {
          endAct();
          tellCrow("rest");
          return;
        }
        act = f.card;
        updH();
        const next = f.crow.walking ? "walk" : "stand";
        if (next !== phase) tellCrow((phase = next));
        crow.style.transform =
          `translate(calc(${f.crow.x.toFixed(1)}px - 50%),calc(${f.crow.feet.toFixed(1)}px - 97%)) scaleY(${f.crow.squash.toFixed(3)})`;
        if (rope) {
          rope.setAttribute("opacity", f.rope ? "1" : "0");
          if (f.rope) for (const k of ["x0", "y0", "x1", "y1"] as const) rope.setAttribute({ x0: "x1", y0: "y1", x1: "x2", y1: "y2" }[k], f.rope[k].toFixed(1));
        }
        actRaf = requestAnimationFrame(step);
      };
      actRaf = requestAnimationFrame(step);
    }
    const offIntro = setHeroStage({
      hold() {
        hs!.classList.add("arriving");
        const rest = restBox();
        act = { ...rest, cx: -rest.w };
        tellCrow("wait");
        updH();
      },
      land: playArrival,
      drop() {
        if (!act) return;
        endAct();
        tellCrow("off");
      },
    });
    updH();
    // re-measure once the display font and the signature have their real size
    function relayout() {
      initM();
      updH();
    }
    document.fonts?.ready.then(relayout);
    // the text block changes width with the language and the display font
    const greetEl = ht.querySelector<HTMLElement>(".hero-greeting");
    let roW = 0;
    const ro = new ResizeObserver(() => {
      const w = greetEl?.offsetWidth || 0;
      if (w && w !== roW) {
        roW = w;
        relayout();
      }
    });
    if (greetEl) ro.observe(greetEl);
    // late font swaps can move things without changing the block's width
    window.addEventListener("load", relayout);
    const sigImg = ht.querySelector<HTMLImageElement>(".hero-signature img");
    if (sigImg && !sigImg.complete) sigImg.addEventListener("load", relayout, { once: true });

    return () => {
      cancelAnimationFrame(raf);
      if (scrollRaf !== null) cancelAnimationFrame(scrollRaf);
      window.removeEventListener("scroll", onScroll);
      offIntro();
      cancelAnimationFrame(actRaf);
      revealObserver?.disconnect();
      window.removeEventListener("site:loop", replayHero);
      document.removeEventListener("mousemove", onMouseMoveKick);
      window.removeEventListener("load", onLoad);
      window.removeEventListener("resize", initM);
      ro.disconnect();
      window.removeEventListener("load", relayout);
    };
  }, []);

  return (
    <section
      id="hero"
      ref={rootRef}
      data-scene="01"
      data-scene-label={t({ pt: "Abertura", en: "Opening" }, lang)}
    >
      <div id="hero-sticky" ref={heroStickyRef}>
        <div className="hero-nav" id="heroNav" ref={heroNavRef}>
          <div className="hero-nav-logo">
            <Logo />
          </div>
          <div className="hero-nav-links">
            <a href="#work-intro">{t(dict.navWork, lang)}</a>
            <a href="#about">{t(dict.navAbout, lang)}</a>
            <a href="#contact">{t(dict.navContact, lang)}</a>
            <LanguageSwitcher />
          </div>
        </div>

        <div className="hero-text-wrap" id="heroTexts" ref={heroTextsRef}>
          <div
            className="hero-greeting"
            data-kinetic-block
            aria-label={`${t(dict.heroGreeting1, lang)} ${t(dict.heroGreeting2, lang)} ${t(dict.heroGreeting3, lang)}. ${t(dict.heroSubtitle, lang)}`}
          >
            <div className="hg-line">
              <span className="hg-w">{t(dict.heroGreeting1, lang)}</span>
            </div>
            <div className="hg-line">
              <span className="hg-w" style={{ transitionDelay: ".12s" }}>
                {t(dict.heroGreeting2, lang)}
              </span>
            </div>
            <div className="hg-line">
              <span className="hg-w" style={{ transitionDelay: ".24s" }}>
                {t(dict.heroGreeting3, lang)}
                <em>.</em>
                <span className="hg-base" aria-hidden="true" />
              </span>
            </div>
            <div className="hg-line hg-line-subtitle">
              <span className="hg-w hero-subtitle" style={{ transitionDelay: ".36s" }}>
                {t(dict.heroSubtitle, lang)}
              </span>
            </div>
          </div>
          <div className="hero-signature">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={withBasePath("/assets/signature-bruno.webp")} alt="" />
          </div>
        </div>

        <div className="hero-role" id="heroRole" ref={heroRoleRef}>
          <div className="hero-role-line">{t(dict.heroRoleLine, lang)}</div>
        </div>

        <svg className="hero-rope" aria-hidden="true">
          <line ref={ropeRef} opacity="0" />
        </svg>
        <div className="hero-crow" ref={crowRef} aria-hidden="true">
          <CorvoHero />
        </div>
        <div id="heroMedia" ref={heroMediaRef}>
          <div className="hero-media-inner">
            <iframe
              title="Showreel"
              frameBorder="0"
              allow="autoplay; fullscreen"
              allowFullScreen
              style={{ width: "100%", height: "100%", position: "absolute", top: 0, left: 0 }}
            />
          </div>
          <button
            type="button"
            className="hero-sound"
            ref={soundBtnRef}
            onClick={openReel}
            aria-label={t(dict.heroWatchSound, lang)}
            data-cursor="click"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 1.8v8.4L10 6z" fill="currentColor" />
            </svg>
            <span className="hero-sound-lbl">{t(dict.heroWatchSound, lang)}</span>
          </button>
        </div>

        <div className="hero-scroll-cue" id="heroScrollCue" ref={heroScrollCueRef}>
          <div className="scroll-mouse">
            <div className="scroll-dot" />
          </div>
          <span className="scroll-txt">{t(dict.heroScrollCue, lang)}</span>
        </div>
      </div>
      {reel &&
        createPortal(
          <div className="reel-player" role="dialog" aria-modal="true" aria-label={t(dict.heroWatchSound, lang)} onClick={closeReel}>
            <div className={"reel-frame" + (reel.vertical ? " vertical" : "")} onClick={(e) => e.stopPropagation()}>
              <iframe
                src={vimeoPlayerSrc(reel.id)}
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
                title="Showreel"
              />
            </div>
            <button type="button" className="arc-close reel-close" ref={reelCloseRef} onClick={closeReel} aria-label={t(dict.heroCloseReel, lang)} data-cursor="click">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
            </button>
          </div>,
          document.body
        )}
    </section>
  );
}
