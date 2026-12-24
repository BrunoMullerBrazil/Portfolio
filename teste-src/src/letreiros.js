// Tudo o que está escrito na câmera: tinta branca, laser e gravação sem tinta.
import * as T from "three";
import { comum, vestir } from "./materiais.js";

const G = Math.PI / 180;

/** faixa curva em volta do eixo da lente, com UV 0..1 lida de fora, da esquerda para a direita */
export function faixa(r0, r1, z0, z1, a0, a1, seg = 64) {
  const p = [], n = [], uv = [], ix = [];
  const inc = Math.atan2(r0 - r1, z0 - z1); // cone: a normal inclina junto
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, a = (a0 + (a1 - a0) * t) * G, c = Math.cos(a), s = Math.sin(a);
    p.push(r0 * c, r0 * s, z0, r1 * c, r1 * s, z1);
    const nr = Math.cos(inc), nz = -Math.sin(inc);
    n.push(nr * c, nr * s, nz, nr * c, nr * s, nz);
    uv.push(t, 0, t, 1);
    if (i < seg) { const k = i * 2; ix.push(k, k + 2, k + 3, k, k + 3, k + 1); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeBoundingSphere();
  return g;
}

function tela(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.round(w); c.height = Math.round(h);
  return [c, c.getContext("2d", { willReadFrequently: false })];
}

function texto(g, t, x, y, corpo, { peso = 600, esp = 0, alinha = "center", fonte = "Gravura" } = {}) {
  g.font = `${peso} ${corpo}px ${fonte}, Arial, sans-serif`;
  g.textAlign = alinha;
  g.textBaseline = "middle";
  if (esp && !("letterSpacing" in g)) { // Safari até o 18.3: espaça letra por letra
    const l = [...t], w = l.map((c) => g.measureText(c).width), tudo = w.reduce((a, b) => a + b, 0) + esp * (l.length - 1);
    let u = alinha === "center" ? x - tudo / 2 : alinha === "right" ? x - tudo : x;
    g.textAlign = "left";
    l.forEach((c, i) => { g.fillText(c, u, y); u += w[i] + esp; });
    return;
  }
  g.letterSpacing = esp + "px";
  g.fillText(t, x + (alinha === "center" ? esp / 2 : 0), y);
}

/** desfoque na conta: o Safari ignora o filtro do canvas, e sem ele a gravação perde o relevo */
function borrar(a, w, h, s) {
  const r = Math.ceil(s * 3), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), t = k.reduce((x, y) => x + y);
  const passa = (a, n, m, dn, dm) => {
    const o = new Float32Array(w * h);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      let v = 0;
      for (let q = -r; q <= r; q++) v += a[Math.min(n - 1, Math.max(0, i + q)) * dn + j * dm] * k[q + r];
      o[i * dn + j * dm] = v / t;
    }
    return o;
  };
  return passa(passa(a, w, h, 1, w), h, w, w, 1);
}

