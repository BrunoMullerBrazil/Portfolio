"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage, t } from "@/lib/LanguageContext";
import { dict } from "@/lib/translations";
import { SplitText } from "./SplitText";
import { CASES } from "@/lib/destaques";
import { vimeoPlayerUrl } from "@/lib/projects";
import { trackEvent } from "@/lib/analytics";
import WorksArchive from "./WorksArchive";
import s from "./WorkStack.module.css";

/*
 * Trabalhos empilhados, na lógica do Siena (teste em /teste).
 * Cada case é uma janela com cantos arredondados que prende logo abaixo do
 * menu; a ponta do próximo aparece no rodapé. Quando o próximo sobe, o
 * atual não escala nem escurece: ele vai sendo recortado de baixo para
 * cima até virar uma faixa fina e sumir, sempre com um respiro escuro
 * entre os dois. A imagem acompanha o recorte pela metade, então a faixa
 * mostra o meio do quadro. O título embaralha as letras quando o case
 * assenta e no hover.
 */

const pad = (n: number) => (n < 10 ? "0" : "") + n;
const GAP = 12; // respiro entre um case e o próximo (px)
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/\\_-";

function scramble(el: HTMLElement, text: string) {
  const prev = (el as HTMLElement & { _scr?: number })._scr;
  if (prev) cancelAnimationFrame(prev);
  const start = performance.now();
  const dur = 520 + text.length * 14;
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / dur);
    const fixed = Math.floor(p * text.length);
    let out = "";
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (i < fixed || ch === " " || ch === "—") out += ch;
      else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    el.textContent = out;
    if (p < 1)
      (el as HTMLElement & { _scr?: number })._scr =
        requestAnimationFrame(step);
    else el.textContent = text;
  };
  (el as HTMLElement & { _scr?: number })._scr = requestAnimationFrame(step);
}

