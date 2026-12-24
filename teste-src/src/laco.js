// Filmes mudos em laço: rodam só enquanto estão à vista, nunca para quem pediu menos movimento,
// e param todos quando alguém aperta Pausar.
const calmo = matchMedia("(prefers-reduced-motion:reduce)");
export const lacos = [...document.querySelectorAll("video[data-laco]")];
const visiveis = new Set();
let parados = false, coberto = false;
export function rodar(v, sim) {
  if (!v) return;
  sim ? visiveis.add(v) : visiveis.delete(v);
  if (!sim || parados || coberto || calmo.matches) { if (!v.paused) v.pause(); return; }
  if (!v.src) v.src = v.dataset.laco;
  v.play().catch(() => {});
}
const todos = () => { for (const v of visiveis) rodar(v, true); };
export function pausar(sim) { parados = sim; todos(); }
/** a sala de exibição abriu por cima: o que está atrás descansa */
export function cobrir(sim) { coberto = sim; todos(); }
