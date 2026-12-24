/*
 * A chegada do vídeo na home. O corvo puxa o card por uma corda, para no
 * ponto certo, o card desliza para baixo dos pés dele e cresce, empurrando-o
 * para cima. Termina exatamente na pose de repouso do Hero: card no lugar e
 * corvo em pé na borda.
 *
 * Função pura do tempo: quem chama desenha o quadro.
 */
export type Box = { cx: number; top: number; w: number; h: number; r: number };
export type ArrivalFrame = {
  card: Box;
  crow: { x: number; feet: number; squash: number; walking: boolean };
  rope: { x0: number; y0: number; x1: number; y1: number } | null;
};

const T_SHRINK = 0.62; // tela cheia → card baixo, já amarrado ao corvo
const T_WALK = 0.2;
const T_STOP = 1.5; // ele para; o card vem no embalo
const T_SLIDE = 0.3;
const T_GROW = T_STOP + 0.36;
const GROW = 0.6;
const T_TOSS = T_GROW + 0.36; // no fim da subida ele se solta um pouco e cai em pé
const TOSS = 0.3;
export const ARRIVAL_END = T_TOSS + TOSS;
export const ARRIVAL_SITE = 0.3; // textos e menu entram

const STEP = 0.045; // um quadro da caminhada

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const span = (t: number, a: number, d: number) => clamp01((t - a) / d);
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - 4 * (1 - x) ** 3);
const outCubic = (x: number) => 1 - (1 - x) ** 3;
const outBack = (x: number) => 1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2;

export function arrivalFrame(t: number, rest: Box, vw: number, vh: number, crowW: number): ArrivalFrame {
  const floor = rest.top + rest.h;
  const low = Math.max(44, rest.h * 0.2); // altura do card enquanto é puxado
  const gap = crowW * 0.5; // corda
  const stopX = rest.cx + rest.w / 2 - crowW / 2 - 6;
  const behind = (x: number) => x - crowW / 2 - gap - rest.w / 2;
  // na tela estreita ele anda menos, para o card não nascer fora dela
  const run = Math.min(crowW * 3.1, Math.max(crowW, behind(stopX) - rest.w / 2 - 12 + rest.w * 0.25));

  // anda em passos, no compasso do desenho, e freia no último trecho
  const u = span(Math.floor(t / STEP) * STEP, T_WALK, T_STOP - T_WALK);
  const x = stopX - run * (1 - (u + 0.12 * Math.sin(Math.PI * u) * u));
  const walking = t < T_STOP;

  const slide = outCubic(span(t, T_STOP - STEP, T_SLIDE));
  const cx = lerp(behind(x), rest.cx, slide);
  const h = t < T_GROW ? low : lerp(low, rest.h, outBack(span(t, T_GROW, GROW)));
  let card: Box = { cx, top: floor - h, w: rest.w, h, r: lerp(12, rest.r, span(t, T_GROW, GROW)) };
  if (t < T_SHRINK) {
    const e = inOut(span(t, 0, T_SHRINK));
    const top = lerp(0, card.top, e);
    card = { cx: lerp(vw / 2, card.cx, e), top, w: lerp(vw, card.w, e), h: lerp(vh, floor, e) - top, r: card.r * e };
  }

  // pulo para cima do card que chega
  const j = span(t, T_STOP, T_SLIDE);
  const hop = walking ? 0 : low * outCubic(clamp01(j * 1.7)) + low * 0.9 * 4 * j * (1 - j) * 0.5;
  let feet = t < T_GROW ? floor - hop : card.top;
  const q = span(t, T_TOSS, TOSS);
  feet -= crowW * 0.2 * 4 * q * (1 - q);
  // amassa ao pousar, na arrancada da subida e na queda final
  const dip = (a: number, d: number, k: number) => k * Math.sin(Math.PI * span(t, a, d));
  const squash = 1 - dip(T_STOP + T_SLIDE - 0.04, 0.14, 0.12) - dip(T_GROW + 0.02, 0.24, 0.16) + dip(T_TOSS, TOSS * 0.6, 0.06);

  const rope =
    slide > 0.35
      ? null
      : { x0: card.cx + card.w / 2, y0: floor - low * 0.5, x1: x - crowW * 0.36, y1: floor - crowW * 0.36 };
  return { card, crow: { x, feet, squash, walking }, rope };
}
