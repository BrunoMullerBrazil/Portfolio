// Junta o arquivo de trabalhos do site (54 da pasta + os do Vimeo, sem as repetidas)
// num JSON enxuto para a página. Rode depois de `node scripts/trabalhos.mjs` na raiz:
//   node obras.mjs ../lib/trabalhos.json
import { readFileSync, writeFileSync } from "node:fs";
const locais = JSON.parse(readFileSync(process.argv[2] || "../lib/trabalhos.json", "utf8"));
const vimeo = JSON.parse(readFileSync("../lib/projects.json", "utf8"));
const V = Array.isArray(vimeo) ? vimeo : vimeo.projects;
// estas duas já existem como arquivo local (mesma capa, mesma duração)
const REPETIDAS = new Set(["1222803437", "1222794098"]);
const limpa = (t) => (t || "").replace(/\s+—\s+/g, ": ").replace(/—/g, ",");
const par = (o) => [limpa(o?.pt), limpa(o?.en || o?.pt)];
const itens = [
  ...V.filter((p) => !REPETIDAS.has(p.vimeoId)).map((p) => ({ v: p.vimeoId, k: "v" + p.vimeoId, n: par(p.name), c: limpa(p.client), a: p.year || "", f: p.filter, h: p.orientation === "horizontal" ? 1 : 0, d: par(p.desc), p: `t/${p.vimeoId}.webp`, r: p.orientation === "horizontal" ? 1.7778 : 0.5625 })),
  ...locais.map((p) => {
    const img = p.kind === "image" || /\.(webp|jpe?g|png)$/i.test(p.src);
    const r = typeof p.ratio === "number" ? p.ratio : typeof p.ratio === "string" && p.ratio.includes("/") ? p.ratio.split("/").reduce((a, b) => a / b) : p.src.includes("16x9") ? 1.7778 : p.src.includes("4x5") ? 0.8 : p.orientation === "horizontal" ? 1.7778 : img ? 0.8 : 0.5625;
    return { k: p.src.split("/").pop().replace(/\.\w+$/, ""), n: par(p.name), c: limpa(p.client), a: p.year || "", f: p.filter, h: p.orientation === "horizontal" ? 1 : 0, d: par(p.desc), p: p.poster, r: +r.toFixed(4), s: p.src, ...(img ? { i: 1 } : {}), ...(p.loop ? { l: p.loop } : {}) };
  }),
];
// ordem: primeiro uma de cada mundo, para a primeira tela não ser de um cliente só
const FRENTE = ["v1218901316", "cienp-institucional_16x9", "especial-de-natal-gloss_9x16", "campanha-eco_9x16", "vendramini-bom-dia-desktop_16x9", "ah-para-ne-copacabana_9x16", "v1218434521", "minha-trajetoria_9x16", "alfaparf-still-01", "desk-curvas-de-velocidade_9x16", "previa-the-news_9x16", "v1218890209", "cartoes-gloss_16x9", "barretos-intro_4x5", "asmr-embalagem_9x16", "eu-amo-salao-caixa", "muller-ia-com-direcao_9x16", "matchcut-gloss_9x16", "post-gloss-week-the-gloss-news", "vini-mkt-de-dados_9x16"];
const pos = (k) => { const i = FRENTE.indexOf(k); return i < 0 ? 999 : i; };
itens.sort((a, b) => pos(a.k) - pos(b.k));
for (const k of FRENTE) if (!itens.some((x) => x.k === k)) console.warn("não achei", k);
writeFileSync("src/obras.json", JSON.stringify(itens));
console.log(itens.length, "trabalhos", (JSON.stringify(itens).length / 1024).toFixed(0) + " KB");
