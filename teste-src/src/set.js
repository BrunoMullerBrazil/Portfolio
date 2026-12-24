// O set: paredes, chão e blocos rebocados, tudo caixa.
// A frase é pintada em anamorfose: cada superfície recebe o pedaço de letra que
// se vê de UM ponto. Fora dele, a frase se desmonta.
import * as T from "three";

export const MAX = 4; // blocos por set: cada ponto da parede testa todos

/** desenha o texto de um elemento, letra por letra, onde o navegador colocou */
export function pintar(el, escala = 2, limite = 4096) {
  const cs = getComputedStyle(el);
  const letras = [];
  const it = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const r = document.createRange();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  while (it.nextNode()) {
    const n = it.currentNode, e = getComputedStyle(n.parentElement);
    const f = `${e.fontStyle} ${e.fontWeight} ${e.fontSize} ${e.fontFamily}`;
    const cx = [...n.data];
    let k = 0;
    for (const c of cx) {
      const a = k; k += c.length;
      if (!c.trim()) continue;
      r.setStart(n, a); r.setEnd(n, k);
      const b = r.getBoundingClientRect();
      if (!b.width) continue;
      letras.push([e.textTransform === "uppercase" ? c.toUpperCase() : c, b.left, b.top, b.height, f]);
      const tam = parseFloat(e.fontSize);
      x0 = Math.min(x0, b.left - tam * 0.1); x1 = Math.max(x1, b.right + tam * 0.1);
      y0 = Math.min(y0, b.top - tam * 0.1); y1 = Math.max(y1, b.bottom + tam * 0.1);
    }
  }
  const w = x1 - x0, h = y1 - y0;
  const s = Math.min(escala, limite / w, limite / h);
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * s); c.height = Math.ceil(h * s);
  const g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
  g.scale(s, s); g.fillStyle = "#fff"; g.textBaseline = "alphabetic";
  let ult = "", asc = 0, alt = 0;
  for (const [t, x, y, hh, f] of letras) {
    if (f !== ult) { g.font = f; ult = f; const m = g.measureText("Hg"); asc = m.fontBoundingBoxAscent; alt = asc + m.fontBoundingBoxDescent; }
    g.fillText(t, x - x0, y - y0 + (hh - alt) / 2 + asc);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.NoColorSpace;
  t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return { tex: t, x: x0, y: y0, w, h, cor: cs.color };
}

