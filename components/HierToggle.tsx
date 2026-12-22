"use client";

import { useEffect, useState } from "react";

/*
 * Teste (/teste): alterna a hierarquia do hero.
 *   A (atual)  "Oi, eu sou Bruno." gigante, posicionamento embaixo.
 *   B (nova)   "Oi, eu sou Bruno." vira uma linha de abertura e a frase de
 *              posicionamento vira o título.
 * O CSS fica em app/teste/teste.css (html.hier-b).
 */
// fixed: produção usa a hierarquia B sem botão
export default function HierToggle({ fixed = false }: { fixed?: boolean } = {}) {
  const [b, setB] = useState(false);

  const apply = (on: boolean) => {
    document.documentElement.classList.toggle("hier-b", on);
    // o hero mede o texto para posicionar o card: avisa que mudou
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  };

  useEffect(() => {
    let on = false;
    try {
      on = fixed || localStorage.getItem("aue-hier") === "b";
    } catch {}
    if (on) {
      apply(true);
      setB(true);
    }
    return () => document.documentElement.classList.remove("hier-b");
  }, []);

  const toggle = () => {
    apply(!b);
    try {
      localStorage.setItem("aue-hier", b ? "a" : "b");
    } catch {}
    setB(!b);
  };

  if (fixed) return null;
  return (
    <button className="pal-toggle hier-toggle" data-cursor="click" onClick={toggle} aria-pressed={b}>
      <span className="hier-ico" aria-hidden="true">
        <i className={b ? "" : "big"} />
        <i className={b ? "big" : ""} />
      </span>
      Hierarquia {b ? "B · tese" : "A · atual"}
    </button>
  );
}
