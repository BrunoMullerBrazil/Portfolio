// A cena: um set rebocado, uma câmera e uma luz só.
// Unidade: 1 = 1 cm. x para a direita, y para cima, z na direção de quem olha.
// O roteiro mexe apenas em `estado`; aqui ele vira posição, sombra e cor.
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { comum, material } from "./materiais.js";
import { pintarLetreiros } from "./letreiros.js";
import { criarVidro, sensor } from "./vidro.js";
import { criarPos } from "./pos.js";
import { criarSet, pintar } from "./set.js";
import { criarTubo } from "./tubo.js";
import { criarTela } from "./tela.js";
import { estadoBase } from "./estado.js";
import { pedir, imagem } from "./carga.js";

const TAU = Math.PI * 2;
const G = Math.PI / 180;

function textura(img, { repete = false, aniso = 4, flip = false } = {}) {
  const t = new T.Texture(img);
  // imagem já aberta fora da linha principal: vem virada de fábrica e sai da memória assim que sobe para a placa
  const solta = "ImageBitmap" in window && img instanceof ImageBitmap;
  t.flipY = flip && !solta;
  if (solta) t.onUpdate = () => { img.close(); t.onUpdate = null; };
  t.wrapS = t.wrapT = repete ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  t.colorSpace = T.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// quanto cada grupo anda no eixo quando a câmera abre
const ABRE = {
  parasol: [0, 0, 15.6], frontal: [0, 0, 11.8], foco: [0, 0, 8.8], diafragma: [0, 0, 6.2], baioneta: [0, 0, 3.6],
  frente: [0, 0, 0], tampa: [0, 4.2, -2.0], estrutura: [0, 0, -4.2], placa: [0, 0, -7.6], chassi: [0, 0, -11.4], cartao: [-3.6, 0, -11.4],
};

/** põe a câmera virtual na pose do estado */
export function posar(cam, e) {
  const ce = Math.cos(e.el * G);
  cam.position.set(e.x + Math.sin(e.az * G) * ce * e.d, e.y + Math.sin(e.el * G) * e.d, e.z + Math.cos(e.az * G) * ce * e.d);
  cam.up.set(0, 1, 0);
  cam.lookAt(e.x, e.y, e.z);
  cam.rotateZ(e.giro * G);
  cam.fov = e.fov;
  cam.near = Math.max(1, e.d * 0.24);
  cam.far = e.d + 200;
  cam.updateProjectionMatrix();
  // lente descentrada: desloca o quadro sem girar o olho
  cam.projectionMatrix.elements[8] = -e.dx * 2;
  cam.projectionMatrix.elements[9] = -e.dy * 2;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld();
  return cam;
}

export async function criarCena(canvas, op = {}) {
  const base = op.base || "m/";
  const qual = op.qualidade ?? 2; // 0 celular fraco, 1 celular, 2 computador
  const gl = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: false });
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  gl.toneMapping = T.NoToneMapping;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.setClearColor(0x000000, 1);
  gl.info.autoReset = false;

  const cena = new T.Scene();
  const cam = new T.PerspectiveCamera(26, 1, 6, 420);
  let s = estadoBase();

  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const [glb, ltc, iAtlas, iPint, iBor, iUso, iReb, iJan] = await (op.pecas || pedir(base, qual));
  const h = new Uint16Array(ltc), n4 = 64 * 64 * 4;
  const tl = (a) => {
    const t = new T.DataTexture(a, 64, 64, T.RGBAFormat, T.HalfFloatType, T.UVMapping, T.ClampToEdgeWrapping, T.ClampToEdgeWrapping, T.LinearFilter, T.NearestFilter, 1);
    t.needsUpdate = true;
    return t;
  };
  T.UniformsLib.LTC_HALF_1 = T.UniformsLib.LTC_FLOAT_1 = tl(h.slice(0, n4));
  T.UniformsLib.LTC_HALF_2 = T.UniformsLib.LTC_FLOAT_2 = tl(h.slice(n4));
  comum.tAtlas.value = textura(iAtlas, { aniso });
  comum.tPintura.value = textura(iPint, { repete: true, aniso });
  comum.tBorracha.value = textura(iBor, { repete: true, aniso });
  comum.tUso.value = textura(iUso, { repete: true, aniso });
  // o circuito só aparece com a câmera aberta: entra depois
  const cinza = (comum.tPlaca.value = new T.DataTexture(new Uint8Array([40, 60, 48, 255]), 1, 1));
  cinza.needsUpdate = true;

  // ── a luz ── uma lâmpada só. De dia é o sol passando pela janela; no escuro vira projetor
  const sol = new T.SpotLight(0xffffff, 1, 0, 22 * G, 0, 0);
  sol.castShadow = true;
  sol.shadow.mapSize.setScalar(qual > 1 ? 2048 : 1024);
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.05;
  sol.shadow.radius = 2.2;
  const gobo = criarGobo(gl, textura(iJan, { flip: true }), qual);
  sol.map = gobo.rt.texture;
  cena.add(sol, sol.target);
  // a mesma janela como superfície: é ela que desenha o brilho no metal
  const jan = new T.RectAreaLight(0xffffff, 1, 60, 80);
  const ceu = new T.HemisphereLight(0xffffff, 0xffffff, 0.2);
  cena.add(jan, ceu);

  const set = criarSet(textura(iReb, { repete: true, aniso }), qual);
  cena.add(set.malha);

  const { scene: raiz } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, "");
  const obj = montar(raiz);
  cena.add(obj.no);
  await pintarLetreiros(obj, { base, aniso, qual });
  const vidro = criarVidro(obj);
  if (obj.malhas.sensor) obj.malhas.sensor.material = sensor(vidro.comum);
  const tela = criarTela(obj.malhas.lcd, qual);
  const tubo = criarTubo(set.u, aniso);
  cena.add(tubo.no);

  // o que o metal reflete: a sala, desenhada uma vez de dia e uma de noite, na cor de cada set
  const pm = new T.PMREMGenerator(gl);
  const envs = new Map();
  function ambiente(cor, noite) {
    const k = cor.map((x) => x.toFixed(2)).join() + noite;
    if (!envs.has(k)) envs.set(k, pm.fromScene(sala(cor, noite), 0.03, 1, 500).texture);
    return envs.get(k);
  }

  const pos = criarPos(gl, qual);
  const projCam = new T.PerspectiveCamera(26, 1, 1, 400);
  let projE = s.olho;

  let W = 1, H = 1, dpr = 1;
  function medida(w, h, d) {
    W = w; H = h; dpr = d;
    gl.setPixelRatio(d);
    gl.setSize(w, h, false);
    pos.medida(Math.round(w * d), Math.round(h * d));
    cam.aspect = projCam.aspect = w / h;
  }

  let chaveSombra = "", modoAnt = null;
  const dir = new T.Vector3(), v = new T.Vector3(), v2 = new T.Vector3(), qt = new T.Quaternion(), qi = new T.Quaternion(), EIXO = new T.Vector3(0, 3.4, -2.2);

  function pecas() {
    const o = s.obj;
    // na mesa a câmera apoia no aro do parassol e na quina de trás: por isso olha 4,3° para cima
    obj.no.rotation.order = "YXZ";
    obj.no.rotation.set((-4.306 * o.apoio + o.pitch) * G, o.yaw * G, o.roll * G);
    obj.no.position.set(o.x, 3.886 + o.y, o.z);
    obj.no.visible = o.some < 0.5;
    for (const g in ABRE) obj.grupos[g].position.set(ABRE[g][0] * o.abre, ABRE[g][1] * o.abre, ABRE[g][2] * o.abre);
    // na vez dos comandos, a tampa se inclina para quem olha e mostra o REC
    const tp = obj.grupos.tampa;
    qt.setFromAxisAngle(v.set(1, 0, 0).applyQuaternion(qi.copy(obj.no.quaternion).invert()), o.tomba * G);
    tp.quaternion.copy(qt);
    if (o.tomba) tp.position.add(EIXO).sub(v.copy(EIXO).applyQuaternion(qt));
    tp.position.add(v.set(o.tx, o.ty, o.tz).applyQuaternion(qi));
    obj.anel(s.anel);
    obj.iris(s.iris);
    obj.rec(s.rec);
  }

  function aplicar() {
    const o = s.obj;
    pecas();
    obj.no.updateMatrixWorld(true);
    tubo.aplicar(s.tubo);

    posar(cam, s.olho);

    const L = s.sol, F = s.filme;
    const escuro = F.f > 0.001;
    if (escuro) {
      // projetor: a luz sai do ponto de vista certo, então de lá a imagem fecha inteira
      posar(projCam, projE);
      const P = projCam.projectionMatrix.elements;
      const larg = F.w * F.zoom, alt = (larg * (W / H)) / F.prop;
      // centro e meia-medida do quadro, em tangentes a partir do eixo do olho
      const cx = (F.x * 2 - 1 + P[8]) / P[0], cy = (1 - F.y * 2 + P[9]) / P[5], hx = larg / P[0], hy = alt / P[5];
      const tg = Math.hypot(Math.abs(cx) + hx, Math.abs(cy) + hy) * 1.03;
      sol.position.copy(projCam.position);
      sol.target.position.set(0, 0, -100).applyMatrix4(projCam.matrixWorld);
      sol.angle = Math.atan(tg);
      gobo.filme(cx / tg, cy / tg, hx / tg, hy / tg, F.k);
      sol.shadow.camera.near = 8;
      sol.shadow.camera.far = projE.d + 160;
      dir.copy(projCam.position).sub(v.set(projE.x, projE.y, projE.z)).normalize();
      sol.color.setRGB(1, 1, 1);
      sol.intensity = 5.6 * F.f;
      jan.position.copy(projCam.position);
      jan.lookAt(projE.x, projE.y, projE.z);
      jan.color.setRGB(0.8, 0.88, 1);
      jan.intensity = 0.7 * F.f;
    } else {
      const cl = Math.cos(L.el * G);
      dir.set(Math.sin(L.az * G) * cl, Math.sin(L.el * G), Math.cos(L.az * G) * cl);
      sol.target.position.set(0, 4, -8);
      // lâmpada mais perto = sombra maior; o facho abre para cobrir o mesmo pedaço de parede
      sol.position.copy(sol.target.position).addScaledVector(dir, L.raio);
      sol.angle = Math.atan((60.6 * L.cone) / L.raio);
      sol.shadow.camera.near = Math.max(6, L.raio - 80);
      sol.shadow.camera.far = L.raio + 120;
      sol.updateMatrixWorld();
      sol.target.updateMatrixWorld();
      sol.shadow.updateMatrices(sol);
      const M = s.mira;
      v.set(M.x, M.y, M.z).applyMatrix4(sol.shadow.matrix);
      gobo.janela(L, (v.x - 0.5) * 2, (v.y - 0.5) * 2, M.r, M.f);
      sol.color.setRGB(...L.cor);
      sol.intensity = 5.2 * L.int;
      jan.position.copy(sol.target.position).addScaledVector(dir, 70);
      jan.lookAt(sol.target.position);
      jan.color.setRGB(...L.cor);
      jan.intensity = 3.4 * L.int * Math.min(1, L.abre * 1.4);
    }
    if (modoAnt !== escuro) { modoAnt = escuro; sol.shadow.camera.updateProjectionMatrix(); chaveSombra = ""; }
    sol.target.updateMatrixWorld();

    const p = s.parede.a, forca = escuro ? F.f * 0.35 : L.int;
    ceu.color.setRGB(...s.ceu.cor);
    // o chão devolve a cor da parede para tudo que olha para baixo
    ceu.groundColor.setRGB(p[0] * L.cor[0] * forca * 0.9 + 0.02, p[1] * L.cor[1] * forca * 0.9 + 0.02, p[2] * L.cor[2] * forca * 0.9 + 0.02);
    ceu.intensity = s.ceu.int * 3;
    cena.environment = ambiente(p, escuro || L.int < 0.3 ? 1 : 0);
    cena.environmentIntensity = escuro ? 0.5 : 0.14 + 0.9 * Math.min(1.6, L.int);

    const us = set.u;
    us.uInv.value.copy(obj.no.matrixWorld).invert();
    us.uObjS.value = o.abre * 6 + (o.some > 0.5 ? 999 : 0) + Math.max(0, o.y - 40);
    us.uA.value.setRGB(...p);
    us.uB.value.setRGB(...s.parede.b);
    us.uChao.value.setRGB(...s.chao);
    us.uTinta.value = us.tLetra.value ? s.parede.tinta : 0;
    us.uSeg.value.setRGB(p[0] * L.cor[0], p[1] * L.cor[1], p[2] * L.cor[2]).multiplyScalar(escuro ? 0 : L.int);
    us.uRecP.value.set(5.35, 2.15, 0.35).applyMatrix4(obj.no.matrixWorld);
    us.uRecC.value.setRGB(1, 0.05, 0.02).multiplyScalar(s.rec * 26);

    // gravação rasa: de frente a luz preenche o sulco e o nome some; rasante, ele salta
    const rasa = 1 - Math.max(0, v.copy(obj.gravadoN).transformDirection(obj.no.matrixWorld).dot(dir));
    obj.gravado.material.uniformes.uFundo.value = 0.05 + 1.5 * T.MathUtils.smoothstep(rasa, 0.12, 0.78);

    vidro.atualizar(s, dir, jan, cam, escuro);

    // a sombra só é refeita quando alguma coisa que faz sombra mudou de lugar
    const chave = [escuro ? projE.az + projE.d + sol.angle * 99 : L.az + L.raio, L.el, o.yaw, o.pitch, o.roll, o.x, o.y, o.z, o.abre, o.tomba, o.tx, o.apoio, o.some, s.anel, s.iris, s.tubo.f, s.tubo.x, s.tubo.z, s.tubo.yaw, s.tubo.k, set.versao]
      .map((x) => x.toFixed(2)).join();
    if (chave !== chaveSombra) { chaveSombra = chave; gl.shadowMap.needsUpdate = true; }
  }

  function render(t = 0) {
    comum.uTempo.value = t;
    aplicar();
    if (tubo.no.visible) {
      sol.updateMatrixWorld();
      sol.shadow.updateMatrices(sol);
      tubo.mirar(sol.shadow.matrix);
    }
    gl.info.reset();
    pos.render(cena, cam, s, t);
  }

  /** onde um ponto da câmera (em cm, no espaço de um grupo) cai na tela, em px */
  function naTela(x, y, z, grupo) {
    v2.set(x, y, z).applyMatrix4(grupo ? obj.grupos[grupo].matrixWorld : obj.no.matrixWorld).project(cam);
    return { x: (v2.x * 0.5 + 0.5) * W, y: (0.5 - v2.y * 0.5) * H, atras: v2.z > 1 };
  }

  /** o mesmo ponto, em centímetros no set */
  function noMundo(x, y, z, grupo) {
    return v2.set(x, y, z).applyMatrix4(grupo ? obj.grupos[grupo].matrixWorld : obj.no.matrixWorld);
  }

  const carregador = new T.TextureLoader();
  return {
    gl, cena, cam, medida, obj, pos, gobo, set, tela, tubo, naTela, noMundo, pintar, qualidade: qual,
    render(t) { render(t); },
    leve(v) { pos.leve(v); },
    get estado() { return s; },
    /** usa este objeto como estado (o roteiro escreve direto nele) */
    ligar(e) { s = e; projE = e.olho; },
    posicionar() { pecas(); obj.no.updateMatrixWorld(true); },
    quadro(url, ok) {
      const t = carregador.load(url, ok);
      t.colorSpace = T.NoColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter;
      return t;
    },
    video(v) {
      const t = new T.VideoTexture(v);
      t.colorSpace = T.NoColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter;
      return t;
    },
    /** o filme andou? A textura só muda de versão em quadro novo; onde o navegador não avisa, vale o relógio */
    novoQuadro(f) { const n = f.v.requestVideoFrameCallback ? f.tv.version : f.v.currentTime, m = n !== f.tAnt; f.tAnt = n; return m; },
    /** o circuito, que só aparece com a câmera aberta */
    async circuito() { comum.tPlaca.value = textura(await imagem(base + "placa.webp"), { aniso }); gl.initTexture(comum.tPlaca.value); },
    /** monta os programas e sobe as texturas antes do primeiro quadro, em pedaços, com a foto ainda à vista */
    async preparar() {
      const folga = () => new Promise((ok) => setTimeout(ok));
      set.montar([]);
      aplicar();
      await folga();
      gl.setRenderTarget(pos.rtA); // com o alvo de verdade: sem ele, os programas seriam refeitos no primeiro quadro
      const p = gl.compileAsync(cena, cam);
      gl.setRenderTarget(null);
      const tx = new Set();
      cena.traverse((m) => { for (const M of [m.material].flat()) if (M) for (const k in M) if (M[k]?.isTexture) tx.add(M[k]); });
      for (const c of [comum, set.u, vidro.comum]) for (const k in c) if (c[k]?.value?.isTexture) tx.add(c[k].value);
      for (const t of tx) if (!t.isRenderTargetTexture && t.image) { gl.initTexture(t); await folga(); }
      pos.preparar();
      await p;
    },
    /** deixa prontas as coisas que travariam o corte: reflexos, tinta, programas */
    aquecer(e, tex, desfoque) {
      ambiente(e.parede.a, e.filme.f > 0.001 || e.sol.int < 0.3 ? 1 : 0);
      if (tex) gl.initTexture(tex);
      if (e.tubo.f > 0.5) gl.initTexture(tubo.preparar());
      if (desfoque) pos.preparar(true);
    },
    /** pose de onde o projetor joga o filme */
    projetor(e) { projE = e; },
    /** fixa a frase pintada a partir da pose `e` */
    fixar(p, e) { set.fixar(p, posar(projCam, e), W, H); },
    get info() { return gl.info; },
    get tamanho() { return [W, H, dpr]; },
  };
}

