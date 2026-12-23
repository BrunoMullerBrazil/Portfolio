"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { withBasePath } from "@/lib/basePath";

// ── O corvo: mora no quadro âmbar da galeria e guia a primeira visita ──

export type CorvoPose = "idle" | "blink" | "sip" | "look" | "doze" | "wave" | "startle";
const POSES: CorvoPose[] = ["idle", "blink", "sip", "look", "doze", "wave", "startle"];
const src = (p: string) => withBasePath(`/corvo/${p}.webp`);

export function CorvoTile({ force, hop, onClick, lang }: { force: CorvoPose | null; hop: boolean; onClick: () => void; lang: "pt" | "en" }) {
  const [pose, setPose] = useState<CorvoPose>("idle");
  const idleSince = useRef(Date.now());
  const hover = useRef(false);

  // ciclo parado: pisca, bebe, olha para trás; cochila se ninguém aparece
  useEffect(() => {
    if (force) return;
    let alive = true;
    let t: number;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      if (!alive) return;
      if (hover.current) { t = window.setTimeout(tick, 800); return; }
      if (Date.now() - idleSince.current > 28000) { setPose("doze"); t = window.setTimeout(tick, 1500); return; }
      const r = Math.random();
      const [p, d] = r < 0.5 ? (["blink", 160] as const) : r < 0.78 ? (["sip", 1300] as const) : (["look", 1500] as const);
      setPose(p);
      t = window.setTimeout(() => { if (!alive) return; setPose("idle"); t = window.setTimeout(tick, 2600 + Math.random() * 3200); }, d);
    };
    if (!reduce) t = window.setTimeout(tick, 2200);
    return () => { alive = false; window.clearTimeout(t); };
  }, [force]);

  const shown = force || pose;
  return (
    <button
      type="button"
      className={"arc-crow" + (hop ? " hop" : "")}
      data-cursor="click"
      aria-label={lang === "en" ? "The crow, the gallery's set assistant" : "O corvo, assistente de set da galeria"}
      onClick={onClick}
      onPointerEnter={() => { hover.current = true; idleSince.current = Date.now(); if (!force) setPose("wave"); }}
      onPointerLeave={() => { hover.current = false; idleSince.current = Date.now(); if (!force) setPose("idle"); }}
    >
      <span className="arc-crow-stage">
        {POSES.map((p) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={p} src={src(p)} alt="" className={p === shown ? "on" : ""} draggable={false} />
        ))}
      </span>
    </button>
  );
}

// durante a fala ele sai do quadro e fica em pé na borda da caixa
function CorvoPerch() {
  const [pose, setPose] = useState<CorvoPose>("wave");
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setPose("idle"); return; }
    let t = 0;
    const rest = () => { setPose("idle"); t = window.setTimeout(act, 2200 + Math.random() * 2800); };
    const act = () => {
      const r = Math.random();
      const [p, d] = r < 0.5 ? (["blink", 160] as const) : r < 0.8 ? (["look", 1500] as const) : (["sip", 1300] as const);
      setPose(p);
      t = window.setTimeout(rest, d);
    };
    t = window.setTimeout(rest, 1100);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <span className="crow-perch" aria-hidden="true">
      {POSES.map((p) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={p} src={src(p)} alt="" className={p === pose ? "on" : ""} draggable={false} />
      ))}
    </span>
  );
}

export type CorvoFace = "neutro" | "animado" | "sorriso";
export type CorvoButton = { label: string; primary?: boolean; onClick: () => void };

export function CorvoDialog({ face, title, sub, buttons, onClose, lang, perch = true }: {
  face: CorvoFace; title: string; sub?: string; buttons: CorvoButton[]; onClose: () => void; lang: "pt" | "en"; perch?: boolean;
}) {
  const [typed, setTyped] = useState(0);
  const [shown, setShown] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(r); }, []);
  // a fala aparece letra a letra, como num jogo
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setTyped(title.length); return; }
    setTyped(0);
    let i = 0;
    const id = window.setInterval(() => { i += 1; setTyped(i); if (i >= title.length) window.clearInterval(id); }, 26);
    return () => window.clearInterval(id);
  }, [title]);
  const done = typed >= title.length;
  const skip = useCallback(() => setTyped(title.length), [title]);
  return (
    <div className={"crow-dlg" + (shown ? " in" : "")} role="dialog" aria-live="polite" aria-label={lang === "en" ? "The crow" : "O corvo"} onClick={(e) => { e.stopPropagation(); if (!done) skip(); }}>
      {perch && <CorvoPerch />}
      <div className="crow-face">
        <span className="crow-face-box" />
        {(["neutro", "animado", "sorriso"] as CorvoFace[]).map((f) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f} src={withBasePath(`/corvo/retrato-${f}.webp`)} alt="" className={f === face ? "on" : ""} draggable={false} />
        ))}
      </div>
      <div className="crow-txt">
        <p className="crow-who">
          <span className="crow-name">{lang === "en" ? "Crow" : "Corvo"}</span>
          <span className="crow-role">{lang === "en" ? "Set assistant" : "Assistente de set"}</span>
        </p>
        <p className="crow-line" aria-label={title}>
          <span aria-hidden="true">{title.slice(0, typed)}</span>
          <span aria-hidden="true" className="crow-ghost">{title.slice(typed)}</span>
        </p>
        {sub && <p className={"crow-sub" + (done ? " on" : "")}>{sub}</p>}
        <div className={"crow-btns" + (done ? " on" : "")}>
          {buttons.map((b, i) => (
            <button key={i} type="button" className={"crow-btn" + (b.primary ? " pri" : "")} data-cursor="click" onClick={(e) => { e.stopPropagation(); b.onClick(); }}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="crow-x" data-cursor="click" aria-label={lang === "en" ? "Close" : "Fechar"} onClick={(e) => { e.stopPropagation(); onClose(); }}>
        <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
