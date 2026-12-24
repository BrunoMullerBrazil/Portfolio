/*
 * A chegada do vídeo na home. O corvo entra pela esquerda puxando o card por
 * uma corda, para no ponto certo, o card desliza para baixo dos pés dele e
 * cresce, empurrando-o para cima. Termina exatamente na pose de repouso do
 * Hero: card no lugar e corvo em pé na borda.
 *
 * Função pura do tempo: quem chama desenha o quadro.
 */
export type Box = { cx: number; top: number; w: number; h: number; r: number };
export type ArrivalFrame = {
  card: Box;
  crow: { x: number; feet: number; squash: number; walking: boolean };
  rope: { x0: number; y0: number; x1: number; y1: number } | null;
  done: boolean;
};

const PACE = 620; // px/s: a caminhada dura conforme a largura da tela
const T_SLIDE = 0.3; // o card vem no embalo
const GROW = 0.6;
const TOSS = 0.3; // no fim da subida ele se solta um pouco e cai em pé

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const span = (t: number, a: number, d: number) => clamp01((t - a) / d);
const outCubic = (x: number) => 1 - (1 - x) ** 3;
const outBack = (x: number) => 1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2;

export function arrivalFrame(t: number, rest: Box, crowW: number, textBottom: number, vh: number): ArrivalFrame {
  const restFloor = rest.top + rest.h;
  // em tela baixa o título chega até ali: ele passa por baixo do texto, e o
  // card sobe para o lugar enquanto cresce
  const path = Math.max(restFloor, Math.min(textBottom + crowW + 10, vh - 16));
  const low = Math.max(44, rest.h * 0.2); // altura do card enquanto é puxado
  const gap = crowW * 0.5; // corda
  const stopX = rest.cx + rest.w / 2 - crowW / 2 - 6;
  const startX = -crowW * 0.6;
  const behind = (x: number) => x - crowW / 2 - gap - rest.w / 2;

  const T_STOP = Math.min(2, Math.max(1.05, (stopX - startX) / PACE));
  const T_GROW = T_STOP + 0.36;
  const T_TOSS = T_GROW + 0.36;

  // entra já andando e freia no último trecho
  const x = lerp(startX, stopX, 1 - (1 - span(t, 0, T_STOP)) ** 1.5);
  const walking = t < T_STOP;

  const slide = outCubic(span(t, T_STOP - 0.04, T_SLIDE));
  const floor = lerp(path, restFloor, outCubic(span(t, T_GROW, GROW)));
  const cx = lerp(behind(x), rest.cx, slide);
  const h = t < T_GROW ? low : lerp(low, rest.h, outBack(span(t, T_GROW, GROW)));
  const card: Box = { cx, top: floor - h, w: rest.w, h, r: lerp(12, rest.r, span(t, T_GROW, GROW)) };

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
  return { card, crow: { x, feet, squash, walking }, rope, done: t >= T_TOSS + TOSS };
}
