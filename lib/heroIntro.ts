/*
 * Abertura: o Loader pede ao Hero para mostrar o card do vídeo em tela cheia
 * (1) e depois devolvê-lo ao tamanho dele (0). É o mesmo caminho que o card
 * faz na rolagem, só que ao contrário, então os dois movimentos combinam.
 */
type Apply = (k: number) => void;
let amount = 0;
let apply: Apply | null = null;

export const introExpand = () => amount;
export function setIntroExpand(k: number) {
  if (k === amount) return;
  amount = k;
  apply?.(k);
}
export function onIntroExpand(fn: Apply) {
  apply = fn;
  return () => {
    if (apply === fn) apply = null;
  };
}
