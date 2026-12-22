"use client";

import { useEffect, useState } from "react";

/*
 * Teste (/teste): alterna a fonte dos títulos grandes (cases e, na paleta
 * B, o "Oi, eu sou Bruno."). O CSS de cada opção está em
 * app/teste/teste.css (html[data-dfont=...]).
 */
const FONTS = [
  { id: "anton", label: "Anton" },
  { id: "archivo", label: "Archivo Condensed" },
  { id: "bigshoulders", label: "Big Shoulders" },
  { id: "antonio", label: "Antonio" },
  { id: "league", label: "League Gothic" },
];

export default function FontToggle({ vars = "" }: { vars?: string }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    let k = 0;
    try {
      k = Math.max(0, FONTS.findIndex((f) => f.id === localStorage.getItem("aue-dfont")));
    } catch {}
    setI(k);
    // as variáveis das fontes ficam no <html>, onde o --dfont é resolvido
    const cls = vars.split(" ").filter(Boolean);
    document.documentElement.classList.add(...cls);
    document.documentElement.dataset.dfont = FONTS[k].id;
    return () => {
      document.documentElement.classList.remove(...cls);
      delete document.documentElement.dataset.dfont;
    };
  }, [vars]);

  const next = () => {
    const k = (i + 1) % FONTS.length;
    setI(k);
    document.documentElement.dataset.dfont = FONTS[k].id;
    try {
      localStorage.setItem("aue-dfont", FONTS[k].id);
    } catch {}
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  };

  return (
    <button className="pal-toggle font-toggle" data-cursor="click" onClick={next}>
      <span className="font-ico" aria-hidden="true">Aa</span>
      Título {i + 1}/{FONTS.length} · {FONTS[i].label}
    </button>
  );
}