export default function WorkStack() {
  const { lang } = useLanguage();
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const titleRefs = useRef<(HTMLElement | null)[]>([]);
  const [near, setNear] = useState<boolean[]>(() => CASES.map(() => false));
  const [playing, setPlaying] = useState<number | null>(null);
  const langRef = useRef(lang);
  langRef.current = lang;

  // vídeo de fundo só carrega quando o case está perto
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const i = Number((e.target as HTMLElement).dataset.i);
          setNear((n) => (n[i] ? n : n.map((v, k) => (k === i ? true : v))));
        }),
      { rootMargin: "100% 0px" },
    );
    cardRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  // recorte preso ao scroll + título que embaralha ao assentar
  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const active = CASES.map(() => false);
    let raf = 0;
    let dirty = true;
    const mark = () => {
      dirty = true;
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!dirty) return;
      dirty = false;
      const vh = window.innerHeight;
      const cards = cardRefs.current;
      cards.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const next = cards[i + 1];
        // quanto do rodapé deste case já foi tomado pelo próximo
        const gap = parseFloat(getComputedStyle(el).marginBottom) || GAP;
        const cut = next
          ? Math.max(
              0,
              Math.min(
                r.height,
                r.bottom - (next.getBoundingClientRect().top - gap),
              ),
            )
          : 0;
        const k = r.height ? cut / r.height : 0;
        el.style.setProperty("--cut", cut.toFixed(1) + "px");
        el.style.setProperty("--k", k.toFixed(4));
        // assentou: topo perto do topo da tela e quase inteiro à mostra
        const on = r.top < vh * 0.35 && r.bottom > vh * 0.5 && k < 0.4;
        if (on && !active[i]) {
          const tt = titleRefs.current[i];
          if (tt && !reduced) scramble(tt, t(CASES[i].name, langRef.current));
        }
        active[i] = on;
        el.classList.toggle(s.on, on || reduced);
      });
    };
    window.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("resize", mark);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", mark);
      window.removeEventListener("resize", mark);
    };
  }, []);

  // ímã: quando o scroll para no meio de uma troca, o mostruário puxa
  // para o case mais perto, com leve tendência para o lado em que se ia
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last = window.scrollY;
    let dir = 0;
    let timer = 0;
    let busy = false;
    const points = () => {
      const cards = cardRefs.current.filter(Boolean) as HTMLElement[];
      if (!cards.length) return null;
      const stack = cards[0].parentElement as HTMLElement;
      const cs = getComputedStyle(cards[0]);
      const top = parseFloat(cs.top) || 0;
      const step = cards[0].offsetHeight + (parseFloat(cs.marginBottom) || 0);
      const s0 = stack.getBoundingClientRect().top + window.scrollY - top;
      return { s0, step, n: cards.length };
    };
    const settle = () => {
      if (busy) return;
      const pt = points();
      if (!pt) return;
      const { s0, step, n } = pt;
      const y = window.scrollY;
      const sLast = s0 + (n - 1) * step;
      // fora do mostruário (ou saindo dele) o scroll é livre
      if (y > sLast + 1 || y < s0 - step * 0.6) return;
      if (y < s0 && dir <= 0) return;
      const pos = (y - s0) / step;
      const base = Math.floor(pos);
      const frac = pos - base;
      let idx = dir > 0 ? (frac > 0.12 ? base + 1 : base) : frac < 0.88 ? base : base + 1;
      idx = Math.max(0, Math.min(n - 1, idx));
      const target = s0 + idx * step;
      if (Math.abs(target - y) < 2) return;
      busy = true;
      const done = () => {
        busy = false;
        last = window.scrollY;
      };
      const lenis = window._lenis;
      if (lenis) {
        lenis.scrollTo(target, {
          duration: 0.9,
          easing: (t: number) => 1 - Math.pow(1 - t, 4),
          onComplete: done,
        });
        setTimeout(done, 1200);
      } else {
        window.scrollTo({ top: target, behavior: "smooth" });
        setTimeout(done, 900);
      }
    };
    const onScroll = () => {
      const y = window.scrollY;
      if (!busy && Math.abs(y - last) > 0.5) dir = y > last ? 1 : -1;
      last = y;
      clearTimeout(timer);
      timer = window.setTimeout(settle, 140);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <section
      id="work-intro"
      className={s.section}
      data-scene="02"
      data-scene-label={t({ pt: "Trabalho", en: "Work" }, lang)}
    >
      <header className={s.head}>
        <div className="wi-eyebrow reveal">
          {t(dict.workIntroEyebrow, lang)}
        </div>
        <h2 className={"wi-line reveal reveal-d1 m-head " + s.heading}>
          <span className="mline">
            <SplitText text={t(dict.workIntroHeading, lang)} />
          </span>
        </h2>
      </header>

      <div className={s.stack}>
        {CASES.map((c, i) => {
          const isPlaying = playing === i;
          const name = t(c.name, lang);
          return (
            <article
              key={c.slot}
              data-i={i}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className={s.card}
            >
              {c.poster && (
                <img className={s.ambient} src={c.poster} alt="" aria-hidden="true" />
              )}
              <div className={s.frame}>
                <div className={s.media}>
                  {near[i] && !isPlaying && c.loop && (
                    <video
                      className={s.bgv}
                      src={c.loop}
                      poster={c.poster}
                      muted
                      loop
                      playsInline
                      autoPlay
                      preload="auto"
                      aria-hidden="true"
                    />
                  )}
                  {near[i] && !isPlaying && !c.loop && (
                    <iframe
                      className={s.bg}
                      src={vimeoPlayerUrl(
                        c,
                        "background=1&autoplay=1&loop=1&muted=1&autopause=0",
                      )}
                      allow="autoplay; fullscreen; picture-in-picture"
                      title={name}
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                  )}
                  {isPlaying && (
                    <iframe
                      className={s.player}
                      src={vimeoPlayerUrl(
                        c,
                        "autoplay=1&title=0&byline=0&portrait=0",
                      )}
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                      title={name}
                    />
                  )}
                </div>
                {!isPlaying && <div className={s.shade} aria-hidden="true" />}

                {!isPlaying && (
                  <div className={s.meta}>
                    <div className={s.top}>
                      <div className={s.year}>
                        {c.year && <span>{c.year}</span>}
                        <small>
                          {pad(i + 1)} / {pad(CASES.length)}
                        </small>
                      </div>
                      {t(c.proof, lang) && (
                        <p className={s.proof}>“{t(c.proof, lang)}”</p>
                      )}
                    </div>

                    <div className={s.bottom}>
                      <div>
                        <h3
                          className={s.title}
                          aria-label={name}
                          onMouseEnter={(e) =>
                            scramble(
                              e.currentTarget.firstElementChild as HTMLElement,
                              name,
                            )
                          }
                        >
                          <span
                            aria-hidden="true"
                            ref={(el) => {
                              titleRefs.current[i] = el;
                            }}
                          >
                            {name}
                          </span>
                        </h3>
                        <dl className={s.credits}>
                          <div>
                            <dt>{t({ pt: "Cliente", en: "Client" }, lang)}</dt>
                            <dd>{c.client}</dd>
                          </div>
                          <div>
                            <dt>{t({ pt: "Frente", en: "Scope" }, lang)}</dt>
                            <dd>{t(c.tags, lang)}</dd>
                          </div>
                        </dl>
                      </div>
                      {c.vimeoId && (
                        <button
                          className={s.watch}
                          data-cursor="click"
                          onClick={() => {
                            setPlaying(i);
                            trackEvent?.("work_stack_play", { slot: c.slot });
                          }}
                        >
                          {t({ pt: "Assistir", en: "Watch" }, lang)}
                          <span aria-hidden="true">→</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {isPlaying && (
                  <button
                    className={s.close}
                    data-cursor="click"
                    onClick={() => setPlaying(null)}
                  >
                    {t({ pt: "Fechar", en: "Close" }, lang)} ×
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className={s.all}>
        <WorksArchive />
      </div>
    </section>
  );
}
