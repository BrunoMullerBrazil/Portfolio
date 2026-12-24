// Lê public/trabalhos/ e gera lib/trabalhos.json para o arquivo de trabalhos.
// Roda sozinho antes do `npm run dev` e do `npm run build` (predev/prebuild).
//
// Colocou um vídeo na pasta → ele aparece em "Ver todos os trabalhos".
// Título, cliente, ano, categoria e descrição vêm de public/trabalhos/trabalhos.json
// (opcional, chave = nome do arquivo). Sem ele, o título sai do nome do arquivo
// e o formato (vertical/horizontal) é lido do próprio vídeo.
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, parse } from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

// capa escolhida: "posterAt" (segundos) no trabalhos.json → um quadro do vídeo
// vira <nome>-capa.webp na hora do build (ffmpeg-static). Sem ffmpeg, fica a .webp de sempre.
let FFMPEG = null;
try { FFMPEG = createRequire(import.meta.url)("ffmpeg-static"); } catch {}
function capa(file, at, out, bw) {
  if (!FFMPEG) return false;
  // "posterClip": [início, fim] → capa animada (webp em loop) com esse trecho
  const clip = Array.isArray(at) && at.length === 2 ? at : null;
  try {
    execFileSync(FFMPEG, clip
      ? ["-v", "error", "-y", "-ss", String(clip[0]), "-t", String(clip[1] - clip[0]), "-i", file,
         "-vf", "fps=15,scale=540:-2:flags=lanczos,tpad=stop_mode=clone:stop_duration=1.5" + (bw ? ",hue=s=0" : ""),
         "-c:v", "libwebp", "-loop", "0", "-quality", "70", "-compression_level", "4", out]
      : ["-v", "error", "-y", "-ss", String(at), "-i", file, "-frames:v", "1",
      "-vf", "scale=540:-2:flags=lanczos" + (bw ? ",hue=s=0" : ""), "-c:v", "libwebp", "-quality", "82", out], { stdio: "ignore" });
    return existsSync(out);
  } catch { return false; }
}

const DIR = "public/trabalhos";
const OUT = "lib/trabalhos.json";
const VIDEO = /\.(mp4|webm|mov|m4v)$/i;
const IMAGE = [".jpg", ".jpeg", ".png", ".webp"];
const FILTERS = ["institucional", "autoral", "campanha", "motion", "produto", "design", "depoimento"];

// largura × altura da faixa de vídeo, lidas do cabeçalho MP4 (caixa tkhd)
function size(file) {
  try {
    const b = readFileSync(file);
    let best = null;
    for (let i = b.indexOf("tkhd"); i !== -1; i = b.indexOf("tkhd", i + 4)) {
      const end = i - 4 + b.readUInt32BE(i - 4); // a caixa termina aqui; w/h são os últimos 8 bytes (16.16)
      if (end > b.length || end < i + 8) continue;
      const w = b.readUInt32BE(end - 8) / 65536, h = b.readUInt32BE(end - 4) / 65536;
      if (w > 0 && h > 0) best = { w, h };
    }
    return best;
  } catch {
    return null;
  }
}

const title = (base) =>
  base
    .replace(/[_-](9x16|16x9|1x1|4x5|vertical|horizontal)$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());

const meta = existsSync(join(DIR, "trabalhos.json")) ? JSON.parse(readFileSync(join(DIR, "trabalhos.json"), "utf8")) : {};
const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => VIDEO.test(f) && !/-loop\.mp4$/i.test(f)) : [];
// ordem: a do trabalhos.json primeiro, o resto em ordem alfabética
const order = Object.keys(meta);
files.sort((a, b) => {
  const ia = order.indexOf(a), ib = order.indexOf(b);
  return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib) || a.localeCompare(b);
});

const works = files.map((f, n) => {
  const m = meta[f] || {};
  const base = parse(f).name;
  const hint = /(9x16|4x5|vertical)/i.test(base) ? "vertical" : /(16x9|horizontal)/i.test(base) ? "horizontal" : null;
  const s = size(join(DIR, f));
  const orientation = m.orientation || hint || (s ? (s.h > s.w ? "vertical" : "horizontal") : "horizontal");
  const cover = (typeof m.posterAt === "number" || Array.isArray(m.posterClip)) && capa(join(DIR, f), m.posterClip || m.posterAt, join(DIR, base + "-capa.webp"), m.posterBW === true) ? base + "-capa.webp" : null;
  const own = IMAGE.map((e) => base + e).find((p) => existsSync(join(DIR, p)));
  // sem capa escolhida nem imagem ao lado: um quadro do início vira capa provisória
  const auto = !cover && !own && capa(join(DIR, f), 0.8, join(DIR, base + "-capa.webp"), false) ? base + "-capa.webp" : null;
  const poster = cover || own || auto;
  // "posterLoop": [início, fim] → trecho curto (mp4 mudo, 360px) que roda em loop no lugar da capa
  const loopFile = base + "-loop.mp4";
  const loop = Array.isArray(m.posterLoop) && m.posterLoop.length === 2 && FFMPEG && (() => {
    try {
      execFileSync(FFMPEG, ["-v", "error", "-y", "-ss", String(m.posterLoop[0]), "-t", String(m.posterLoop[1] - m.posterLoop[0]), "-i", join(DIR, f),
        "-an", "-vf", "fps=24,scale=360:-2" + (m.posterBW === true ? ",hue=s=0" : ""), "-c:v", "libx264", "-preset", "veryfast", "-crf", "30",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(DIR, loopFile)], { stdio: "ignore" });
      return existsSync(join(DIR, loopFile));
    } catch { return false; }
  })();
  const tr = (v) => (typeof v === "string" ? { pt: v, en: v } : v ? { pt: v.pt || "", en: v.en || v.pt || "" } : { pt: "", en: "" });
  const name = tr(m.name || title(base));
  return {
    id: 100000 + n,
    name,
    client: m.client || "",
    year: String(m.year || ""),
    desc: tr(m.desc),
    tags: tr(m.tags),
    filter: FILTERS.includes(m.filter) ? m.filter : "motion",
    vimeoId: "",
    src: `/trabalhos/${f}`,
    ...(poster ? { poster: `/trabalhos/${poster}` } : {}),
    ...(m.posterPos ? { posterPos: m.posterPos } : {}),
    ...(loop ? { loop: `/trabalhos/${loopFile}` } : {}),
    orientation,
    featured: false,
    ...(m.group && m.group.id ? { group: { id: m.group.id, name: tr(m.group.name), sub: tr(m.group.sub) } } : {}),
  };
});

