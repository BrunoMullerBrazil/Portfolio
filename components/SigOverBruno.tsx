"use client";

import { useEffect } from "react";
import { withBasePath } from "@/lib/basePath";

/*
 * Teste (/teste): a assinatura sai do lado direito e vai em vermelho vivo
 * por cima do "Bruno." do hero, centrada na palavra: o nome em bold fica
 * atrás, como moldura da assinatura. A imagem da
 * assinatura vira máscara (a cor vem do CSS), entra num traço da esquerda
 * para a direita depois que o "Oi, eu sou Bruno." assenta.
 */
export default function SigOverBruno() {
  useEffect(() => {
    let tries = 0;
    let el: HTMLSpanElement | null = null;
    const mount = () => {
      const greet = document.querySelector<HTMLElement>(".hero-greeting");
      const lines = greet?.querySelectorAll<HTMLElement>(".hg-line");
      const line = lines && lines[2];
      if (!greet || !line) {
        if (tries++ < 40) setTimeout(mount, 100);
        return;
      }
      document.documentElement.classList.add("sig-over");
      el = document.createElement("span");
      el.className = "sig-red";
      el.setAttribute("aria-hidden", "true");
      el.style.setProperty("--sig", `url("${withBasePath("/assets/signature-bruno.webp")}")`);
      greet.appendChild(el);
      place();
    };
    // centra a assinatura sobre a palavra "Bruno" (a 3ª linha)
    const place = () => {
      const greet = document.querySelector<HTMLElement>(".hero-greeting");
      const line = greet?.querySelectorAll<HTMLElement>(".hg-line")[2];
      const w = line?.querySelector<HTMLElement>(".hg-w");
      if (!greet || !line || !w || !el) return;
      // a linha não anima (a palavra sobe por dentro dela na entrada):
      // altura e topo vêm da linha, a largura vem da palavra
      const g = greet.getBoundingClientRect();
      const lr = line.getBoundingClientRect();
      const wr = w.getBoundingClientRect();
      const r = { left: wr.left, width: wr.width, top: lr.top, height: lr.height };
      // menor, no miolo da palavra (de "R" até "N"); na hierarquia B o
      // "Bruno" fica pequeno, então a assinatura tem um tamanho mínimo
      const width = Math.max(r.width * 0.5, 110);
      el.style.width = width + "px";
      // centrada na palavra (a tinta da imagem já é centrada no quadro);
      // o topo é o meio das maiúsculas, a altura sai no translate do CSS
      el.style.left = r.left - g.left + r.width * 0.5 - width / 2 + "px";
      el.style.top = r.top - g.top + r.height * 0.4 + "px";
    };
    mount();
    // a sombra da janela (que agora fica por cima do texto) some enquanto o
    // card do showreel cresce para a tela cheia
    const hero = document.getElementById("hero-sticky");
    const fade = () => {
      const k = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.7)));
      hero?.style.setProperty("--winop", (1 - k).toFixed(3));
    };
    fade();
    window.addEventListener("scroll", fade, { passive: true });
    const ro = new ResizeObserver(place);
    const greet = document.querySelector(".hero-greeting");
    if (greet) ro.observe(greet);
    window.addEventListener("resize", place);
    document.fonts?.ready.then(place);
    // a palavra só para de mexer depois da entrada e da troca de fonte:
    // reposiciona a cada quadro nos primeiros segundos e quando a própria
    // palavra muda de tamanho
    const t0 = performance.now();
    let raf = 0;
    const follow = () => {
      place();
      if (performance.now() - t0 < 6000) raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    document.fonts?.addEventListener?.("loadingdone", place);
    const word = document.querySelectorAll(".hero-greeting .hg-line")[2]?.querySelector(".hg-w");
    if (word) ro.observe(word);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      document.fonts?.removeEventListener?.("loadingdone", place);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", fade);
      el?.remove();
      document.documentElement.classList.remove("sig-over");
    };
  }, []);
  return null;
}
