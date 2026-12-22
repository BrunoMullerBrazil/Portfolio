"use client";

import { useEffect, useRef, useState } from "react";
import { WHATSAPP_NUMBER } from "./WhatsAppButton";
import { useLanguage, t } from "@/lib/LanguageContext";
import { dict } from "@/lib/translations";
import s from "./ServicesFX30.module.css";

/*
 * Teste (/teste): Serviços como desenho técnico de uma FX30 desmontada.
 * Cada peça é um serviço do perfil novo (operação de conteúdo e
 * audiovisual). Rolando, a câmera se abre em vista explodida e cada peça
 * acende com o seu serviço. Projeção oblíqua: o eixo da profundidade vai
 * da frente (baixo, esquerda) para trás (cima, direita).
 */

type L = { pt: string; en: string };
type Part = { key: string; n: string; piece: L; name: L; desc: L };

const PARTS: Part[] = [
  {
    key: "lens",
    n: "01",
    piece: { pt: "Lente", en: "Lens" },
    name: { pt: "Estratégia", en: "Strategy" },
    desc: {
      pt: "Define o enquadramento: o que merece ser feito. Leitura do número, plano por fase, pauta com função e meta que dá para defender.",
      en: "Sets the frame: what deserves to be made. Reading the numbers, a phased plan, content with a job and a target you can defend.",
    },
  },
  {
    key: "body",
    n: "02",
    piece: { pt: "Corpo", en: "Body" },
    name: { pt: "Sistema", en: "System" },
    desc: {
      pt: "A estrutura que faz o time andar sem depender de uma pessoa: quadro, padrões, capacidade, briefing com dono e prazo.",
      en: "The structure that keeps the team moving without depending on one person: board, standards, capacity, briefs with an owner and a date.",
    },
  },
  {
    key: "monitor",
    n: "03",
    piece: { pt: "Monitor", en: "Monitor" },
    name: { pt: "Direção", en: "Direction" },
    desc: {
      pt: "O que a peça mostra e por quê. Roteiro, formato autoral, edição e motion para que cada vídeo diga o que precisa.",
      en: "What the piece shows, and why. Script, original formats, editing and motion so every video says what it needs to.",
    },
  },
  {
    key: "cpu",
    n: "04",
    piece: { pt: "Processador", en: "Processor" },
    name: { pt: "IA no processo", en: "AI in the process" },
    desc: {
      pt: "Atravessa as outras peças: pesquisa, primeira montagem e ferramentas internas. O critério continua humano.",
      en: "Runs through every other part: research, first assembly and in-house tools. The judgment stays human.",
    },
  },
  {
    key: "card",
    n: "05",
    piece: { pt: "Cartão de memória", en: "Memory card" },
    name: { pt: "Auditoria", en: "Audit" },
    desc: {
      pt: "O que fica registrado: o que saiu, o que funcionou e o que eu mesmo errei. A operação aprende com o próprio histórico.",
      en: "What gets recorded: what shipped, what worked and what I got wrong. The operation learns from its own history.",
    },
  },
];

// ── geometria ───────────────────────────────────────────────────────────
const KX = -0.6;
const KY = 0.35;
const P = (x: number, y: number, z: number): [number, number] => [x + z * KX, y + z * KY];
const f = (n: number) => n.toFixed(1);

function rr(x: number, y: number, w: number, h: number, r: number, z: number) {
  const [X, Y] = P(x, y, z);
  return `M${f(X + r)},${f(Y)}H${f(X + w - r)}A${r},${r} 0 0 1 ${f(X + w)},${f(Y + r)}V${f(Y + h - r)}A${r},${r} 0 0 1 ${f(X + w - r)},${f(Y + h)}H${f(X + r)}A${r},${r} 0 0 1 ${f(X)},${f(Y + h - r)}V${f(Y + r)}A${r},${r} 0 0 1 ${f(X + r)},${f(Y)}Z`;
}

/** caixa extrudada: frente em z1, fundo em z0 (z1 > z0) */
function Box({ x, y, w, h, r, z0, z1, ink = false }: { x: number; y: number; w: number; h: number; r: number; z0: number; z1: number; ink?: boolean }) {
  const c = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ].flatMap(([a, b]) => [P(a, b, z0), P(a, b, z1)]);
  // fecho convexo simples dos 8 cantos
  const hull = convex(c);
  // arestas visíveis do fundo para a frente: canto sup. esq., sup. dir., inf. dir.
  const edges = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
  ].map(([a, b]) => {
    const [p0, p1] = [P(a, b, z0), P(a, b, z1)];
    return `M${f(p0[0])},${f(p0[1])}L${f(p1[0])},${f(p1[1])}`;
  });
  return (
    <g>
      <path className={s.fill} d={`M${hull.map((p) => `${f(p[0])},${f(p[1])}`).join("L")}Z`} />
      <path className={s.hid} d={rr(x, y, w, h, r, z0)} />
      <path className={s.ln} d={edges.join("")} />
      <path className={ink ? s.face2 : s.face} d={rr(x, y, w, h, r, z1)} />
    </g>
  );
}

