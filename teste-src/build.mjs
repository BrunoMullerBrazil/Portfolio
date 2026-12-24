// Monta a página em ../public/teste (index.html, js/). As mídias (m, f, v, t) já moram lá.
// Os nomes são fixos: cada montagem grava por cima da anterior e nada precisa ser apagado.
// A Vercel serve estes arquivos com revalidação, então nome fixo não prende versão velha.
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const S = "../public/teste/";
const r = await build({
  entryPoints: ["src/site.js"], outdir: S + "js", bundle: true, format: "esm", splitting: true, minify: true,
  target: ["es2022", "safari16"], chunkNames: "[name]", entryNames: "[name]", legalComments: "none", metafile: true, logLevel: "warning",
});
const css = (await build({ entryPoints: ["src/estilo.css"], bundle: true, minify: true, write: false, external: ["f/*", "s/*", "v/*"], target: ["safari16"], logLevel: "warning" })).outputFiles[0].text.trim();
const h = readFileSync("index.html", "utf8")
  .replace("<!--CSS-->", () => `<link rel="modulepreload" href="js/site.js">\n<link rel="modulepreload" href="js/chunk.js">\n<style>${css}</style>`);
writeFileSync(S + "index.html", h);
for (const [n, o] of Object.entries(r.metafile.outputs)) console.log((o.bytes / 1024).toFixed(0).padStart(5) + " KB", n.split("/").pop());
console.log((h.length / 1024).toFixed(0).padStart(5) + " KB", "index.html");
