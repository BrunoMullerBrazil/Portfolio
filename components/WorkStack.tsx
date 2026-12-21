"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage, t } from "@/lib/LanguageContext";
import { dict } from "@/lib/translations";
import { SplitText } from "./SplitText";
import { CASES } from "@/lib/destaques";
import { vimeoPlayerUrl } from "@/lib/projects";
import { trackEvent } from "@/lib/analytics";
import s from "./WorkStack.module.css";

/*
 * Trabalhos em telas empilhadas (teste em /teste).
 * Cada case ocupa a tela inteira e fica preso no topo; o próximo sobe por
 * cima e o anterior recua (escala, escurece). Dentro de cada tela, o vídeo
 * desce um pouco mais devagar que a página (parallax) e o título entra
 * quando a tela assenta. Tudo preso ao scroll: parou, parou.
 */

const pad = (n: number) => (n < 10 ? "0" : "") + n;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default function WorkStack() {
  const { lang } = useLanguage();
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const [near, setNear] = useState<boolean[]>(() => CASES.map(() => false));
  const [playing, setPlaying] = useState<number | null>(null);

  // vídeo de fundo só carrega quando a tela está perto
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const i = Number((e.target as HTMLElement).dataset.i);
          setNear((n) => (n[i] ? n : n.map((v, k) => (k === i ? true : v))));
        }),
      { rootMargin: "100% 0px" }
    );
    cardRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  // empilhamento + parallax, presos ao scroll
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let dirty = true;
    const onScroll = () => {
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
        const next = cards[i + 1];
        // q: 0 → 1 enquanto a próxima tela cobre esta
        const q = next ? clamp(1 - next.getBoundingClientRect().top / vh, 0, 1) : 0;
        // e: 1 → 0 enquanto esta tela entra (topo de vh até 0)
        const top = el.getBoundingClientRect().top;
        const e = clamp(top / vh, 0, 1);
        el.style.setProperty("--q", q.toFixed(4));
        el.style.setProperty("--e", e.toFixed(4));
        el.classList.toggle(s.on, top < vh * 0.4 && q < 0.85);
      });
    };
    if (!reduced) {
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      raf = requestAnimationFrame(tick);
    } else cardRefs.current.forEach((el) => el?.classList.add(s.on));
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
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
        <div className="wi-eyebrow reveal">{t(dict.workIntroEyebrow, lang)}</div>
        <h2 className={"wi-line reveal reveal-d1 m-head " + s.heading}>
          <span className="mline">
            <SplitText text={t(dict.workIntroHeading, lang)} />
          </span>
        </h2>
      </header>

      <div className={s.stack}>
        {CASES.map((c, i) => {
          const isPlaying = playing === i;
          return (
            <article
              key={c.slot}
              data-i={i}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className={s.card}
            >
              <div className={s.frame}>
                <div className={s.media}>
                  {near[i] && !isPlaying && (
                    <iframe
                      className={s.bg}
                      src={vimeoPlayerUrl(c, "background=1&autoplay=1&loop=1&muted=1&autopause=0")}
                      allow="autoplay; fullscreen; picture-in-picture"
                      title={t(c.name, lang)}
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                  )}
                  {isPlaying && (
                    <iframe
                      className={s.player}
                      src={vimeoPlayerUrl(c, "autoplay=1&title=0&byline=0&portrait=0")}
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                      title={t(c.name, lang)}
                    />
                  )}
                </div>
                {!isPlaying && <div className={s.shade} aria-hidden="true" />}

                {!isPlaying && (
                  <div className={s.meta}>
                    <div className={s.top}>
                      <span className={s.num}>
                        {pad(i + 1)} <i>/ {pad(CASES.length)}</i>
                      </span>
                      <span className={s.client}>
                        {c.client} · {c.year}
                      </span>
                    </div>

                    <div className={s.bottom}>
                      <h3 className={s.title}>
                        <span className={s.line}>
                          <span>{t(c.name, lang)}</span>
                        </span>
                      </h3>
                      <div className={s.row}>
                        <span className={s.tags}>{t(c.tags, lang)}</span>
                        {t(c.proof, lang) && <span className={s.proof}>{t(c.proof, lang)}</span>}
                        <button
                          className={s.watch}
                          data-cursor="click"
                          onClick={() => {
                            setPlaying(i);
                            trackEvent?.("work_stack_play", { slot: c.slot });
                          }}
                        >
                          {t({ pt: "Assistir com som", en: "Watch with sound" }, lang)}
                          <span aria-hidden="true">→</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {isPlaying && (
                  <button className={s.close} data-cursor="click" onClick={() => setPlaying(null)}>
                    {t({ pt: "Fechar", en: "Close" }, lang)} ×
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