export function criarSet(tReboco, qual) {
  const u = {
    tReb: { value: tReboco }, tLetra: { value: null },
    uVP: { value: new T.Matrix4() }, uOlho: { value: new T.Vector3(0, 0, 100) },
    uRet: { value: new T.Vector4(0, 0, 1, 1) }, uTinta: { value: 0 },
    uA: { value: new T.Color() }, uB: { value: new T.Color() }, uChao: { value: new T.Color() }, uSeg: { value: new T.Color() },
    uC: { value: Array.from({ length: MAX }, () => new T.Vector3(0, -999, 0)) }, uH: { value: Array.from({ length: MAX }, () => new T.Vector3(1, 1, 1)) },
    uInv: { value: new T.Matrix4() }, uObjS: { value: 0 }, uCanto: { value: new T.Vector2(-30, -19) },
    uRecP: { value: new T.Vector3() }, uRecC: { value: new T.Color(0, 0, 0) },
    tVulto: { value: null }, uVulto: { value: new T.Vector4(0, 0, 0, 0) }, uVultoQ: { value: new T.Vector4(0, 0, 1, 1) },
  };
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aC; attribute vec3 aH; varying vec3 vW, vN0, vH; varying vec4 vC;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = position; vN0 = normal; vC = aC; vH = aH;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
        varying vec3 vW, vN0, vH; varying vec4 vC;
        uniform sampler2D tReb, tLetra; uniform mat4 uVP, uInv; uniform vec4 uRet; uniform vec3 uOlho, uA, uB, uChao, uSeg, uRecP, uRecC; uniform float uTinta, uObjS; uniform sampler2D tVulto; uniform vec4 uVulto, uVultoQ; uniform vec2 uCanto;
        uniform vec3 uC[${MAX}], uH[${MAX}];
        float gR; vec3 gT, gN, gE; float gO;
        float sdB(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
        float sdC(vec3 p, float h, float r) { vec2 d = vec2(length(p.xy) - r, abs(p.z) - h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
        float perto(vec3 w) {
          vec3 p = (uInv * vec4(w, 1.)).xyz;
          float d = min(sdB(p - vec3(-1.4, .05, -2.3), vec3(6.3, 3.6, 2.3), .6), sdC(p - vec3(0., 0., 6.), 6., 4.35)) + uObjS;
          for (int i = 0; i < ${MAX}; i++) d = min(d, sdB(w - uC[i], uH[i], .1));
          return d;
        }
        float encosto(vec3 w, vec3 n) {
          float o = 0., k = 1.;
          for (int i = 0; i < ${qual > 1 ? 5 : 3}; i++) { float h = ${qual > 1 ? ".25 + .62 * float(i * i)" : ".5 + 1.6 * float(i * i)"}; o += max(0., h - perto(w + n * h)) / h * k; k *= .72; }
          return clamp(1. - ${qual > 1 ? ".34" : ".46"} * o, 0., 1.);
        }
        // o ponto de vista enxerga este ponto? (raio contra cada bloco, exato)
        float visto(vec3 w) {
          vec3 d = uOlho - w, id = 1. / d; float livre = 1.;
          for (int i = 0; i < ${MAX}; i++) {
            vec3 a = (uC[i] - uH[i] - w) * id, b = (uC[i] + uH[i] - w) * id, mn = min(a, b), mx = max(a, b);
            float t0 = max(mn.x, max(mn.y, mn.z)), t1 = min(mx.x, min(mx.y, mx.z));
            if (t1 > max(t0, .0004) && t1 - max(t0, 0.) > .0004 && t0 < 1.) livre = 0.;
          }
          return livre;
        }`)
      .replace("#include <map_fragment>", /* glsl */ `
        vec3 an = abs(vN0); vec3 tg = an.x > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), bt = an.y > .5 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
        vec2 q = vec2(dot(vW, tg), dot(vW, bt)) + vC.w * vec2(7.3, 11.9);
        vec3 t1 = texture2D(tReb, q / 58.).xyz, t2 = texture2D(tReb, q.yx / 21.3 + .31).xyz;
        gT = vec3((t1.xy * 2. - 1.) * .62 + (t2.yx * 2. - 1.) * .30, .5 + (t1.z - .5) * .62 + (t2.z - .5) * .25);
        // quina: a massa arredonda e lasca um pouco
        vec3 l = vW - vC.xyz, d = vH - abs(l); float rq = .16 + .10 * (gT.z - .5);
        vec3 k = (1. - an) * smoothstep(vec3(rq), vec3(0.), d) * sign(l);
        gN = normalize(vN0 + k * .9 + tg * gT.x * .5 + bt * gT.y * .5);
        float quina = max(k.x * sign(l.x), max(k.y * sign(l.y), k.z * sign(l.z)));
        // a frase, vista de um ponto só
        float L = 0.;
        if (uTinta > .001) {
          vec4 c = uVP * vec4(vW, 1.);
          vec2 p = (c.xy / c.w * .5 + .5 - uRet.xy) / uRet.zw;
          vec2 e = fwidth(p);
          if (c.w > 0. && p.x > 0. && p.x < 1. && p.y > 0. && p.y < 1.) {
            float m = texture2D(tLetra, p + gT.xy * .0006).r, fw = clamp(fwidth(m), .03, .5);
            L = smoothstep(.5 - fw, .5 + fw, m) * visto(vW);
            // a tinta some primeiro onde o reboco é alto, como parede velha
            float cobre = smoothstep(0., .10, uTinta * 1.12 - (gT.z * .75 + t2.z * .25));
            L *= cobre * (1. - .55 * quina);
          }
        }
        vec3 pig = mix(an.y > .5 && vC.w < 0. ? uChao : uA, uB, L);
        diffuseColor.rgb = pig * (.78 + .44 * gT.z) * (1. + .10 * quina);
        gR = .90 - .16 * L + (gT.z - .5) * .2;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(gR, .3, 1.);")
      .replace("#include <normal_fragment_maps>", "normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);")
      .replace("#include <lights_physical_pars_fragment>", "#include <lights_physical_pars_fragment>\n#undef RE_Direct_RectArea")
      .replace("#include <aomap_fragment>", /* glsl */ `
        float oc = encosto(vW, vN0);
        vec3 pl = vec3(vW.x - uCanto.x, vW.y, vW.z - uCanto.y);
        vec3 cc = 1. - (1. - an) * (.40 * exp(-max(pl, 0.) * .42) + .22 * exp(-max(pl, 0.) * .09));
        oc *= cc.x * cc.y * cc.z;
        // sombra que muda de forma: a silhueta é lida na direção da luz
        if (uVulto.x > .001) {
          vec2 sq = (vSpotLightCoord[0].xy / vSpotLightCoord[0].w - uVultoQ.xy) / uVultoQ.zw;
          if (sq.x > 0. && sq.x < 1. && sq.y > 0. && sq.y < 1.) {
            vec3 vt = texture2D(tVulto, sq).rgb; float dv = mix(vt.r, vt.g, uVulto.y) - .5, w = uVulto.z;
            float sm = smoothstep(-w, w, dv) * uVulto.x; sm *= 1. - vt.b * smoothstep(.85, 1., uVulto.y);
            reflectedLight.directDiffuse *= 1. - sm; reflectedLight.directSpecular *= 1. - sm;
          }
        }
        vec3 rl = uRecP - vW; float rd = dot(rl, rl);
        reflectedLight.directDiffuse += diffuseColor.rgb * uRecC * max(dot(rl / sqrt(rd), gN), 0.) / (rd + 3.) * step(.0, uObjS + 1.);
        reflectedLight.indirectDiffuse *= oc * oc; reflectedLight.directDiffuse *= mix(1., oc, .3); reflectedLight.directSpecular *= oc * .5;
        // a parede iluminada devolve cor para a sombra ao lado
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uSeg * (1. - oc) * .38 + uB * L * .05;`);
  };
  // paredes não fazem sombra: a lâmpada pode ficar atrás do cenário, como num estúdio
  const malha = new T.Group(), fundo = new T.Mesh(new T.BufferGeometry(), mat), solidos = new T.Mesh(new T.BufferGeometry(), mat);
  malha.add(fundo, solidos);
  for (const m of [fundo, solidos]) { m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 1; } // depois da câmera: o que ela cobre não é calculado
  solidos.castShadow = true;

  /** blocos: [cx, cy, cz, meia-largura, meia-altura, meia-profundidade] */
  function montar(blocos, { canto = [-30, -19] } = {}) {
    const [px, pz] = canto;
    u.uCanto.value.set(px, pz);
    const caixas = [
      // chão, parede do fundo e parede do lado (id negativo no chão para receber a cor dele)
      [300 + px, -5, 300 + pz, 300, 5, 300, -1],
      [300 + px, 200, pz - 5, 300, 200, 5, 1],
      [px - 5, 200, 300 + pz, 5, 200, 300, 2],
      ...blocos.map((b, i) => [...b, 3 + i]),
    ];
    let P = [], N = [], C = [], H = [], I = [];
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const fecha = (m) => {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(N, 3));
      g.setAttribute("aC", new T.Float32BufferAttribute(C, 4));
      g.setAttribute("aH", new T.Float32BufferAttribute(H, 3));
      g.setIndex(I);
      m.geometry.dispose();
      m.geometry = g;
      m.visible = I.length > 0;
      P = []; N = []; C = []; H = []; I = [];
    };
    for (const [cx, cy, cz, hx, hy, hz, id] of caixas) {
      if (id === 3) fecha(fundo);
      for (const f of F) {
        if (id === -1 && f[1] !== 1) continue;
        if (id === 1 && f[2] !== 1) continue;
        if (id === 2 && f[0] !== 1) continue;
        const a = f[0] ? [0, 0, -f[0]] : [f[1] ? 1 : f[2], 0, 0], b = f[1] ? [0, 0, -f[1]] : [0, 1, 0];
        const k = P.length / 3;
        for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          P.push(cx + (f[0] + a[0] * s + b[0] * t) * hx, cy + (f[1] + a[1] * s + b[1] * t) * hy, cz + (f[2] + a[2] * s + b[2] * t) * hz);
          N.push(...f); C.push(cx, cy, cz, id); H.push(hx, hy, hz);
        }
        I.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
    if (blocos.length) fecha(solidos);
    else { fecha(fundo); solidos.visible = false; }
    for (let i = 0; i < MAX; i++) {
      const b = blocos[i];
      if (b) { u.uC.value[i].set(b[0], b[1], b[2]); u.uH.value[i].set(b[3], b[4], b[5]); }
      else { u.uC.value[i].set(0, -9999, 0); u.uH.value[i].set(1, 1, 1); }
    }
  }
  const vp = new T.Matrix4();
  return {
    malha, u, versao: 0,
    montar(b, o) { this.versao++; montar(b, o); },
    /** fixa a frase: `p` vem de pintar(); `cam` está no ponto de vista certo; w,h em px da janela */
    fixar(p, cam, w, h) {
      cam.updateMatrixWorld();
      vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      u.uVP.value.copy(vp);
      u.uOlho.value.setFromMatrixPosition(cam.matrixWorld);
      u.uRet.value.set(p.x / w, 1 - (p.y + p.h) / h, p.w / w, p.h / h);
      u.tLetra.value = p.tex;
    },
  };
}
