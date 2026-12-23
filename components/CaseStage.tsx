"use client";

import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/LanguageContext";
import { withBasePath } from "@/lib/basePath";
import type { CaseData, CaseBlock } from "@/lib/cases";

type Lang = "pt" | "en";

// O case usa as mesmas peças da galeria: casas de canto 16px com fio âmbar,
// blocos verdes, o bloco tipográfico em League Gothic e o bloco âmbar cheio.
function Label({ b, lang }: { b: CaseBlock; lang: Lang }) {
  return (
    <p className="cz-label">
      <span className="cz-n">{b.n}</span> {t(b.label, lang)}
    </p>
  );
}

function Tiles({ b, lang }: { b: CaseBlock; lang: Lang }) {
  if (b.k === "quote")
    return (
      <>
        <div className="cz-t cz-amber s2">
          <Label b={b} lang={lang} />
          <p className="cz-q">{t(b.quote, lang)}</p>
        </div>
        <div className="cz-t s2 cz-end">
          <div className="cz-body">{b.body.map((p, i) => <p key={i}>{t(p, lang)}</p>)}</div>
        </div>
      </>
    );
  if (b.k === "cards") {
    const two = b.cards.length === 2;
    return (
      <>
        <div className={"cz-t " + (two ? "s2" : "s1")}>
          <Label b={b} lang={lang} />
          <h3 className="cz-h">{t(b.title, lang)}</h3>
          {b.outro && <p className="cz-small">{t(b.outro, lang)}</p>}
        </div>
        {b.cards.map((c, i) => (
          <div key={i} className="cz-t cz-green s1">
            <span className="cz-chip">{t(c.tag, lang)}</span>
            <h4 className="cz-h4">{t(c.title, lang)}</h4>
            <p className="cz-small">{t(c.body, lang)}</p>
          </div>
        ))}
      </>
    );
  }
  if (b.k === "gallery")
    return (
      <>
        <div className="cz-t s2">
          <Label b={b} lang={lang} />
          <h3 className="cz-h">{t(b.title, lang)}</h3>
          <div className="cz-body">{b.body.map((p, i) => <p key={i}>{t(p, lang)}</p>)}</div>
        </div>
        {b.images.map((im, i) => (
          <figure key={i} className={"cz-t cz-img " + (im.wide ? "s4" : "s1")}>
            <img src={withBasePath("/" + im.src)} alt={t(im.caption, lang)} loading="lazy" />
            <figcaption className="cz-cap">{t(im.caption, lang)}</figcaption>
          </figure>
        ))}
      </>
    );
  if (b.k === "steps")
    return (
      <div className="cz-t s4">
        <Label b={b} lang={lang} />
        <h3 className="cz-h">{t(b.title, lang)}</h3>
        <ol className="cz-steps">
          {b.steps.map((s, i) => (
            <li key={i} className={b.goal && i === b.steps.length - 1 ? "goal" : ""}>
              <span className="cz-sn">{String(i + 1).padStart(2, "0")}</span>
              <h4>{t(s.title, lang)}</h4>
              <p>{t(s.body, lang)}</p>
            </li>
          ))}
        </ol>
      </div>
    );
  if (b.k === "risks")
    return (
      <>
        <div className="cz-t s4 cz-row">
          <Label b={b} lang={lang} />
          <h3 className="cz-h">{t(b.title, lang)}</h3>
        </div>
        {b.risks.map((r, i) => (
          <div key={i} className="cz-t s1 cz-risk">
            <p className="r">{t(r.risk, lang)}</p>
            <p className="f">{t(r.fix, lang)}</p>
          </div>
        ))}
      </>
    );
  return (
    <>
      <div className="cz-t s2">
        <Label b={b} lang={lang} />
        <h3 className="cz-h">{t(b.title, lang)}</h3>
      </div>
      <div className="cz-t s2 cz-end">
        <div className="cz-body">{b.body.map((p, i) => <p key={i}>{t(p, lang)}</p>)}</div>
      </div>
    </>
  );
}

export function CaseStage({ data, lang, onClose }: { data: CaseData; lang: Lang; onClose: () => void }) {
  const [shown, setShown] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const r = requestAnimationFrame(() => setShown(true));
    scrollRef.current?.focus();
    return () => cancelAnimationFrame(r);
  }, []);
  const en = lang === "en";
  return (
    <div className={"cz" + (shown ? " in" : "")} role="dialog" aria-modal="true" aria-label={t(data.title, lang)}>
      <div className="cz-shade" onClick={onClose} />
      <div className="cz-scroll" ref={scrollRef} tabIndex={-1} data-lenis-prevent>
        <article className="cz-page">
          <header className="cz-head">
            <p className="cz-eyebrow">{t(data.eyebrow, lang)}</p>
            <button type="button" className="cz-x" onClick={onClose} data-cursor="click" aria-label={en ? "Close" : "Fechar"}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
            </button>
          </header>
          <div className="cz-grid">
            <div className="cz-t cz-type s2">
              <h2 className="cz-title">{t(data.title, lang)}.</h2>
            </div>
            <figure className="cz-t cz-img s2 cz-hero">
              <img src={withBasePath("/" + data.hero)} alt="" />
            </figure>
            <div className="cz-t s2">
              <p className="cz-lede">{t(data.lede, lang)}</p>
              <div className="cz-chips">{data.facts.map((f, i) => <span key={i} className="cz-chip">{t(f, lang)}</span>)}</div>
            </div>
            <div className="cz-t cz-green s2 cz-end">
              <p className="cz-label">{en ? "Project status" : "Status do projeto"}</p>
              <p className="cz-small">{t(data.status, lang)}</p>
            </div>
            {data.blocks.map((b) => <Tiles key={b.n} b={b} lang={lang} />)}
            <div className="cz-t cz-amber s3">
              <p className="cz-label">{t(data.role.label, lang)}</p>
              <p className="cz-role">{t(data.role.body, lang)}</p>
            </div>
            <button type="button" className="cz-t cz-back s1" onClick={onClose} data-cursor="click">
              <span>{en ? "Back to the gallery" : "Voltar à galeria"}</span>
              <span aria-hidden="true">←</span>
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
