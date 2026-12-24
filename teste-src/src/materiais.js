// Os materiais da câmera. O modelo chega do Blender só com nomes; aqui cada nome
// vira tinta, borracha, metal gasto. As texturas são projetadas em centímetros,
// na escala da peça, e o desgaste nasce nas quinas onde a mão encosta.
import * as T from "three";

export const comum = {
  tAtlas: { value: null }, // R oclusão, G quina
  tPintura: { value: null },
  tBorracha: { value: null },
  tUso: { value: null },
  tPlaca: { value: null },
  uTempo: { value: 0 },
  uUso: { value: 1 }, // 0 nova, 1 treze anos de estrada
  uCor: { value: 1 }, // 0 cinza de fábrica (AUTO), 1 com cor
};

const VARY = /* glsl */ `
varying vec3 vOP; varying vec3 vON; varying vec2 vAt;
`;

const PELE = /* glsl */ `
uniform mat3 normalMatrix;
uniform sampler2D tAtlas, tGrao, tUso;
uniform float uMancha, uGrao, uEsc, uDesg, uPo, uRisco, uSombra, uUso;
uniform vec3 uMetal;
float gRug; float gDesg; float gAO; vec3 gN;
void pele(inout vec3 cor) {
  vec3 nO = normalize(vON), an = abs(nO);
  vec3 dX = dFdx(vOP), dY = dFdy(vOP), T1, B1; vec2 q, qx, qy;
  #ifdef REDONDO
  float r2 = max(dot(vOP.xy, vOP.xy), .01); vec2 gi = vec2(vOP.y, -vOP.x) / r2 / 6.2831853;
  float volta = atan(vOP.x, vOP.y) / 6.2831853; bool lado = an.z < .8;
  #endif
  if (an.y >= an.x && an.y >= an.z) { q = vOP.xz; qx = dX.xz; qy = dY.xz; T1 = vec3(1.,0.,0.); B1 = vec3(0.,0.,1.); }
  else if (an.x >= an.z) { q = vOP.zy; qx = dX.zy; qy = dY.zy; T1 = vec3(0.,0.,1.); B1 = vec3(0.,1.,0.); }
  else { q = vOP.xy; qx = dX.xy; qy = dY.xy; T1 = vec3(1.,0.,0.); B1 = vec3(0.,1.,0.); }
  vec2 g0 = q * uEsc, gx = qx * uEsc, gy = qy * uEsc, a0 = q * .125, ax = qx * .125, ay = qy * .125, b0 = q.yx * .31, bx = qx.yx * .31, by = qy.yx * .31;
  #ifdef REDONDO
  if (lado) { // número inteiro de voltas por textura: não sobra emenda em lugar nenhum
    vec2 vx = vec2(dot(gi, dX.xy), dX.z), vy = vec2(dot(gi, dY.xy), dY.z); float n = floor(27.6 * uEsc + .5);
    g0 = vec2(volta * n, vOP.z * uEsc); gx = vx * vec2(n, uEsc); gy = vy * vec2(n, uEsc);
    a0 = vec2(volta * 3., vOP.z * .125); ax = vx * vec2(3., .125); ay = vy * vec2(3., .125);
    b0 = vec2(vOP.z * .31, volta * 9.); bx = vx.yx * vec2(.31, 9.); by = vy.yx * vec2(.31, 9.);
    T1 = vec3(vOP.y, -vOP.x, 0.) / sqrt(r2); B1 = vec3(0., 0., 1.);
  }
  #endif
  vec3 g = textureGrad(tGrao, g0, gx, gy).xyz;
  vec3 u = textureGrad(tUso, a0, ax, ay).xyz;
  vec3 u2 = textureGrad(tUso, b0 + .37, bx, by).xyz;
  #ifdef SEM_ATLAS
    vec2 at = vec2(1., 0.);
  #else
    vec2 at = texture2D(tAtlas, vAt).rg;
  #endif
  gAO = at.r;
  // quina gasta: some onde a mão não passa, abre onde passa
  float mancha = u.r * .65 + u2.r * .35;
  gDesg = smoothstep(.30, .62, at.g * (.35 + 1.15 * mancha)) * smoothstep(.35, .75, at.r) * uDesg * uUso;
  float risco = u.g * uRisco * uUso;
  cor = mix(cor, uMetal, gDesg);
  cor += cor * risco * 1.6 + risco * .035;
  // poeira assentada no que olha para cima
  cor += vec3(.62, .56, .48) * u2.b * uPo * uUso * smoothstep(.35, .95, nO.y) * .5;
  gRug = (g.z - .5) * .34 + (mancha - .5) * uMancha * uUso - risco * .25;
  vec2 gn = (g.xy * 2. - 1.) * uGrao * (1. - gDesg * .8);
  gN = normalize(nO + T1 * gn.x + B1 * gn.y);
}
`;