// artes (imagens) em public/trabalhos/artes: viram itens que abrem num visualizador.
// No trabalhos.json a chave é "artes/<arquivo>"; "ratio" (largura/altura) vem de lá.
const ADIR = join(DIR, "artes");
const arts = existsSync(ADIR)
  ? readdirSync(ADIR).filter((f) => /\.(jpe?g|png|webp)$/i.test(f) && !/-thumb\.webp$/i.test(f)).map((f) => "artes/" + f)
  : [];
arts.forEach((key) => {
  const m = meta[key] || {};
  const base = parse(key).name;
  const tr = (v) => (typeof v === "string" ? { pt: v, en: v } : v ? { pt: v.pt || "", en: v.en || v.pt || "" } : { pt: "", en: "" });
  // miniatura leve para a grade (a imagem cheia só abre no visualizador)
  const thumb = "artes/" + base + "-thumb.webp";
  let hasThumb = false;
  if (FFMPEG) {
    try {
      execFileSync(FFMPEG, ["-v", "error", "-y", "-i", join(DIR, key), "-vf", "scale=540:-2:flags=lanczos", "-c:v", "libwebp", "-quality", "80", join(DIR, thumb)], { stdio: "ignore" });
      hasThumb = existsSync(join(DIR, thumb));
    } catch {}
  }
  const ratio = typeof m.ratio === "number" ? m.ratio : 4 / 5;
  works.push({
    id: 100000 + works.length,
    name: tr(m.name || title(base)),
    client: m.client || "",
    year: String(m.year || ""),
    desc: tr(m.desc),
    tags: tr(m.tags),
    filter: FILTERS.includes(m.filter) ? m.filter : "motion",
    vimeoId: "",
    kind: "image",
    src: `/trabalhos/${key}`,
    poster: `/trabalhos/${hasThumb ? thumb : key}`,
    ratio,
    orientation: m.orientation || (ratio < 1 ? "vertical" : "horizontal"),
    featured: false,
    ...(m.group && m.group.id ? { group: { id: m.group.id, name: tr(m.group.name), sub: tr(m.group.sub) } } : {}),
  });
});
// "posterPos": "50% 10%" escolhe o que sobra quando a casa da grade corta a capa
// "variantOf": "<chave>" junta a peça à outra como formato alternativo
// (Feed / Reels): uma casa só na galeria, com botão de formato no visualizador
{
  const byKey = new Map(works.map((w) => [w.src.replace("/trabalhos/", ""), w]));
  const label = (r) => (r < 0.7 ? "Reels" : r <= 1.2 ? "Feed" : "16:9");
  const ratioOfW = (w) => w.ratio || (w.orientation === "vertical" ? 9 / 16 : 16 / 9);
  for (let i = works.length - 1; i >= 0; i--) {
    const k = works[i].src.replace("/trabalhos/", "");
    const main = meta[k] && meta[k].variantOf && byKey.get(meta[k].variantOf);
    if (!main) continue;
    const v = works[i];
    if (!main.formats) main.formats = [{ label: label(ratioOfW(main)), src: main.src, poster: main.poster, ratio: ratioOfW(main) }];
    main.formats.push({ label: label(ratioOfW(v)), src: v.src, poster: v.poster, ratio: ratioOfW(v) });
    works.splice(i, 1);
  }
}
// "hidden": true no trabalhos.json tira a peça da galeria sem apagar o arquivo
for (let i = works.length - 1; i >= 0; i--) {
  const k = works[i].src.replace("/trabalhos/", "");
  if (meta[k] && meta[k].hidden) works.splice(i, 1);
}
// ordem final: a do trabalhos.json (vídeos e artes juntos)
works.sort((a, b) => {
  const ka = a.src.replace("/trabalhos/", ""), kb = b.src.replace("/trabalhos/", "");
  const ia = order.indexOf(ka), ib = order.indexOf(kb);
  return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib);
});
works.forEach((w, i) => (w.id = 100000 + i));

writeFileSync(OUT, JSON.stringify(works, null, 2) + "\n");
console.log(`trabalhos: ${works.length} vídeo(s) de ${DIR} → ${OUT}`);