/** junta o modelo: aplica os materiais por nome e devolve as peças móveis */
function montar(raiz) {
  const no = new T.Group();
  const grupos = {}, malhas = {}, cacheM = {};
  raiz.updateMatrixWorld(true);
  const lista = [];
  raiz.traverse((m) => m.isMesh && lista.push(m));
  // o exportador às vezes numera nomes repetidos ("parasol.001"): tira o número antes de comparar
  const limpo = (n) => n.replace(/[._]?\d+$/, "");
  const nomeGrupo = (m) => {
    for (let p = m.parent; p; p = p.parent) if (limpo(p.name) in ABRE) return limpo(p.name);
    const pre = m.name.split("__")[0];
    return pre in ABRE ? pre : "frente";
  };
  for (const g in ABRE) { grupos[g] = new T.Group(); grupos[g].name = g; no.add(grupos[g]); }
  const v = new T.Vector3();
  for (const m of lista) {
    const g = nomeGrupo(m);
    // posição de volta a centímetros de verdade: os materiais medem a textura por ela
    const p = m.geometry.attributes.position, N = p.count, f = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); f[i * 3] = v.x; f[i * 3 + 1] = v.y; f[i * 3 + 2] = v.z; }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(f, 3));
    if (m.name.startsWith("vidro")) {
      // vidro: a normal quantizada quebraria o reflexo; a calota é ajustada e a normal sai da conta
      let sr = 0, sz = 0, srr = 0, srz = 0;
      for (let i = 0; i < N; i++) { const r = f[i * 3] ** 2 + f[i * 3 + 1] ** 2, z = f[i * 3 + 2]; sr += r; sz += z; srr += r * r; srz += r * z; }
      const b = (N * srz - sr * sz) / (N * srr - sr * sr), fl = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { v.set(-2 * b * f[i * 3], -2 * b * f[i * 3 + 1], 1).normalize(); fl.set([v.x, v.y, v.z], i * 3); }
      geo.setAttribute("normal", new T.BufferAttribute(fl, 3));
    } else {
      const nn = m.geometry.attributes.normal, nf = new Int8Array(N * 4), nm = new T.Matrix3().getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < N; i++) {
        v.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize();
        nf[i * 4] = Math.round(v.x * 127); nf[i * 4 + 1] = Math.round(v.y * 127); nf[i * 4 + 2] = Math.round(v.z * 127);
      }
      geo.setAttribute("normal", new T.BufferAttribute(nf, 4, true));
    }
    const uv = m.geometry.attributes.uv;
    if (uv) {
      const uf = new Float32Array(N * 2);
      for (let i = 0; i < N; i++) { uf[i * 2] = uv.getX(i); uf[i * 2 + 1] = uv.getY(i); }
      geo.setAttribute("uv", new T.BufferAttribute(uf, 2));
    }
    geo.setIndex(m.geometry.index);
    geo.computeBoundingSphere();
    m.geometry.dispose();
    const nome = m.name.includes("__") ? m.name.replace(/_\d+$/, "") : m.name;
    const nv = new T.Mesh(geo);
    nv.name = nome;
    nv.castShadow = nv.receiveShadow = true;
    const pt = nome.match(/^([a-z]+)__([a-z_]+?)(__f)?$/);
    if (pt) {
      nv.material = cacheM[nome] || (cacheM[nome] = material(pt[2], pt[1], !!pt[3]));
      if (pt[3]) nv.castShadow = false;
    } else if (nome.startsWith("iris_")) nv.material = cacheM.iris || (cacheM.iris = material("iris", "diafragma", false));
    else nv.castShadow = false;
    malhas[nome] = nv;
    grupos[g].add(nv);
  }
  // íris: cada lâmina volta a girar no próprio pino
  const laminas = [];
  for (const n in malhas) {
    const k = /^iris_(\d\d)/.exec(n)?.[1];
    if (k === undefined) continue;
    const m = malhas[n], a = (TAU * +k) / 11, px = 2.74 * Math.cos(a), py = 2.74 * Math.sin(a), pz = 3.14;
    m.geometry.translate(-px, -py, -pz);
    m.position.set(px, py, pz);
    laminas.push(m);
  }
  return {
    no, grupos, malhas, laminas, extrasAnel: [],
    anel(g) {
      const r = -g * G;
      if (malhas.foco__borracha) malhas.foco__borracha.rotation.z = r;
      for (const e of this.extrasAnel) e.rotation.z = r;
    },
    iris(f) { for (const l of laminas) l.rotation.z = -f * 0.62; },
    rec(f) { for (const n of ["frente__luz_rec", "tampa__luz_rec"]) if (malhas[n]) malhas[n].material.emissiveIntensity = 0.05 + 9 * f; },
  };
}