/** põe a pele (grão, desgaste, oclusão) num material padrão do three */
export function vestir(m, o) {
  const u = {
    tAtlas: comum.tAtlas,
    tUso: comum.tUso,
    uUso: comum.uUso,
    tGrao: comum[o.grao || "tPintura"],
    uGrao: { value: o.forca ?? 0.35 },
    uMancha: { value: o.mancha ?? 0.26 },
    uEsc: { value: 1 / (o.tile || 1.6) },
    uDesg: { value: o.desgaste ?? 0 },
    uPo: { value: o.poeira ?? 0.5 },
    uRisco: { value: o.risco ?? 0.6 },
    uSombra: { value: o.sombra ?? 0.92 },
    uMetal: { value: new T.Color(o.metal || "#b9a27a").convertSRGBToLinear() },
    ...(o.u || {}),
  };
  if (o.semAtlas) m.defines = { ...(m.defines || {}), SEM_ATLAS: "" };
  if (o.redondo) m.defines = { ...(m.defines || {}), REDONDO: "" };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\n" + VARY)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position; vON = normal; vAt = uv;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\n" + VARY + PELE + (o.pars || ""))
      .replace("#include <map_fragment>", "pele(diffuseColor.rgb);\n" + (o.cor || ""))
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(mix(roughness + gRug, .34 + gRug * .6, gDesg), .06, 1.);\n" + (o.rug || ""))
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(metalness, 1., gDesg);\n" + (o.met || ""))
      .replace("#include <normal_fragment_maps>", (o.nor || "") + "normal = normalize(normalMatrix * gN);")
      .replace(
        "#include <aomap_fragment>",
        /* glsl */ `
        float oc = mix(1., gAO, uSombra);
        ${o.oclusao || ""}
        reflectedLight.directDiffuse *= mix(1., oc, .75); reflectedLight.indirectDiffuse *= oc;
        reflectedLight.directSpecular *= oc; reflectedLight.indirectSpecular *= oc * oc;`,
      );
  };
  m.customProgramCacheKey = () => (o.chave || "pele") + (o.semAtlas ? "s" : "") + (o.redondo ? "r" : "");
  m.uniformes = u;
  return m;
}

const cor = (h) => new T.Color(h);
const LENTE = new Set(["parasol", "frontal", "foco", "diafragma", "baioneta"]);