/** cilindro no eixo da profundidade */
function Cyl({ cx, cy, r, z0, z1, rings = [] as number[], glass = false }: { cx: number; cy: number; r: number; z0: number; z1: number; rings?: number[]; glass?: boolean }) {
  const [bx, by] = P(cx, cy, z0);
  const [fx, fy] = P(cx, cy, z1);
  const dx = fx - bx, dy = fy - by;
  const L = Math.hypot(dx, dy) || 1;
  const nx = (-dy / L) * r, ny = (dx / L) * r;
  const quad = `M${f(bx + nx)},${f(by + ny)}L${f(fx + nx)},${f(fy + ny)}L${f(fx - nx)},${f(fy - ny)}L${f(bx - nx)},${f(by - ny)}Z`;
  return (
    <g>
      <circle className={s.fill} cx={bx} cy={by} r={r} />
      <path className={s.fill} d={quad} />
      <circle className={s.hid} cx={bx} cy={by} r={r} />
      <path className={s.ln} d={`M${f(bx + nx)},${f(by + ny)}L${f(fx + nx)},${f(fy + ny)}M${f(bx - nx)},${f(by - ny)}L${f(fx - nx)},${f(fy - ny)}`} />
      {rings.map((z) => {
        const [rx, ry] = P(cx, cy, z);
        // só a metade de baixo do anel aparece (a de cima fica atrás)
        return (
          <path
            key={z}
            className={s.thin}
            d={`M${f(rx + nx)},${f(ry + ny)}A${r},${r} 0 0 ${dx < 0 ? 1 : 0} ${f(rx - nx)},${f(ry - ny)}`}
          />
        );
      })}
      <circle className={s.face} cx={fx} cy={fy} r={r} />
      {glass && (
        <>
          <circle className={s.thin} cx={fx} cy={fy} r={r * 0.78} />
          <circle className={s.glass} cx={fx} cy={fy} r={r * 0.62} />
          <path className={s.glint} d={`M${f(fx - r * 0.42)},${f(fy - r * 0.18)}A${r * 0.46},${r * 0.46} 0 0 1 ${f(fx - r * 0.12)},${f(fy - r * 0.44)}`} />
        </>
      )}
    </g>
  );
}

function convex(pts: [number, number][]) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], up: [number, number][] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// deslocamento de cada peça na vista explodida (e = 0..1)
const OFF = {
  lens: (e: number) => P(0, 0, 250 * e),
  monitor: (e: number) => P(0, 0, -250 * e),
  cpu: (e: number) => [0, -300 * e] as [number, number],
  card: (e: number) => [190 * e, 40 * e] as [number, number],
};

// onde fica o número de cada peça (já com a peça no lugar explodido)
const TAG: Record<string, [number, number]> = {
  lens: [250, 690],
  body: [330, 300],
  monitor: [1010, 210],
  cpu: [440, 80],
  card: [1175, 405],
};

