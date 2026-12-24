/*
 * Abertura: ponte entre o Loader e o Hero.
 *   hold()  as letras vão abrir na home: o card e o corvo saem de cena
 *   land()  o corvo entra puxando o card do vídeo até o lugar dele
 *   drop()  desiste: o card aparece direto no lugar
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
