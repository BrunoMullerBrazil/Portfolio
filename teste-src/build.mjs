// Monta a página em ../public/teste (index.html, js/). As mídias (m, f, v, t) já moram lá.
import { build } from "esbuild";
import { readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
const S = "../public/teste/";
rmSync(S + "js", { recursive: true, force: true });
const r = await build({
  entryPoints: ["src/site.js"], outdir: S + "js", bundle: true, format: "esm", splitting: true, minify: true,
  target: ["es2022", "safari16"], chunkNames: "[name]-[hash]", entryNames: "[name]-[hash]", legalComments: "none", metafile: true, logLevel: "warning",
});
const saidas = Object.entries(r.metafile.outputs);
const entrada = saidas.find(([, o]) => o.entryPoint === "src/site.js")[0].split("/").pop();
const cena = saidas.find(([, o]) => o.entryPoint === "src/cena.js")?.[0].split("/").pop();
const css = (await build({ entryPoints: ["src/estilo.css"], bundle: true, minify: true, write: false, external: ["f/*"], target: ["safari16"], logLevel: "warning" })).outputFiles[0].text.trim();
let h = readFileSync("index.html", "utf8");
h = h.replace("<!--CSS-->", () => `<link rel="modulepreload" href="js/${entrada}">\n${cena ? `<link rel="modulepreload" href="js/${cena}">\n` : ""}<style>${css}</style>`).replace("js/site.js", "js/" + entrada);
writeFileSync(S + "index.html", h);
for (const [n, o] of saidas) console.log((o.bytes / 1024).toFixed(0).padStart(5) + " KB", n.split("/").pop());
console.log((h.length / 1024).toFixed(0).padStart(5) + " KB", "index.html");
