/*
 * Abertura: ponte entre o Loader e o Hero.
 *   hold()  o Loader pede o vídeo em tela cheia enquanto a câmera entra na letra
 *   land()  a tela cheia é solta e o Hero traz o card até o lugar dele
 *   drop()  desiste: o card volta direto para o lugar (falha, vídeo lento)
 */
type Stage = { hold: () => void; land: () => void; drop: () => void };
let stage: Stage | null = null;

export const heroIntro = {
  hold: () => stage?.hold(),
  land: () => stage?.land(),
  drop: () => stage?.drop(),
};
export function setHeroStage(s: Stage) {
  stage = s;
  return () => {
    if (stage === s) stage = null;
  };
}
