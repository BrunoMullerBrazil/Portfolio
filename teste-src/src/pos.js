// Laboratório: foco, halo no filme, curva e grão. Tudo em dois passes baratos.
import * as T from "three";

const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

export function criarPos(gl, qual) {
  const meio = T.HalfFloatType;
  const rtA = new T.WebGLRenderTarget(4, 4, { type: meio, samples: qual > 0 ? 4 : 2, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
  const rtB = new T.WebGLRenderTarget(4, 4, { type: meio, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const rtC = new T.WebGLRenderTarget(4, 4, { type: meio, depthBuffer: false });
  const u = {
    tA: { value: rtA.texture }, tD: { value: rtA.depthTexture }, tB: { value: rtB.texture }, tC: { value: rtC.texture },
    uT: { value: new T.Vector2() }, uNF: { value: new T.Vector2() }, uFoco: { value: new T.Vector2() }, uExp: { value: 1 },
    uTempo: { value: 0 }, uHalo: { value: 1 }, uGrao: { value: 1 }, uVin: { value: 1 }, uRaio: { value: 12 },
  };
  const COC = /* glsl */ `
    uniform sampler2D tD; uniform vec2 uNF, uFoco;
    float dist(vec2 p) { float z = texture2D(tD, p).r; return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }
    float coc(vec2 p) { float d = dist(p); return clamp((d - uFoco.x) / d * uFoco.y, -1., 1.); }`;
  const faz = (fs, extra = {}) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, ...extra });
  // metade do tamanho, com o quanto cada ponto está fora de foco no alfa
  const mB = faz(/* glsl */ `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uT; ${COC}
    void main() { vec2 e = .5 / uT; vec3 c = texture2D(tA, vUv + e * vec2(-1.,-1.)).rgb + texture2D(tA, vUv + e * vec2(1.,-1.)).rgb + texture2D(tA, vUv + e * vec2(-1.,1.)).rgb + texture2D(tA, vUv + e).rgb; gl_FragColor = vec4(min(c * .25, vec3(24.)), coc(vUv)); }`);
  const N = qual > 1 ? 30 : 16;
  const mC = faz(/* glsl */ `varying vec2 vUv; uniform sampler2D tB; uniform vec2 uT; uniform float uRaio;
    void main() {
      vec4 c0 = textureLod(tB, vUv, 0.); vec3 s = c0.rgb; float w = 1., a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
      for (int i = 0; i < ${N}; i++) {
        float r = sqrt((float(i) + .5) / ${N}.) ; a += 2.39996323;
        vec2 o = vec2(cos(a), sin(a)) * r * uRaio / uT;
        vec4 c = textureLod(tB, vUv + o, 0.);
        // o fundo não vaza sobre o que está em foco na frente
        float cc = c.a > c0.a ? min(abs(c.a), abs(c0.a) * 1.6 + .02) : abs(c.a);
        float k = smoothstep(r - .12, r + .12, cc);
        s += c.rgb * k; w += k;
      }
      gl_FragColor = vec4(s / w, 1.);
    }`);
  const mF = faz(/* glsl */ `varying vec2 vUv; uniform sampler2D tA, tB, tC; uniform vec2 uT; uniform float uExp, uTempo, uHalo, uGrao, uVin; ${COC}
    vec3 cub(float l) { // bicúbica em 4 leituras: o halo não fica quadriculado
      vec2 ts = vec2(textureSize(tB, int(l))), st = vUv * ts - .5, i = floor(st), f = st - i;
      vec2 w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f*f*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f*f*(-.5+.5*f);
      vec2 b0 = (1.-f)*(1.-f)*(1.-f)/6., b1 = (4.-6.*f*f+3.*f*f*f)/6., b2 = (1.+3.*f+3.*f*f-3.*f*f*f)/6., b3 = f*f*f/6.;
      vec2 g0 = b0+b1, g1 = b2+b3, h0 = b1/g0-1.+i+.5, h1 = b3/g1+1.+i+.5;
      return (textureLod(tB, vec2(h0.x,h0.y)/ts, l).rgb*g0.x + textureLod(tB, vec2(h1.x,h0.y)/ts, l).rgb*g1.x)*g0.y
           + (textureLod(tB, vec2(h0.x,h1.y)/ts, l).rgb*g0.x + textureLod(tB, vec2(h1.x,h1.y)/ts, l).rgb*g1.x)*g1.y;
    }
    vec3 curva(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    float ruido(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec3 c = texture2D(tA, vUv).rgb;
      if (uFoco.y > .001) { float k = abs(coc(vUv)); vec2 e = .75 / uT; vec3 b = (texture2D(tC, vUv + e).rgb + texture2D(tC, vUv - e).rgb + texture2D(tC, vUv + vec2(e.x, -e.y)).rgb + texture2D(tC, vUv + vec2(-e.x, e.y)).rgb) * .25; c = mix(c, b, smoothstep(.02, .14, k)); }
      if (uHalo > .001) {
        vec3 h1 = max(cub(2.) - .9, 0.), h2 = max(cub(4.) - .7, 0.), h3 = max(cub(6.) - .5, 0.);
        c += (h1 * vec3(.10, .05, .035) + h2 * vec3(.11, .040, .022) + h3 * vec3(.07, .028, .018)) * uHalo;
      }
      vec2 q = vUv - .5; float v = 1. - uVin * .42 * smoothstep(.25, .95, length(q * vec2(1., .92)) * 1.25);
      c *= uExp * v;
      // cor saturada segura a saturação no brilho em vez de lavar
      float l = dot(c, vec3(.2126, .7152, .0722));
      vec3 a = curva(c), b = c * (curva(vec3(l)).r / max(l, 1e-4));
      c = mix(a, clamp(b, 0., 1.), .22);
      c = pow(c, vec3(1. / 2.2));
      float g = ruido(gl_FragCoord.xy + fract(uTempo * 7.13) * 911.) - .5, g2 = ruido(floor(gl_FragCoord.xy * .5) + fract(uTempo * 3.7) * 517.) - .5;
      c += (g * .030 + g2 * .022) * uGrao * (1.15 - dot(c, vec3(.33)));
      gl_FragColor = vec4(c, 1.);
    }`);
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), mF);
  q.frustumCulled = false;
  const cq = new T.Scene(), ck = new T.Camera();
  cq.add(q);
  const passe = (m, alvo) => { q.material = m; gl.setRenderTarget(alvo); gl.render(cq, ck); };
  let leve = false;
  return {
    u, rtA,
    /** aparelho lento: fica só o passe final, sem desfoque, sem halo e sem amostras extras no serrilhado */
    leve(v) {
      v = !!v;
      if (v === leve) return;
      leve = v;
      rtA.dispose();
      rtA.samples = v ? 0 : qual > 0 ? 4 : 2;
      u.uHalo.value = v ? 0 : 1;
    },
    /** monta os programas antes da hora; o do desfoque só quando um capítulo vai usar */
    preparar(desfoque) {
      for (const [m, alvo] of desfoque ? [[mC, rtC]] : [[mB, rtB], [mF, null]]) { q.material = m; gl.setRenderTarget(alvo); gl.compile(cq, ck); }
      gl.setRenderTarget(null);
    },
    medida(w, h) {
      rtA.setSize(w, h);
      const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1);
      rtB.setSize(a, b); rtC.setSize(a, b);
      u.uT.value.set(a, b);
      u.uRaio.value = b * 0.03;
    },
    render(cena, cam, s, t) {
      u.uNF.value.set(cam.near, cam.far);
      const f = leve ? 0 : s.foco.f;
      u.uFoco.value.set(s.olho.d - s.foco.d, f); // foco.d: quanto antes do alvo está o plano nítido
      u.uExp.value = s.exp;
      u.uTempo.value = t;
      u.uGrao.value = s.grao;
      rtA.resolveDepthBuffer = f > 0.001; // a profundidade só é lida para desfocar
      gl.setRenderTarget(rtA);
      gl.clear();
      gl.render(cena, cam);
      if (!leve) passe(mB, rtB);
      if (f > 0.001) passe(mC, rtC);
      passe(mF, null);
    },
  };
}