export default function ServicesFX30() {
  const { lang } = useLanguage();
  const wrap = useRef<HTMLElement>(null);
  const [e, setE] = useState(0);
  const [act, setAct] = useState(-1);
  const [hover, setHover] = useState(-1);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = wrap.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const run = r.height - window.innerHeight;
        const p = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 0;
        setE(ease(p / 0.28));
        const a = p < 0.3 ? -1 : Math.min(PARTS.length - 1, Math.floor(((p - 0.3) / 0.66) * PARTS.length));
        setAct(a);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const on = hover >= 0 ? hover : act;
  const cls = (k: string) => {
    const i = PARTS.findIndex((p) => p.key === k);
    return `${s.part} ${on === i ? s.on : on >= 0 ? s.dim : ""}`;
  };
  const tr = (d: [number, number]) => `translate(${f(d[0])} ${f(d[1])})`;

  return (
    <section ref={wrap} id="services" className={s.wrap} data-scene="04" data-scene-label={t({ pt: "Serviços", en: "Services" }, lang)}>
      <div className={s.stick}>
        <div className={s.copy}>
          <div className={s.eyebrow}>{t(dict.servicesEyebrow, lang)}</div>
          <h2 className={s.head}>
            {t({ pt: "Uma operação, cinco peças.", en: "One operation, five parts." }, lang)}
          </h2>
          <ol className={s.list}>
            {PARTS.map((p, i) => (
              <li
                key={p.key}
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

        <div className={s.draw}>
          <svg viewBox="0 0 1240 800" className={s.svg} role="img" aria-label={t({ pt: "Câmera Sony FX30 em vista explodida: cada peça é um serviço", en: "Sony FX30 camera in exploded view: each part is a service" }, lang)}>
            {/* grade de desenho técnico */}
            <g className={s.grid}>
              {Array.from({ length: 32 }, (_, i) => (
                <path key={"v" + i} d={`M${i * 40},0V800`} />
              ))}
              {Array.from({ length: 21 }, (_, i) => (
                <path key={"h" + i} d={`M0,${i * 40}H1240`} />
              ))}
            </g>

            {/* eixo da explosão */}
            <path className={s.axis} d={(() => { const a = P(640, 450, 520), b = P(640, 450, -520); return `M${f(a[0])},${f(a[1])}L${f(b[0])},${f(b[1])}`; })()} />

            {/* 03 · monitor (atrás) */}
            <g className={cls("monitor")} transform={tr(OFF.monitor(e))} onMouseEnter={() => setHover(2)} onMouseLeave={() => setHover(-1)}>
              <Box x={455} y={335} w={310} h={210} r={10} z0={-146} z1={-128} />
              <path className={s.thin} d={rr(475, 352, 270, 176, 4, -128)} />
              <path className={s.thin} d={(() => { const a = P(470, 548, -137), b = P(750, 548, -137); return `M${f(a[0])},${f(a[1])}L${f(b[0])},${f(b[1])}`; })()} />
            </g>

            {/* 05 · cartão (sai pela lateral) */}
            <g className={cls("card")} transform={tr(OFF.card(e))} onMouseEnter={() => setHover(4)} onMouseLeave={() => setHover(-1)}>
              <Box x={850} y={400} w={70} h={96} r={5} z0={-70} z1={-62} ink />
              <path className={s.thin} d={(() => { const a = P(862, 410, -62); return `M${f(a[0])},${f(a[1])}h12v18h-12zM${f(a[0] + 18)},${f(a[1])}h12v18h-12zM${f(a[0] + 36)},${f(a[1])}h12v18h-12z`; })()} />
            </g>

            {/* 02 · corpo */}
            <g className={cls("body")} onMouseEnter={() => setHover(1)} onMouseLeave={() => setHover(-1)}>
              <Box x={380} y={300} w={480} h={300} r={18} z0={-118} z1={0} />
              {/* empunhadura */}
              <Box x={322} y={312} w={92} h={278} r={30} z0={-40} z1={34} />
              {/* furos de rosca no topo e botão REC */}
              {[440, 520, 600, 680, 760].map((x) => {
                const [a, b] = P(x, 300, -58);
                return <ellipse key={x} className={s.thin} cx={a} cy={b} rx={7} ry={3.2} />;
              })}
              {(() => { const [a, b] = P(820, 300, -30); return <ellipse className={s.rec} cx={a} cy={b} rx={8} ry={3.6} />; })()}
              {/* entradas de ar na lateral */}
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const a = P(860, 360 + i * 22, -90), b = P(860, 360 + i * 22, -30);
                return <path key={i} className={s.thin} d={`M${f(a[0])},${f(a[1])}L${f(b[0])},${f(b[1])}`} />;
              })}
              {/* baioneta */}
              {(() => { const [a, b] = P(640, 452, 0); return (<><circle className={s.face} cx={a} cy={b} r={104} /><circle className={s.thin} cx={a} cy={b} r={88} /><circle className={s.sensor} cx={a} cy={b} r={44} /></>); })()}
              {/* marca */}
              {(() => { const [a, b] = P(770, 336, 0); return <text className={s.mark} x={a} y={b}>FX30</text>; })()}
            </g>

            {/* 04 · processador (sai por cima) */}
            <g className={cls("cpu")} transform={tr(OFF.cpu(e))} style={{ opacity: Math.min(1, e * 3) }} onMouseEnter={() => setHover(3)} onMouseLeave={() => setHover(-1)}>
              <Box x={500} y={360} w={240} h={150} r={6} z0={-66} z1={-58} ink />
              <path className={s.chip} d={rr(585, 398, 72, 72, 4, -58)} />
              {Array.from({ length: 9 }, (_, i) => {
                const a = P(512 + i * 26, 500, -58);
                return <path key={i} className={s.thin} d={`M${f(a[0])},${f(a[1])}v-12`} />;
              })}
            </g>

            {/* 01 · lente (vem para a frente) */}
            <g className={cls("lens")} transform={tr(OFF.lens(e))} onMouseEnter={() => setHover(0)} onMouseLeave={() => setHover(-1)}>
              <Cyl cx={640} cy={452} r={100} z0={0} z1={22} />
              <Cyl cx={640} cy={452} r={114} z0={22} z1={190} rings={[60, 74, 88, 120, 134]} glass />
            </g>

            {/* números e linhas de chamada */}
            {PARTS.map((p, i) => {
              const [x, y] = TAG[p.key];
              return (
                <g key={p.key} className={`${s.tag} ${on === i ? s.tagOn : ""}`} style={{ opacity: e }}>
                  <circle cx={x} cy={y} r={17} />
                  <text x={x} y={y + 5}>{p.n}</text>
                </g>
              );
            })}

            {/* carimbo da prancha */}
            <g className={s.stamp}>
              <path d="M920,730H1220V790H920Z" />
              <path d="M920,758H1220M1130,730V790" />
              <text x={932} y={750}>SONY FX30 · {t({ pt: "VISTA EXPLODIDA", en: "EXPLODED VIEW" }, lang)}</text>
              <text x={932} y={779}>{t({ pt: "OPERAÇÃO DE CONTEÚDO", en: "CONTENT OPERATION" }, lang)}</text>
              <text x={1142} y={779}>AUÊ · 1:1</text>
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}
