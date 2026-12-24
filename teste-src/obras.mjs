// Junta o arquivo de trabalhos do site (54 da pasta + os do Vimeo, sem as repetidas)
// num JSON enxuto para a página. Rode depois de `node scripts/trabalhos.mjs` na raiz:
//   node obras.mjs ../lib/trabalhos.json
// Cada obra: k chave, n nome, c marca, a ano, f tipo (m: também é motion), t o que ele fez,
// g de que conjunto faz parte, d descrição, p capa, r proporção, s arquivo, l laço da capa, i é imagem, v é do Vimeo.
import { readFileSync, writeFileSync } from "node:fs";
const locais = JSON.parse(readFileSync(process.argv[2] || "../lib/trabalhos.json", "utf8"));
const vimeo = JSON.parse(readFileSync("../lib/projects.json", "utf8"));
const fichas = JSON.parse(readFileSync("../public/trabalhos/trabalhos.json", "utf8"));
const V = Array.isArray(vimeo) ? vimeo : vimeo.projects;
// estas duas já existem como arquivo local (mesma capa, mesma duração)
const REPETIDAS = new Set(["1222803437", "1222794098"]);
const limpa = (t) => (t || "").replace(/\s+—\s+/g, ": ").replace(/—/g, ",");
const par = (o) => [limpa(o?.pt), limpa(o?.en || o?.pt)];
// "Posts com IA · Ideias editoriais": o conjunto e o que ele é, numa linha só
const junto = (g) => (g ? [0, 1].map((i) => { const [a, b] = [par(g.name)[i], par(g.sub)[i]]; return b ? `${a}. ${b.replace(/\s+·\s+/g, ", ")}` : a; }) : null);
const base = (p, k, r) => {
  const t = par(p.tags);
  return { k, n: par(p.name), c: limpa(p.client), a: p.year || "", f: p.filter, ...(/motion|anima/i.test(t[0]) || p.filter === "motion" ? { m: 1 } : {}), ...(t[0] ? { t } : {}), d: par(p.desc), r };
};
const itens = [
  ...V.filter((p) => !REPETIDAS.has(p.vimeoId)).map((p) => ({ v: p.vimeoId, ...base(p, "v" + p.vimeoId, p.orientation === "horizontal" ? 1.7778 : 0.5625), p: `t/${p.vimeoId}.webp` })),
  ...locais.map((p) => {
    const img = p.kind === "image" || /\.(webp|jpe?g|png)$/i.test(p.src);
    const r = typeof p.ratio === "number" ? p.ratio : typeof p.ratio === "string" && p.ratio.includes("/") ? p.ratio.split("/").reduce((a, b) => a / b) : p.src.includes("16x9") ? 1.7778 : p.src.includes("4x5") ? 0.8 : p.orientation === "horizontal" ? 1.7778 : img ? 0.8 : 0.5625;
    const g = junto(fichas[p.src.replace(/^\/trabalhos\//, "")]?.group);
    return { ...base(p, p.src.split("/").pop().replace(/\.\w+$/, ""), +r.toFixed(4)), ...(g ? { g } : {}), p: p.poster, s: p.src, ...(img ? { i: 1 } : {}), ...(p.loop ? { l: p.loop } : {}) };
  }),
];

// ── o que a fonte não diz, ou diz de um jeito que aqui enganaria ──
const NAO_SAIU = {
  c: ["Eu Amo Salão · não executado", "Eu Amo Salão · concept"], g: null,
  d: ["Peça do plano Bora transformar, que não chegou a ser executado.", "Part of the Bora transformar plan, which was never executed."],
};
const ACERTOS = {
  v1218901316: { t: ["Direção, captação, montagem e cor", "Direction, camera, editing and colour"], d: ["5.000 ligações e 400 retenções a mais no dia. O número é do evento. O filme é meu.", "5,000 calls and 400 more customers retained that day. The event's numbers. My film."] },
  "cienp-institucional_16x9": { p: "t/cienp.webp", n: ["CIEnP: Institucional", "CIEnP: Corporate film"], t: ["Roteiro, montagem, identidade visual e narração", "Script, editing, on-screen graphics and voice-over"] },
  "especial-de-natal-gloss_9x16": { m: 1 },
  // é ele se apresentando ao time do The News, não um trabalho contratado por eles
  "previa-the-news_9x16": { c: ["Autoral", "Self-initiated"], d: ["Vídeo de apresentação ao time do The News.", "An intro video made for The News team."] },
  // a marca está escrita no telão do próprio vídeo
  "barretos-intro_4x5": { c: "Gloss Express" },
  "minha-trajetoria_9x16": { c: ["Autoral", "Self-initiated"] },
  "depoimento-aline_9x16": { g: null },
  "eu-amo-salao-caixa": NAO_SAIU, "eu-amo-salao-backdrop": NAO_SAIU, "eu-amo-salao-caneca": NAO_SAIU, "eu-amo-salao-crachas": NAO_SAIU,
};
// inglês traduzido ao pé da letra
const EN = [["B2B Award: call", "B2B Award: announcement"], ["Gloss Week: campaign call", "Gloss Week: campaign teaser"], ["The right developer", "The right hair developer"], ["The ideal OX", "The right hair developer"], ["Gray hair at 30", "Grey hair at 30"], ["White hair at 30", "Grey hair at 30"]];
for (const o of itens) {
  if (o.k.startsWith("alfaparf")) { o.t = ["Fotografia de produto", "Product photography"]; delete o.g; }
  for (const [k, v] of Object.entries(ACERTOS[o.k] || {})) if (v === null) delete o[k]; else o[k] = v;
  for (const [de, para] of EN) if (o.n[1] === de) o.n[1] = para;
  if (!o.d[0]) delete o.d;
}
for (const k in ACERTOS) if (!itens.some((x) => x.k === k)) console.warn("acerto sem obra:", k);

// ordem: primeiro uma de cada mundo, para a primeira tela não ser de um cliente só
const FRENTE = ["v1218901316", "cienp-institucional_16x9", "especial-de-natal-gloss_9x16", "campanha-eco_9x16", "vendramini-bom-dia-desktop_16x9", "ah-para-ne-copacabana_9x16", "v1218434521", "minha-trajetoria_9x16", "alfaparf-still-01", "desk-motion-com-ia_9x16", "v1218890209", "cartoes-gloss_16x9", "desk-curvas-de-velocidade_9x16", "barretos-intro_4x5", "asmr-embalagem_9x16", "muller-ia-com-direcao_9x16", "matchcut-gloss_9x16", "post-gloss-week-the-gloss-news", "previa-the-news_9x16", "vini-mkt-de-dados_9x16"];
const pos = (k) => { const i = FRENTE.indexOf(k); return i < 0 ? 999 : i; };
itens.sort((a, b) => pos(a.k) - pos(b.k));
for (const k of FRENTE) if (!itens.some((x) => x.k === k)) console.warn("não achei", k);
writeFileSync("src/obras.json", JSON.stringify(itens));
console.log(itens.length, "trabalhos", (JSON.stringify(itens).length / 1024).toFixed(0) + " KB", "motion:", itens.filter((o) => o.m || o.f === "motion").length);
