// Vidro da lente: não refrata nada, só reflete a janela (com os caixilhos) e
// tinge cada reflexo com a cor do tratamento daquele elemento.
import * as T from "three";

// cor do reflexo de cada superfície, de frente para trás
const TRATO = {
  vidro_1: [0.62, 0.30, 1.0, 0.9], vidro_1b: [1.0, 0.42, 0.16, 0.5], vidro_2: [0.18, 0.95, 0.62, 0.55],
  vidro_2b: [0.95, 0.22, 0.55, 0.42], vidro_3: [0.30, 0.55, 1.0, 0.35], vidro_3b: [1.0, 0.7, 0.2, 0.3],
};

export function criarVidro(obj) {
  const comum = {
    uJan: { value: new T.Matrix4() }, uReb: { value: new T.Matrix4() }, uRebF: { value: 1 }, uJanT: { value: new T.Vector2(30, 40) }, uCorJ: { value: new T.Color() }, uIntJ: { value: 1 },
    uCeu: { value: new T.Color() }, uPar: { value: new T.Color() }, uAbre: { value: 1 },
    uSol: { value: new T.Vector3(0, 1, 0) },
  };
  const lista = [];
  for (const nome in TRATO) {
    const m = obj.malhas[nome];
    if (!m) continue;
    const t = TRATO[nome];
    m.material = new T.ShaderMaterial({
      uniforms: { ...comum, uTrato: { value: new T.Vector4(...t) }, uFrente: { value: nome === "vidro_1" ? 1 : 0 } },
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vN, vW;
        void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vN, vW; uniform mat4 uJan, uReb; uniform float uRebF; uniform vec2 uJanT; uniform vec3 uCorJ, uCeu, uPar; uniform float uIntJ, uFrente, uAbre; uniform vec4 uTrato;
        // a janela vista no espelho do vidro: interseção com o plano dela
        float espelho(mat4 m, vec3 R, float tam) {
          vec3 o = (m * vec4(vW, 1.)).xyz, d = (m * vec4(R, 0.)).xyz;
          float t = -o.z / d.z; vec2 p = (o + d * t).xy / (uJanT * tam);
          float dentro = step(0., t) * smoothstep(1.05, .97, abs(p.x)) * smoothstep(1.05, .97, abs(p.y)) * (.45 + .55 * smoothstep(-1., .9, p.y));
          vec2 c = abs(fract((p * .5 + .5) * vec2(3., 2.)) - .5);
          return dentro * (.06 + .94 * smoothstep(.485, .455, c.x) * smoothstep(.488, .462, c.y));
        }
        void main() {
          vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
          if (dot(N, V) < 0.) N = -N;
          vec3 R = reflect(-V, N);
          float f = pow(1. - max(dot(N, V), 0.), 5.);
          float F = .045 + .955 * f;
          float J = max(espelho(uJan, R, 1.), espelho(uReb, R, uTrato.w > .5 ? .62 : .44) * uRebF) * uAbre;
          // o resto da sala, bem fraco
          vec3 sala = mix(uPar * .5, uCeu, smoothstep(-.3, .7, R.y));
          vec3 cor = uTrato.rgb * uTrato.w * J * uCorJ * uIntJ;
          cor += sala * F * .5 * mix(1., .35, 1. - uFrente);
          cor += uCorJ * J * f * uIntJ * .6 * uFrente;
          float a = uFrente * (.05 + f * .55);
          gl_FragColor = vec4(cor, a);
        }`,
    });
    m.renderOrder = 10 - lista.length;
    m.castShadow = m.receiveShadow = false;
    lista.push(m);
  }
  const eixo = new T.Vector3(), olhar = new T.Vector3(), n = new T.Vector3(), c = new T.Vector3(), up = new T.Vector3(0, 1, 0), lado = new T.Vector3(), m = new T.Matrix4();
  return {
    comum,
    atualizar(s, dir, jan, cam, escuro) {
      // onde pôr o rebatedor: no reflexo de quem olha, num ponto alto do vidro, do lado do sol
      const no = obj.grupos.frontal;
      no.updateWorldMatrix(true, false);
      eixo.set(0, 0, 1).transformDirection(no.matrixWorld);
      c.set(0, 0, 9).applyMatrix4(no.matrixWorld);
      olhar.copy(cam.position).sub(c).normalize();
      lado.crossVectors(up, eixo).normalize();
      n.copy(eixo).addScaledVector(up, 0.17).addScaledVector(lado, 0.12 * Math.sign(dir.dot(lado) || 1)).normalize();
      const f = olhar.dot(n);
      const r = n.multiplyScalar(2 * f).sub(olhar).normalize();
      const pos = c.clone().addScaledVector(r, 85);
      m.lookAt(pos, c, up).setPosition(pos);
      comum.uReb.value.copy(m).invert();
      comum.uRebF.value = 0.55 * Math.max(0, Math.min(1, (olhar.dot(eixo) - 0.1) * 4));
      jan.updateMatrixWorld();
      comum.uJan.value.copy(jan.matrixWorld).invert();
      comum.uJanT.value.set(jan.width / 2, jan.height / 2);
      escuro ? comum.uCorJ.value.setRGB(0.8, 0.9, 1) : comum.uCorJ.value.setRGB(...s.sol.cor);
      comum.uIntJ.value = escuro ? 0.55 * s.filme.f : 1.9 * Math.min(1.5, s.sol.int);
      comum.uAbre.value = escuro ? 1 : Math.min(1, s.sol.abre * 1.4);
      comum.uSol.value.copy(dir);
      comum.uCeu.value.setRGB(...s.ceu.cor).multiplyScalar(0.25 * s.ceu.int * 6);
      const p = s.parede.a, k = escuro ? s.filme.f * 0.25 : s.sol.int * 0.8;
      comum.uPar.value.setRGB(p[0] * k, p[1] * k, p[2] * k);
    },
  };
}

/** o sensor: preto quando se olha de frente, arco-íris quando a luz pega de lado */
export function sensor(comum) {
  return new T.ShaderMaterial({
    uniforms: comum,
    vertexShader: "varying vec3 vN, vW; varying vec2 vU; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vU = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      varying vec3 vN, vW; varying vec2 vU; uniform vec3 uSol, uCorJ, uCeu; uniform float uIntJ;
      void main() {
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
        vec3 H = normalize(V + normalize(uSol));
        // rede de difração: a cor depende do ângulo entre olho, sol e a grade de pixels
        float t = dot(H, vec3(1., .35, 0.)) * 3.4 + (vU.x - .5) * .5 + (vU.y - .5) * .22;
        vec3 esp = clamp(1. - abs(fract(t + vec3(0., .33, .66)) * 2. - 1.) * 1.7 + .35, 0., 1.);
        float f = pow(max(dot(N, H), 0.), 3.), fr = pow(1. - max(dot(N, V), 0.), 4.);
        vec3 c = vec3(.010, .011, .016) + esp * esp * f * .42 * uCorJ * uIntJ + (uCeu + .02) * (.05 + fr);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
}
