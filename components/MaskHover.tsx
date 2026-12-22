"use client";

import { useEffect } from "react";

/*
 * Teste (/teste): botões "Assista" brancos com o âmbar surgindo por
 * máscara a partir do cursor. Aqui só se escreve a posição do cursor
 * (--mx/--my) no botão sob ele; o desenho fica em app/teste/teste.css.
 */
const SEL = '.hero-sound,[class*="WorkStack_watch"]';

export default function MaskHover() {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const b = (e.target as Element | null)?.closest?.(SEL) as HTMLElement | null;
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.style.setProperty("--mx", e.clientX - r.left + "px");
      b.style.setProperty("--my", e.clientY - r.top + "px");
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerover", move, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerover", move);
    };
  }, []);
  return null;
}