/** material por nome; `sufixo` é o grupo de onde a peça vem */
export function material(nome, grupo, miudo) {
  const S = (p) => new T.MeshStandardMaterial(p);
  const base = { semAtlas: miudo, redondo: LENTE.has(grupo) };
  switch (nome) {
    case "corpo":
      return vestir(S({ color: cor("#1b1b1d"), roughness: 0.56, metalness: 0.12 }), { ...base, forca: 0.42, tile: 1.6, desgaste: grupo === "chassi" ? 0.7 : 1, metal: grupo === "tampa" ? "#c79a55" : "#a9a49a", poeira: 0.55, risco: 0.55 });
    case "lente":
      return vestir(S({ color: cor("#111113"), roughness: 0.46, metalness: 0.25 }), { ...base, forca: 0.2, tile: 1.1, desgaste: 0.75, metal: "#b7b4ae", poeira: 0.5, risco: 0.7, mancha: 0.14 });
    case "borracha":
      if (grupo === "foco") return vestir(S({ color: cor("#0d0d0e"), roughness: 0.82, metalness: 0 }), { ...base, forca: 0.22, tile: 0.9, desgaste: 0, poeira: 0.9, risco: 0.15 });
      return vestir(S({ color: cor("#121213"), roughness: 0.78, metalness: 0 }), { ...base, grao: "tBorracha", forca: 0.95, tile: 2.4, desgaste: 0, poeira: 0.6, risco: 0 });
    case "miolo":
      return vestir(S({ color: cor("#060607"), roughness: 0.8, metalness: 0 }), { ...base, forca: 0.15, poeira: 0.2, risco: 0.1 });
    case "metal":
      return vestir(S({ color: cor("#c4c2bd"), roughness: 0.3, metalness: 1 }), { ...base, forca: 0.06, tile: 0.7, poeira: 0.1, risco: 1, sombra: 0.8 });
    case "magnesio":
      return vestir(S({ color: cor("#8d8f93"), roughness: 0.5, metalness: 0.85 }), { ...base, forca: 0.4, tile: 0.9, poeira: 0.1, risco: 0.6 });
    case "ouro":
      return vestir(S({ color: cor("#e8b45c"), roughness: 0.28, metalness: 1 }), { ...base, forca: 0.03, risco: 0.3, poeira: 0 });
    case "solda":
      return vestir(S({ color: cor("#c9cbd0"), roughness: 0.34, metalness: 1 }), { ...base, forca: 0.05, risco: 0.3, poeira: 0 });
    case "ceramica":
      return vestir(S({ color: cor("#8f847a"), roughness: 0.55, metalness: 0 }), { ...base, forca: 0.05, risco: 0, poeira: 0 });
    case "chip":
      return vestir(S({ color: cor("#151517"), roughness: 0.55, metalness: 0 }), { ...base, forca: 0.16, tile: 0.5, risco: 0.2, poeira: 0 });
    case "kapton":
      return vestir(S({ color: cor("#c9661a"), roughness: 0.32, metalness: 0.1 }), { ...base, forca: 0.02, risco: 0.2, poeira: 0 });
    case "acento":
      return vestir(S({ color: cor("#e8521a"), roughness: 0.4, metalness: 0.15 }), { ...base, forca: 0.08, risco: 0.4, poeira: 0.3, desgaste: 0.4, metal: "#d8d2c6" });
    case "rec":
      return vestir(S({ color: cor("#c41410"), roughness: 0.36, metalness: 0 }), { ...base, forca: 0.05, risco: 0.4, poeira: 0.3 });
    case "luz_rec":
      return S({ color: cor("#3a0503"), roughness: 0.3, emissive: cor("#ff2a12"), emissiveIntensity: 2.5 });
    case "tela":
      return S({ color: cor("#020203"), roughness: 0.12, metalness: 0 });
    case "iris":
      return vestir(S({ color: cor("#3a3a3d"), roughness: 0.42, metalness: 0.8, side: T.DoubleSide }), { ...base, forca: 0.05, risco: 0.8, poeira: 0 });
    case "cartao":
      return vestir(S({ color: cor("#17171a"), roughness: 0.52, metalness: 0 }), { ...base, forca: 0.12, tile: 0.8, risco: 0.7, poeira: 0.3 });
    case "placa":
      return vestir(S({ color: cor("#0c1f1a"), roughness: 0.44, metalness: 0.05 }), {
        ...base, chave: "placa", forca: 0.03, risco: 0, poeira: 0, u: { tPlaca: comum.tPlaca },
        pars: "uniform sampler2D tPlaca; vec3 gPl;",
        cor: /* glsl */ `
          gPl = vec3(0.);
          if (abs(normalize(vON).z) > .7) {
            vec2 pu = vec2((vOP.x + 6.75) / 10.8, 1. - (vOP.y + 2.86) / 4.66);
            gPl = texture2D(tPlaca, pu).rgb;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 2.4 + vec3(.004,.016,.010), gPl.r);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.60,.24), gPl.g);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78), gPl.b * .85);
          }`,
        rug: "roughnessFactor = mix(roughnessFactor, .28, gPl.g);",
        met: "metalnessFactor = max(metalnessFactor, gPl.g);",
      });
    default:
      return S({ color: cor("#444"), roughness: 0.6 });
  }
}