/** o recorte da luz: janela, cobogó ou filme, numa telinha redesenhada só quando muda */
function criarGobo(gl, tJan, qual) {
  const lado = qual > 1 ? 1536 : 768;
  const rt = new T.WebGLRenderTarget(lado, lado, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, colorSpace: T.NoColorSpace });
  const u = { tJan: { value: tJan }, uAbre: { value: 1 }, uTipo: { value: 0 }, uPos: { value: new T.Vector3(0, 0, 1) }, tFilme: { value: null }, tFilme2: { value: null }, uK: { value: 0 }, uFilme: { value: 0 }, uQ: { value: new T.Vector4(0, 0, 1, 1) }, uMira: { value: new T.Vector4(0, 0, 0.2, 0) } };
  const mat = new T.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D tJan, tFilme, tFilme2; uniform float uAbre, uFilme, uTipo, uK; uniform vec3 uPos; uniform vec4 uQ, uMira;
      float cobogo(vec2 p) {
        // tijolo vazado: uma folha de quatro pontas em cada peça, com moldura
        vec2 c = fract(p) - .5; float r = .5;
        float a = length(c - vec2(-.5, -.5)), b = length(c - vec2(.5, .5));
        float d1 = max(length(c - vec2(-.36, -.36)) - .74, length(c - vec2(.36, .36)) - .74);
        float d2 = max(length(c - vec2(.36, -.36)) - .74, length(c - vec2(-.36, .36)) - .74);
        float m = max(abs(c.x), abs(c.y)) - .455;
        float vao = min(max(d1, m), max(d2, m));
        return smoothstep(.022, -.022, vao);
      }
      void main() {
        vec2 p = (vUv - .5) * 2.;
        if (uFilme > .5) {
          vec2 q = (p - uQ.xy) / uQ.zw * .5 + .5, e = fwidth(q) * 1.2;
          vec2 f = smoothstep(vec2(0.), e, q) * smoothstep(vec2(1.), 1. - e, q);
          vec3 c = texture2D(tFilme, clamp(q, 0., 1.)).rgb;
          if (uK > .001) c = mix(c, texture2D(tFilme2, clamp(q, 0., 1.)).rgb, uK);
          c = pow(c, vec3(2.2));
          gl_FragColor = vec4(c * f.x * f.y, 1.); return;
        }
        vec2 q = (p - uPos.xy) / uPos.z * .5 + .5;
        vec2 f = smoothstep(vec2(-.02), vec2(.06), q) * smoothstep(vec2(1.02), vec2(.94), q);
        float l = smoothstep(.10, .86, texture2D(tJan, clamp(q, .002, .998)).r);
        l = mix(l, .04, 1. - f.x * f.y);
        if (uTipo > .001) l = mix(l, cobogo((p - uPos.xy) / uPos.z * 4.), uTipo);
        // veneziana: fecha em lâminas
        float y = fract(q.y * 13.), ab = clamp(uAbre * 1.25, 0., 1.);
        float lam = smoothstep(.5 * ab + .05, .5 * ab - .05, abs(y - .5));
        l *= mix(lam, 1., smoothstep(.86, 1., uAbre)) * step(.001, uAbre);
        // canhão seguidor: a mesma luz fecha num círculo em volta de uma peça só
        l = mix(l, mix(.035, 1.3, 1. - smoothstep(uMira.z * .72, uMira.z * 1.3, length(p - uMira.xy))), uMira.w);
        gl_FragColor = vec4(vec3(l), 1.);
      }`,
  });
  const tri = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  tri.frustumCulled = false;
  const c = new T.Scene(), k = new T.Camera();
  c.add(tri);
  let chave = "";
  const desenhar = (n) => {
    if (n === chave) return;
    chave = n;
    const a = gl.getRenderTarget();
    gl.setRenderTarget(rt); gl.render(c, k); gl.setRenderTarget(a);
  };
  return {
    rt, u,
    /** o quadro do vídeo andou: a telinha precisa ser refeita */
    sujar() { chave = ""; },
    janela(L, mx, my, mr, mf) {
      u.uFilme.value = 0; u.uAbre.value = L.abre; u.uTipo.value = L.tipo; u.uPos.value.set(L.gx, L.gy, L.gs);
      u.uMira.value.set(mx, my, mr, mf);
      desenhar("j" + [L.abre, L.gx, L.gy, L.gs, L.tipo, ...(mf > 0.001 ? [mx, my, mr, mf] : [])].map((x) => x.toFixed(3)).join());
    },
    filme(x, y, w, h, k) {
      u.uFilme.value = 1; u.uQ.value.set(x, y, w, h); u.uK.value = k;
      desenhar("f" + [x, y, w, h, k].map((x) => x.toFixed(4)).join() + (u.tFilme.value ? u.tFilme.value.id : 0));
    },
  };
}

/** a sala que o metal reflete */
function sala(cor, noite) {
  const c = new T.Scene();
  const B = (k, x, y, z, sx, sy, sz) => {
    const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), new T.MeshBasicMaterial({ color: new T.Color(...k) }));
    m.position.set(x, y, z);
    c.add(m);
  };
  const n = noite ? 0.12 : 1, p = cor.map((x) => (x * 1.4 + 0.03) * n);
  c.background = new T.Color(0.02 * n, 0.018 * n, 0.02 * n);
  B(p, 0, 10, -60, 300, 120, 2); // parede
  B(p.map((x) => x * 0.55), 0, -30, 0, 300, 2, 200); // mesa
  B([0.16 * n, 0.17 * n, 0.2 * n], 0, 90, 0, 300, 2, 300); // teto
  B([5.4 * n, 5.2 * n, 4.8 * n], 90, 46, 40, 2, 52, 40); // janela
  B([0.5 * n, 0.6 * n, 0.85 * n], -100, 20, 50, 2, 90, 30); // o frio do outro lado
  return c;
}
