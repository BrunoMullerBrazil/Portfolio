// A bisnaga de tinta do filme de Paris: em pé, com a prega no chão.
// A sombra dela começa sendo dela e termina sendo a Torre Eiffel.
import * as T from "three";
import { vestir } from "./materiais.js";

const ALT = 15.6; // da prega até a ponta da tampa
const LARG = 6.6;

function corpo() {
  const D = 1.9, SEG = 72;
  // [altura, meia-largura, meia-espessura]
  const perfil = [
    [0, 2.98, 0.07], [0.12, 2.98, 0.085], [0.5, 2.97, 0.1], [0.56, 2.96, 0.085], [1.1, 2.95, 0.1], [1.2, 2.94, 0.13],
    [2.2, 2.86, 0.42], [3.6, 2.7, 0.86], [5.2, 2.5, 1.26], [7.0, 2.26, 1.58], [8.8, 2.04, 1.8], [10.4, 1.92, 1.89], [11.2, D, D],
    [11.3, D - 0.03, D - 0.03], [11.42, D - 0.16, D - 0.16], [12.15, 0.86, 0.86], [12.25, 0.8, 0.8], [12.6, 0.8, 0.8],
  ];
  const P = [], I = [];
  perfil.forEach(([y, a, b], i) => {
    for (let k = 0; k <= SEG; k++) {
      const t = (k / SEG) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = 2 + 0.9 * Math.max(0, 1 - y / 5);
      const x = a * Math.sign(c) * Math.abs(c) ** (2 / n), z = b * Math.sign(s) * Math.abs(s) ** (2 / n);
      // amassado de uso: a mão aperta do meio para baixo
      const am = y > 1.3 && y < 10 ? Math.sin(y * 1.7 + 1.1) * Math.sin(t * 2 + y * 0.6) * 0.1 * Math.sin(((y - 1.3) / 8.7) * Math.PI) : 0;
      P.push(x * (1 + am * 0.35), y, z * (1 + am));
    }
    if (i) for (let k = 0; k < SEG; k++) { const a0 = (i - 1) * (SEG + 1) + k, b0 = i * (SEG + 1) + k; I.push(a0, b0, b0 + 1, a0, b0 + 1, a0 + 1); }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

function tampa() {
  const pts = [[0, 12.5], [1.12, 12.5], [1.14, 12.56], [1.04, 15.3], [0.96, 15.5], [0.8, 15.6], [0, 15.6]].map(([r, y]) => new T.Vector2(r, y));
  const g = new T.LatheGeometry(pts, 96);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
    if (r < 0.9 || y < 12.6 || y > 15.2) continue;
    const k = 1 + 0.028 * Math.sign(Math.sin(Math.atan2(z, x) * 24));
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** distância até a borda, para as duas silhuetas se fundirem sem costura */
function distancia(desenha, w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff";
  desenha(g, w, h);
  const d = g.getImageData(0, 0, w, h).data, N = w * h;
  const edt = (dentro) => {
    const f = new Float32Array(N), INF = 1e9;
    // a borda entra com a cobertura do pixel, não com sim ou não: o contorno sai liso
    for (let i = 0; i < N; i++) { const a = d[i * 4 + 3] / 255, x = dentro ? a - 0.5 : 0.5 - a; f[i] = a === (dentro ? 1 : 0) ? INF : x > 0 ? x * x : 0; }
    const uma = (n, off, st) => {
      const v = new Int32Array(n), z = new Float32Array(n + 1), q = new Float32Array(n);
      for (let i = 0; i < n; i++) q[i] = f[off + i * st];
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let i = 1; i < n; i++) {
        let s;
        do { const r = v[k]; s = (q[i] + i * i - q[r] - r * r) / (2 * i - 2 * r); } while (s <= z[k] && --k > -1);
        k++; v[k] = i; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (let i = 0; i < n; i++) { while (z[k + 1] < i) k++; const r = v[k]; f[off + i * st] = (i - r) * (i - r) + q[r]; }
    };
    for (let x = 0; x < w; x++) uma(h, x, w);
    for (let y = 0; y < h; y++) uma(w, y * w, 1);
    return f.map(Math.sqrt);
  };
  const a = edt(true), b = edt(false);
  return a.map((x, i) => x - b[i]);
}

function silhuetas() {
  const w = 256, h = 512, cx = w / 2, Y = (k) => h - 8 - k * (h - 16);
  const tubo = distancia((g) => {
    const p = [[0, 0.44], [0.08, 0.435], [0.33, 0.37], [0.56, 0.3], [0.72, 0.284], [0.735, 0.26], [0.785, 0.13], [0.8, 0.12], [0.8, 0.168], [0.98, 0.156], [1, 0.12]];
    // passa pelos pontos em curva: ombro e tampa saem redondos, como no tubo de verdade
    const v = [...p.map(([k, l]) => [cx - l * w, Y(k)]), ...[...p].reverse().map(([k, l]) => [cx + l * w, Y(k)])], n = v.length;
    g.beginPath(); g.moveTo(...v[0]);
    for (let i = 1; i < n; i++) { const [x, y] = v[i], [X2, Y2] = v[(i + 1) % n], r = Math.min(9, Math.hypot(X2 - x, Y2 - y) / 2, Math.hypot(v[i - 1][0] - x, v[i - 1][1] - y) / 2); g.arcTo(x, y, X2, Y2, i === n - 1 ? 1 : r); }
    g.closePath(); g.fill();
  }, w, h);
  // meia-largura da torre por altura (0 chão, 1 ponta da antena)
  const E = [[0, 0.47], [0.05, 0.415], [0.1, 0.37], [0.15, 0.332], [0.19, 0.305], [0.195, 0.33], [0.215, 0.33], [0.22, 0.265], [0.28, 0.215], [0.34, 0.176], [0.375, 0.158], [0.38, 0.18], [0.4, 0.18], [0.405, 0.135], [0.48, 0.104], [0.58, 0.075], [0.7, 0.05], [0.82, 0.033], [0.885, 0.026], [0.89, 0.042], [0.915, 0.042], [0.92, 0.02], [0.945, 0.016], [0.95, 0.006], [1, 0.004]];
  const L = (k) => { for (let i = 1; i < E.length; i++) if (k <= E[i][0]) { const [a, b] = [E[i - 1], E[i]], t = (k - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * t; } return 0; };
  const torre = distancia((g) => {
    g.beginPath();
    E.forEach(([k, l], i) => g[i ? "lineTo" : "moveTo"](cx - l * w, Y(k)));
    [...E].reverse().forEach(([k, l]) => g.lineTo(cx + l * w, Y(k)));
    g.fill();
    g.globalCompositeOperation = "destination-out";
    // arco entre as pernas
    g.beginPath(); g.moveTo(cx - 0.25 * w, Y(0) + 9);
    g.lineTo(cx - 0.232 * w, Y(0.06)); g.bezierCurveTo(cx - 0.2 * w, Y(0.165), cx + 0.2 * w, Y(0.165), cx + 0.232 * w, Y(0.06)); g.lineTo(cx + 0.25 * w, Y(0) + 9); g.fill();
    // vão entre o primeiro e o segundo andar
    g.beginPath(); g.moveTo(cx - 0.13 * w, Y(0.235)); g.lineTo(cx - 0.062 * w, Y(0.36)); g.lineTo(cx + 0.062 * w, Y(0.36)); g.lineTo(cx + 0.13 * w, Y(0.235)); g.fill();
    g.beginPath(); g.moveTo(cx - 0.05 * w, Y(0.42)); g.lineTo(cx - 0.012 * w, Y(0.56)); g.lineTo(cx + 0.012 * w, Y(0.56)); g.lineTo(cx + 0.05 * w, Y(0.42)); g.fill();
  }, w, h);
  // treliça: os X que só aparecem quando a torre está pronta
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff";
  const losango = (k0, k1, x0, x1) => { // quatro triângulos vazados em volta de um X
    const y0 = Y(k0), y1 = Y(k1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, e = 1.7;
    for (const t of [[[x0 + e, y0 - e], [x1 - e, y0 - e], [mx, my + e]], [[x0 + e, y1 + e], [x1 - e, y1 + e], [mx, my - e]], [[x0 + e * 0.6, y0 - 2 * e], [x0 + e * 0.6, y1 + 2 * e], [mx - e, my]], [[x1 - e * 0.6, y0 - 2 * e], [x1 - e * 0.6, y1 + 2 * e], [mx + e, my]]]) {
      g.beginPath(); t.forEach((p, i) => g[i ? "lineTo" : "moveTo"](...p)); g.fill();
    }
  };
  for (let k = 0.018; k < 0.17; k += 0.05) for (const s of [-1, 1]) { const a = cx + s * (L(k + 0.02) - 0.03) * w, b = cx + s * 0.262 * w; if (Math.abs(a - b) > 12) losango(k, k + 0.044, Math.min(a, b), Math.max(a, b)); }
  for (let k = 0.232; k < 0.35; k += 0.046) for (const s of [-1, 1]) { const f = (k - 0.235) / 0.125, a = cx + s * (L(k + 0.02) - 0.022) * w, b = cx + s * (0.15 - 0.07 * f) * w; if (Math.abs(a - b) > 8) losango(k, k + 0.04, Math.min(a, b), Math.max(a, b)); }
  for (let k = 0.575; k < 0.87; k += 0.036) { const l = L(k + 0.018) - 0.013; if (l > 0.012) losango(k, k + 0.032, cx - l * w, cx + l * w); }
  const tr = g.getImageData(0, 0, w, h).data;
  const o = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (h - 1 - y) * w + x, j = (y * w + x) * 4;
    o[j] = Math.max(0, Math.min(255, 127.5 + tubo[i] * 3)); o[j + 1] = Math.max(0, Math.min(255, 127.5 + torre[i] * 3)); o[j + 2] = tr[i * 4]; o[j + 3] = 255;
  }
  const t = new T.DataTexture(o, w, h, T.RGBAFormat);
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** o que vem impresso na faixa: como em bisnaga de salão, o número do tom manda */
function rotulo(aniso) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 560;
  const g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, 512, 560);
  g.fillStyle = "#fff"; g.textAlign = "center";
  g.font = "400 150px Letreiro, Arial Black, sans-serif"; g.letterSpacing = "-7px";
  g.fillText("7.66", 252, 262);
  g.letterSpacing = "3px";
  g.font = "600 41px Gravura, Arial Narrow, sans-serif";
  g.fillText("VERMELHO INTENSO", 256, 330);
  g.fillRect(146, 362, 220, 4);
  g.font = "600 33px Gravura, Arial Narrow, sans-serif";
  g.fillText("60 g", 256, 416);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.NoColorSpace; t.anisotropy = aniso || 4;
  return t;
}

export function criarTubo(us, aniso) {
  const no = new T.Group();
  const pele = { semAtlas: true, forca: 0.05, tile: 1.2, risco: 1, poeira: 0.05, sombra: 0 };
  const m1 = vestir(new T.MeshStandardMaterial({ color: "#a6a7a8", roughness: 0.36, metalness: 1, side: T.DoubleSide }), {
    ...pele, chave: "bisnaga", u: { tRot: { value: rotulo(aniso) } }, pars: "uniform sampler2D tRot;\n",
    // faixa de tinta impressa no alumínio
    cor: /* glsl */ `float fx = smoothstep(3.55, 3.6, vOP.y) * smoothstep(9.5, 9.45, vOP.y); float fi = smoothstep(9.75, 9.8, vOP.y) * smoothstep(10.0, 9.95, vOP.y);
      vec3 ti = vec3(.36, .012, .008);
      vec2 rq = vec2((vOP.x + 2.6) / 5.2, (vOP.y - 3.7) / 5.69);
      if (vOP.z > 0.) ti = mix(ti, vec3(.56, .5, .4), texture2D(tRot, rq).r * step(0., rq.x) * step(rq.x, 1.));
      diffuseColor.rgb = mix(diffuseColor.rgb, ti, max(fx, fi));`,
    met: "metalnessFactor = mix(metalnessFactor, .0, max(fx, fi));", rug: "roughnessFactor = mix(roughnessFactor, .42 + gRug * .5, max(fx, fi));",
  });
  const m2 = vestir(new T.MeshStandardMaterial({ color: "#a8a397", roughness: 0.46, metalness: 0 }), { ...pele, forca: 0.04, risco: 0.4 });
  const a = new T.Mesh(corpo(), m1), b = new T.Mesh(tampa(), m2);
  no.add(a, b);
  a.receiveShadow = b.receiveShadow = true;
  no.visible = false;
  let tex = null;
  const v = new T.Vector3(), m = new T.Matrix4(), base = new T.Vector3(), topo = new T.Vector3();
  const preparar = () => (us.tVulto.value = tex ??= silhuetas());
  return {
    no, ALT, preparar,
    aplicar(t) {
      no.visible = t.f > 0.5;
      no.position.set(t.x, 0.02, t.z);
      no.rotation.y = (t.yaw * Math.PI) / 180;
      // a sombra dela é desenhada pela silhueta, não pelo mapa: assim pode virar outra coisa
      a.castShadow = b.castShadow = false;
      if (no.visible) preparar();
      us.uVulto.value.set(no.visible ? 1 : 0, t.k, 0.022 + 0.03 * Math.sin(Math.PI * Math.min(1, t.k)), 0);
    },
    /** onde a bisnaga está no quadro da lâmpada (0..1) */
    mirar(matrizDaLuz) {
      if (!no.visible) return;
      base.set(no.position.x, 0, no.position.z).applyMatrix4(matrizDaLuz);
      topo.set(no.position.x, ALT, no.position.z).applyMatrix4(matrizDaLuz);
      const h = topo.y - base.y, w = h * (256 / 512) * 1.0;
      const y0 = base.y - h * (8 / 496), al = h * (512 / 496);
      us.uVultoQ.value.set((base.x + topo.x) / 2 - w / 2, y0, w, al);
    },
  };
}
