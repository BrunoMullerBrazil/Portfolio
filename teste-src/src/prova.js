// bancada: uma imagem por vez, com o estado vindo da URL. Não vai para o site.
import * as T from "three";
import { criarCena } from "./cena.js";
import { pintar } from "./set.js";
const q = new URLSearchParams(location.search);
const J = (k, d) => (q.get(k) ? JSON.parse(q.get(k)) : d);
const junta = (a, b) => { for (const k in b) a[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) ? junta(a[k] || {}, b[k]) : b[k]; return a; };
(async () => {
  try {
    const h1 = document.createElement("h1");
    h1.innerHTML = q.get("t") || "Eu tiro<br>marca boa do<br>automático.";
    h1.style.cssText = "position:absolute;margin:0;color:transparent;" + (q.get("css") || "left:5vw;top:7vh;font:900 8.6vw/.9 archivo;font-stretch:125%;letter-spacing:-.03em");
    document.body.append(h1);
    await document.fonts.load("700 40px Gravura", "MÜLLER");
    await document.fonts.load(getComputedStyle(h1).font, h1.textContent);
    const t0 = performance.now();
    const c = await criarCena(document.getElementById("c"), { base: "/teste/m/", qualidade: +(q.get("q") ?? 2) });
    window.C = c; window.T3 = T;
    c.medida(innerWidth, innerHeight, +(q.get("d") || 1));
    c.set.montar(J("b", []), { canto: J("canto", [-30, -19]) });
    junta(c.estado, J("s", {}));
    const e0 = { ...c.estado.olho };
    c.projetor(e0);
    if (q.get("t") !== "-") { c.fixar(pintar(h1, 2), e0); c.estado.parede.tinta = 1; }
    if (q.get("filme")) { const im = new Image(); im.src = q.get("filme"); await im.decode(); const t = new T.Texture(im); t.colorSpace = T.NoColorSpace; t.needsUpdate = true; c.gobo.u.tFilme.value = t; }
    c.tela.desenhar("aprovar", { generico: ["Soluções completas", "para o seu negócio"], arquivo: "institucional_v7_FINAL.mp4", nota: "Aguardando aprovação", aprovar: "Aprovar", aprovado: "Aprovado" });
    c.render(1); c.render(1);
    document.title = "pronto";
    window.info = { ms: Math.round(performance.now() - t0), tri: c.info.render.triangles, calls: c.info.render.calls };
    window.muda = (m) => { junta(c.estado, m); c.render(1); return true; };
  } catch (e) { document.title = "erro"; window.erro = String(e && e.stack || e); }
})();
