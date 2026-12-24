// Tudo o que o roteiro pode mexer. Ângulos em graus, distâncias em centímetros.
export const estadoBase = () => ({
  olho: { x: 0, y: 4, z: 0, d: 62, az: 0, el: 6, fov: 26, giro: 0, dx: 0, dy: 0 },
  obj: { x: 0, y: 0, z: 0, yaw: -36, pitch: 0, roll: 0, apoio: 1, abre: 0, tomba: 0, tx: 0, ty: 0, tz: 0, some: 0 },
  sol: { az: 60, el: 36, cor: [1, 0.82, 0.62], int: 1.5, abre: 1, tipo: 0, gx: 0, gy: 0.05, gs: 0.55, raio: 150, cone: 1 },
  mira: { x: 0, y: 8, z: 0, r: 0.2, f: 0 },
  ceu: { cor: [0.55, 0.62, 0.8], int: 0.07 },
  filme: { f: 0, x: 0.5, y: 0.5, w: 0.8, prop: 1.7778, zoom: 1, k: 0 },
  tubo: { f: 0, x: 0, z: 0, yaw: 0, k: 0 },
  iris: 0,
  anel: 0,
  rec: 1,
  foco: { d: 0, f: 0 },
  exp: 1,
  grao: 1,
  parede: { a: [0.62, 0.085, 0.03], b: [0.86, 0.66, 0.46], tinta: 0 },
  chao: [0.55, 0.07, 0.026],
});

/** junta b sobre a, criando objetos novos (a não é alterado) */
export function junta(a, b) {
  if (!b) return a;
  const o = { ...a };
  for (const k in b) o[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) ? junta(a[k] || {}, b[k]) : b[k];
  return o;
}
export const copia = (o) => (Array.isArray(o) ? o.slice() : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, copia(v)])) : o);

/** escreve em `o` o ponto entre a e b */
export function mistura(o, a, b, t) {
  for (const k in a) {
    const x = a[k];
    if (typeof x === "object") mistura(o[k], x, b[k], t);
    else o[k] = x === b[k] ? x : x + (b[k] - x) * t;
  }
}
