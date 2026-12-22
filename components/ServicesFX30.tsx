"use client";

import { useEffect, useRef, useState } from "react";
import { WHATSAPP_NUMBER } from "./WhatsAppButton";
import { useLanguage, t } from "@/lib/LanguageContext";
import { dict } from "@/lib/translations";
import { withBasePath } from "@/lib/basePath";
import s from "./ServicesFX30.module.css";

/*
 * Teste (/teste): Serviços como a câmera desmontada, peça por peça.
 * As peças vêm de uma única prancha (public/fx30/sony fx3.jpeg): cada uma é
 * recortada no navegador e o fundo claro da prancha vira transparência.
 * Rolando, a câmera montada se abre (vista explodida) e depois passa por
 * cinco etapas, uma por serviço: a peça daquele serviço sai do eixo e acende,
 * a palavra da etapa aparece grande atrás, as outras peças recuam.
 */

type L = { pt: string; en: string };
type Part = { n: string; piece: L; name: L; word: L; desc: L };

const PARTS: Part[] = [
  {
    n: "01",
    piece: { pt: "Lente", en: "Lens" },
    name: { pt: "Estratégia", en: "Strategy" },
    word: { pt: "Estratégia", en: "Strategy" },
    desc: {
      pt: "Define o enquadramento: o que merece ser feito. Leitura do número, plano por fase, pauta com função e meta que dá para defender.",
      en: "Sets the frame: what deserves to be made. Reading the numbers, a phased plan, content with a job and a target you can defend.",
    },
  },
  {
    n: "02",
    piece: { pt: "Tampa de comandos", en: "Control deck" },
    name: { pt: "Direção", en: "Direction" },
    word: { pt: "Direção", en: "Direction" },
    desc: {
      pt: "Onde está o REC: o que a peça mostra e por quê. Roteiro, formato autoral, edição e motion para que cada vídeo diga o que precisa.",
      en: "Where the REC button lives: what the piece shows, and why. Script, original formats, editing and motion so every video says what it needs to.",
    },
  },
  {
    n: "03",
    piece: { pt: "Estrutura interna", en: "Inner frame" },
    name: { pt: "Sistema", en: "System" },
    word: { pt: "Sistema", en: "System" },
    desc: {
      pt: "A estrutura que faz o time andar sem depender de uma pessoa: quadro, padrões, capacidade, briefing com dono e prazo.",
      en: "The structure that keeps the team moving without depending on one person: board, standards, capacity, briefs with an owner and a date.",
    },
  },
  {
    n: "04",
    piece: { pt: "Placa e sensor", en: "Board and sensor" },
    name: { pt: "IA no processo", en: "AI in the process" },
    word: { pt: "IA", en: "AI" },
    desc: {
      pt: "Atravessa as outras peças: pesquisa, primeira montagem e ferramentas internas. O critério continua humano.",
      en: "Runs through every other part: research, first assembly and in-house tools. The judgment stays human.",
    },
  },
  {
    n: "05",
    piece: { pt: "Chassi e cartão", en: "Chassis and card" },
    name: { pt: "Auditoria", en: "Audit" },
    word: { pt: "Auditoria", en: "Audit" },
    desc: {
      pt: "O que fica registrado: o que saiu, o que funcionou e o que eu mesmo errei. A operação aprende com o próprio histórico.",
      en: "What gets recorded: what shipped, what worked and what I got wrong. The operation learns from its own history.",
    },
  },
];

// recortes na prancha [x, y, largura, altura] e a etapa de cada peça.
// Ordem de desenho: de baixo (chassi) para cima (para-sol).
const SRC = "/fx30/sony%20fx3.jpeg";
const PIECES: { g: number; r: [number, number, number, number] }[] = [
  { g: 4, r: [215, 790, 240, 195] },
  { g: 3, r: [226, 726, 218, 76] },
  { g: 2, r: [216, 630, 240, 108] },
  { g: 1, r: [208, 520, 272, 116] },
  { g: 0, r: [282, 430, 128, 83] },
  { g: 0, r: [277, 358, 141, 72] },
  { g: 0, r: [272, 255, 153, 95] },
  { g: 0, r: [285, 182, 128, 73] },
  { g: 0, r: [260, 45, 175, 133] },
];
// área da prancha ocupada pelas peças
const X0 = 200, Y0 = 40, W = 290, H = 950;
const CY = Y0 + H / 2;
const SCALE = 2.5;