/** texto → relevo: devolve normal (RG) e a profundidade (B) de uma gravação rasa */
export function gravacao(w, h, desenha, raio = 3, forca = 2.6) {
  const [c, g] = tela(w, h);
  g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff";
  desenha(g, w, h);
  const cru = g.getImageData(0, 0, w, h).data, px = borrar(Float32Array.from({ length: w * h }, (_, i) => cru[i * 4] / 255), w, h, raio);
  const o = new Uint8Array(w * h * 4);
  const H = (x, y) => px[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // fundo é o alto; a letra afunda
      const gx = (H(x + 1, y) - H(x - 1, y)) * forca, gy = (H(x, y + 1) - H(x, y - 1)) * forca;
      const k = 1 / Math.sqrt(gx * gx + gy * gy + 1), i = (y * w + x) * 4;
      o[i] = 127.5 + 127.5 * gx * k; o[i + 1] = 127.5 + 127.5 * gy * k; o[i + 2] = H(x, y) * 255; o[i + 3] = 255;
    }
  const t = new T.DataTexture(o, w, h, T.RGBAFormat);
  t.flipY = false;
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const SETE = ["LUZ", "DURAÇÃO", "TRANSIÇÃO", "CURVA", "CÂMERA", "OBJETO", "SOM"];

export async function pintarLetreiros(obj, { aniso, qual }) {
  const { malhas, grupos } = obj;
  const K = qual > 1 ? 1 : 0.6;
  const tinta = (c, cor = "#d9d6cd", rug = 0.62) => {
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.NoColorSpace;
    t.anisotropy = aniso;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    const m = new T.MeshStandardMaterial({ color: cor, roughness: rug, metalness: 0, transparent: true, alphaMap: t, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    return m;
  };
  /** letreiro que já existe no modelo: w × h em cm, desenhado a `d` pontos por cm */
  const letra = (nome, w, h, d, desenha, cor, rug) => {
    const m = malhas[nome];
    if (!m) return;
    const [c, g] = tela(Math.min(4096, w * d * K), h * d * K);
    g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = g.strokeStyle = "#fff";
    g.scale(c.width / w, c.height / h);
    desenha(g, w, h);
    m.material = tinta(c, cor, rug);
    m.receiveShadow = true;
    m.renderOrder = 2;
  };
  const T1 = (t, corpo, op) => (g, w, h) => texto(g, t, w / 2, h / 2, corpo, op);

  // aro da frente, a volta inteira
  letra("d_nome", 22.9, 0.327, 110, (g, w, h) => {
    const y = h / 2 + 0.01;
    texto(g, "DIREÇÃO  1:1.4 / 85", w * 0.5, y, 0.21, { esp: 0.03 });
    texto(g, "Ø 77", w * 0.72, y, 0.19, { esp: 0.02 });
    texto(g, "FLORIANÓPOLIS  BRASIL", w * 0.24, y, 0.19, { esp: 0.03 });
    texto(g, "Nº 13", w * 0.94, y, 0.19, { esp: 0.02 });
  });
  letra("d_85", 3.05, 0.68, 130, (g, w, h) => { texto(g, "85", w * 0.32, h / 2, 0.52, { peso: 700 }); texto(g, "1.4", w * 0.70, h / 2 + 0.05, 0.34, { peso: 600 }); }, "#e8521a");
  letra("d_indice", 0.95, 0.26, 200, (g, w, h) => { g.fillRect(w / 2 - 0.018, 0, 0.036, h); });
  letra("d_parasol", 0.63, 0.32, 200, (g, w, h) => { g.fillRect(w / 2 - 0.018, 0.02, 0.036, h * 0.8); });
  letra("d_ponto", 0.27, 0.17, 200, (g, w, h) => { g.beginPath(); g.arc(w / 2, h / 2, 0.07, 0, 7); g.fill(); }, "#e8521a");
  letra("d_distancia", 8.96, 0.2, 130, (g, w, h) => {
    const v = ["0.8", "1", "1.2", "1.5", "2", "3", "5", "10", "∞"];
    v.forEach((t, i) => texto(g, t, w * (0.06 + 0.88 * (i / (v.length - 1))), h / 2 + 0.005, 0.155, {}));
  });
  letra("d_diafragma", 10.5, 0.6, 130, (g, w, h) => {
    const v = ["1.4", "2", "2.8", "4", "5.6", "8", "11", "16"];
    v.forEach((t, i) => { const x = w * (0.08 + 0.84 * (i / (v.length - 1))); texto(g, t, x, h * 0.40, 0.27, { peso: 600 }); g.fillRect(x - 0.012, h * 0.72, 0.024, 0.13); });
  });
  letra("d_rec", 0.62, 0.17, 260, T1("REC", 0.16, { esp: 0.02 }));
  letra("d_botao_1", 0.62, 0.16, 260, T1("C1", 0.14));
  letra("d_botao_2", 0.62, 0.16, 260, T1("C2", 0.14));
  letra("d_botao_3", 0.62, 0.16, 260, T1("WB", 0.14));
  letra("d_modelo", 2.0, 0.5, 220, T1("M", 0.5, { peso: 700 }));
  letra("d_plano", 0.36, 0.36, 260, (g, w, h) => { g.lineWidth = 0.018; g.beginPath(); g.arc(w / 2, h / 2, 0.11, 0, 7); g.stroke(); g.fillRect(0.02, h / 2 - 0.009, w - 0.04, 0.018); });
  letra("d_estrutura", 1.9, 0.3, 220, T1("SISTEMA", 0.19, { esp: 0.04 }), "#1a1b1c");
  letra("d_chip", 1.72, 1.72, 220, (g) => {
    texto(g, "IA", 0.16, 0.42, 0.44, { peso: 700, alinha: "left" });
    texto(g, "executa", 0.16, 0.86, 0.21, { alinha: "left" });
    texto(g, "não decide", 0.16, 1.12, 0.21, { alinha: "left" });
    texto(g, "BR 13-23", 0.16, 1.48, 0.12, { alinha: "left", esp: 0.01 });
    g.beginPath(); g.arc(1.5, 1.48, 0.05, 0, 7); g.fill();
  }, "#9a9a9c");
  letra("d_chip_2", 0.96, 0.5, 240, (g) => { texto(g, "PESQUISA", 0.08, 0.17, 0.13, { alinha: "left" }); texto(g, "01", 0.08, 0.35, 0.1, { alinha: "left" }); }, "#8a8a8c");
  letra("d_chip_3", 0.86, 0.5, 240, (g) => { texto(g, "1ª MONTAGEM", 0.06, 0.17, 0.105, { alinha: "left" }); texto(g, "02", 0.06, 0.35, 0.1, { alinha: "left" }); }, "#8a8a8c");
  letra("d_cabo_1", 0.9, 0.18, 200, T1("HDMI", 0.14, { esp: 0.01 }));
  letra("d_cabo_2", 0.9, 0.18, 200, T1("USB-C", 0.14, { esp: 0.01 }));
  letra("d_cartao", 2.18, 2.02, 200, (g, w, h) => {
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#000";
    texto(g, "o que eu errei", 0.14, 0.42, 0.235, { alinha: "left", peso: 600 });
    texto(g, "2013 a 2026", 0.14, 0.74, 0.17, { alinha: "left", peso: 500 });
    for (let i = 0; i < 3; i++) g.fillRect(0.14, 1.14 + i * 0.22, 1.86, 0.012);
    texto(g, "64 GB", 0.14, 1.86, 0.13, { alinha: "left" });
  }, "#d8d4c8", 0.8);
  if (malhas.d_logo) malhas.d_logo.visible = false;

  // ── o que nasce aqui: gravação sem tinta no parassol e o anel das sete decisões ──
  const RP = 4.655;
  const larg = 104, alt = 1.55;
  const cmL = (larg * G) * 4.66;
  const tw = Math.round((qual > 1 ? 1536 : 1024)), th = Math.round((tw * alt) / cmL);
  const tG = gravacao(tw, th, (g, w, h) => {
    const k = w / cmL;
    texto(g, "MÜLLER", w * 0.5, h * 0.55, 1.12 * k, { peso: 700, esp: 0.34 * k });
  }, qual > 1 ? 2.6 : 1.8, 1.6);
  tG.anisotropy = aniso;
  const gG = faixa(4.5 + (0.3 * (11.45 - 9)) / 2.94 + 0.006, 4.5 + (0.3 * (11.45 - alt - 9)) / 2.94 + 0.006, 11.45, 11.45 - alt, (obj.nomeEm ?? 52) + larg / 2, (obj.nomeEm ?? 52) - larg / 2, 96);
  const base = new T.MeshStandardMaterial({ color: "#111113", roughness: 0.46, metalness: 0.25, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mG = vestir(base, {
    chave: "gravado", semAtlas: true, redondo: true, forca: 0.2, tile: 1.1, desgaste: 0, poeira: 0.5, risco: 0.7, mancha: 0.14,
    // a faixa se funde ao para-sol nas bordas
    cor: "diffuseColor.a = smoothstep(0., .07, vAt.x) * smoothstep(1., .93, vAt.x) * smoothstep(0., .2, vAt.y) * smoothstep(1., .8, vAt.y);",
    u: { tGrava: { value: tG }, uFundo: { value: 1 } },
    pars: "uniform sampler2D tGrava; uniform float uFundo;",
    nor: /* glsl */ `
      vec3 ge = texture2D(tGrava, vec2(vAt.x, 1. - vAt.y)).xyz; vec2 e2 = (ge.xy * 2. - 1.);
      vec3 rr = normalize(vec3(vOP.xy, 0.)); vec3 tT = vec3(rr.y, -rr.x, 0.), tB = vec3(0., 0., -1.);
      gN = normalize(gN * sqrt(max(0.02, 1. - dot(e2, e2))) + (tB * e2.y - tT * e2.x) * uFundo);`,
  });
  const nome = new T.Mesh(gG, mG);
  nome.receiveShadow = true;
  grupos.parasol.add(nome);
  obj.gravado = nome;
  obj.gravadoN = new T.Vector3(Math.cos((obj.nomeEm ?? 52) * G), Math.sin((obj.nomeEm ?? 52) * G), 0);

  // anel das sete decisões, no tubo da frente: gira junto com as nervuras
  const cA = TAU_R(4.19);
  const [ca, ga] = tela(qual > 1 ? 4096 : 2048, (qual > 1 ? 4096 : 2048) * (0.62 / cA));
  ga.fillStyle = "#000"; ga.fillRect(0, 0, ca.width, ca.height);
  ga.fillStyle = "#fff";
  ga.scale(ca.width / cA, ca.width / cA);
  SETE.forEach((t, i) => {
    const x = cA * ((i + 0.5) / 7);
    texto(ga, t, x, 0.27, 0.33, { peso: 600, esp: 0.05 });
    ga.fillRect(x - 0.02, 0.50, 0.04, 0.12);
    for (let k = 1; k < 8; k++) ga.fillRect(x + (cA / 7) * (k / 8) - 0.008, 0.555, 0.016, 0.065);
  });
  const gA = faixa(4.19, 4.176, 8.18, 7.56, 90 + 180, 90 - 180, 160);
  const anel = new T.Mesh(gA, tinta(ca, "#e6e2d6", 0.6));
  anel.receiveShadow = true; anel.renderOrder = 2;
  grupos.frontal.add(anel);
  obj.extrasAnel.push(anel);
  obj.passoAnel = 360 / 7;

  // AUTO | M ao lado da chave
  const [cm, gm] = tela(512, 512 * (0.5 / 1.9));
  gm.fillStyle = "#000"; gm.fillRect(0, 0, 512, 512);
  gm.fillStyle = "#fff"; gm.scale(512 / 1.9, 512 / 1.9);
  texto(gm, "AUTO", 0.5, 0.25, 0.28, { peso: 600, esp: 0.02 });
  texto(gm, "M", 1.5, 0.25, 0.30, { peso: 700 });
  const am = new T.Mesh(faixa(4.045, 4.045, 4.35, 3.85, 34, 34 - 27, 16), tinta(cm));
  am.renderOrder = 2; am.receiveShadow = true;
  grupos.foco.add(am);
}

const TAU_R = (r) => Math.PI * 2 * r;