async function cutPieces(): Promise<string[]> {
  const img = new Image();
  img.src = withBasePath(SRC);
  await img.decode();
  return PIECES.map(({ r: [x, y, w, h] }) => {
    // 1) alfa no tamanho original: fundo creme vira transparência, as linhas
    //    laranja das chamadas somem, a sombra clara embaixo das peças também,
    //    e uma abertura 3×3 apaga o pontilhado
    const c0 = document.createElement("canvas");
    c0.width = w;
    c0.height = h;
    const g0 = c0.getContext("2d")!;
    g0.drawImage(img, x, y, w, h, 0, 0, w, h);
    const d = g0.getImageData(0, 0, w, h);
    const a = d.data;
    const al = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const R = a[i * 4], G = a[i * 4 + 1], B = a[i * 4 + 2];
      const Lm = (R + G + B) / 3;
      let v = Math.min(1, Math.max(0, (214 - Lm) / 22));
      if (R > 110 && R - B > 45 && G > B + 12 && R > G + 25) v = 0;
      al[i] = v;
    }
    const pass = (src: Float32Array, fn: (a: number, b: number) => number, init: number) => {
      const out = new Float32Array(w * h);
      for (let yy = 0; yy < h; yy++)
        for (let xx = 0; xx < w; xx++) {
          let m = init;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const X = Math.min(w - 1, Math.max(0, xx + dx));
              const Y = Math.min(h - 1, Math.max(0, yy + dy));
              m = fn(m, src[Y * w + X]);
            }
          out[yy * w + xx] = m;
        }
      return out;
    };
    const opened = pass(pass(al, Math.min, 1), Math.max, 0);
    for (let i = 0; i < w * h; i++) a[i * 4 + 3] = Math.round(opened[i] * 255);
    g0.putImageData(d, 0, 0);
    // 2) amplia com suavização para a tela
    const c = document.createElement("canvas");
    c.width = Math.round(w * SCALE);
    c.height = Math.round(h * SCALE);
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(c0, 0, 0, c.width, c.height);
    return c.toDataURL("image/webp", 0.92);
  });
}

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export default function ServicesFX30() {
  const { lang } = useLanguage();
  const wrap = useRef<HTMLElement>(null);
  const [urls, setUrls] = useState<string[] | null>(null);
  const [e, setE] = useState(0);
  const [act, setAct] = useState(-1);
  const [hover, setHover] = useState(-1);

  useEffect(() => {
    let alive = true;
    cutPieces()
      .then((u) => alive && setUrls(u))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = wrap.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const run = r.height - window.innerHeight;
        const p = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 0;
        setE(ease((p - 0.02) / 0.16));
        setAct(p < 0.22 ? -1 : Math.min(PARTS.length - 1, Math.floor(((p - 0.22) / 0.74) * PARTS.length)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const on = hover >= 0 ? hover : act;

  return (
    <section ref={wrap} id="services" className={s.wrap} data-scene="04" data-scene-label={t({ pt: "Serviços", en: "Services" }, lang)}>
      <div className={s.stick}>
        <div className={s.copy}>
          <div className={s.eyebrow}>{t(dict.servicesEyebrow, lang)}</div>
          <h2 className={s.head}>{t({ pt: "Uma operação, cinco peças.", en: "One operation, five parts." }, lang)}</h2>
          <ol className={s.list}>
            {PARTS.map((p, i) => (
              <li
                key={p.n}
                className={`${s.item} ${on === i ? s.itemOn : ""}`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(-1)}
              >
                <span className={s.n}>{p.n}</span>
                <span className={s.txt}>
                  <span className={s.name}>{t(p.name, lang)}</span>
                  <span className={s.piece}>{t(p.piece, lang)}</span>
                  <span className={s.desc}>{t(p.desc, lang)}</span>
                </span>
              </li>
            ))}
          </ol>
          <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener" className="svc-cta-btn">
            {t(dict.servicesCta, lang)}
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M2.5 6H9.5M6.5 3L9.5 6L6.5 9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>

        <div className={s.stage}>
          {/* a palavra da etapa, grande, atrás da câmera */}
          {PARTS.map((p, i) => (
            <span key={p.n} className={`${s.word} ${on === i ? s.wordOn : ""}`} aria-hidden="true">
              {t(p.word, lang)}
            </span>
          ))}

          <div
            className={s.cam}
            role="img"
            aria-label={t({ pt: "Câmera desmontada: cada peça é um serviço", en: "Camera taken apart: each part is a service" }, lang)}
          >
            {urls &&
              PIECES.map((pc, i) => {
                const [x, y, w, h] = pc.r;
                const cy = y + h / 2;
                // montada: as peças se juntam perto do centro (y comprimido)
                const collapse = (cy - CY) * -0.58 * (1 - e);
                // etapa ativa: a peça abre espaço, as outras se afastam dela
                const gap = on < 0 ? 0 : pc.g < on ? -22 : pc.g > on ? 22 : 0;
                const out = on === pc.g ? 26 : 0;
                const style = {
                  left: `${((x - X0) / W) * 100}%`,
                  top: `${((y - Y0) / H) * 100}%`,
                  width: `${(w / W) * 100}%`,
                  height: `${(h / H) * 100}%`,
                  transform: `translate(${((out / w) * 100).toFixed(2)}%, ${(((collapse + gap) / h) * 100).toFixed(2)}%)`,
                };
                const cls = `${s.pc} ${on === pc.g ? s.pcOn : on >= 0 ? s.pcDim : ""}`;
                return (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={i}
                    src={urls[i]}
                    alt=""
                    className={cls}
                    style={style}
                    onMouseEnter={() => setHover(pc.g)}
                    onMouseLeave={() => setHover(-1)}
                  />
                );
              })}
          </div>

          {/* número da etapa */}
          <div className={s.counter} aria-hidden="true">
            <b>{on >= 0 ? PARTS[on].n : "00"}</b> / 05
          </div>
        </div>
      </div>
    </section>
  );
}
