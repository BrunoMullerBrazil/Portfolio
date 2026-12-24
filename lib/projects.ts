import type { Translated } from "@/lib/LanguageContext";
import data from "./projects.json";
import folder from "./trabalhos.json";

/*
 * Every audiovisual project on the site. The data lives in projects.json so
 * the gallery editor (WorksArchive, /#editar) can publish it from the site.
 *  - FEATURED (featured !== false) feeds the home stage (WorkIntro)
 *  - PROJECTS (all, in this order) feeds "Ver todos os trabalhos"
 * Numbers are derived from position, never stored.
 */
export type ProjectData = {
  id: number;
  name: Translated;
  client: string;
  year: string;
  desc: Translated;
  tags: Translated;
  filter: "institucional" | "autoral" | "campanha" | "motion" | "produto" | "design" | "depoimento";
  vimeoId: string;
  vimeoHash?: string; // unlisted videos need the hash from their share link
  orientation: "horizontal" | "vertical";
  featured?: boolean; // false = archive only
  src?: string; // vídeo da pasta public/trabalhos (em vez do Vimeo)
  poster?: string; // imagem de capa opcional ao lado do vídeo na pasta
  posterPos?: string; // object-position da capa na grade
  kind?: "image"; // arte (imagem) em vez de vídeo; src aponta para a imagem
  ratio?: number; // largura/altura da arte, para o visualizador
  loop?: string; // trecho em loop (mp4 mudo) que roda no lugar da capa
  formats?: { label: string; src: string; poster?: string; ratio: number }[]; // mesma peça em outros formatos (Feed / Reels)
  group?: { id: string; name: Translated; sub: Translated }; // série: vira um baralho no arquivo
};

export type Project = ProjectData & { num: string };

const pad = (n: number) => (n < 10 ? "0" : "") + n;

export const PROJECT_DATA = data as ProjectData[];
// Vídeos da pasta public/trabalhos (lista gerada por scripts/trabalhos.mjs):
// entram só no arquivo, depois dos trabalhos do Vimeo.
export const FOLDER_DATA = folder as ProjectData[];
export const PROJECTS: Project[] = [...PROJECT_DATA, ...FOLDER_DATA].map((p, i) => ({ ...p, num: pad(i + 1) }));
export const FEATURED: Project[] = PROJECT_DATA.filter((p) => p.featured !== false).map((p, i) => ({
  ...p,
  num: pad(i + 1),
}));

export function vimeoPlayerUrl(p: Pick<ProjectData, "vimeoId" | "vimeoHash">, params: string) {
  const h = p.vimeoHash ? `h=${p.vimeoHash}&` : "";
  return `https://player.vimeo.com/video/${p.vimeoId}?${h}dnt=1&${params}`;
}

export function vimeoPageUrl(p: Pick<ProjectData, "vimeoId" | "vimeoHash">) {
  return `https://vimeo.com/${p.vimeoId}${p.vimeoHash ? "/" + p.vimeoHash : ""}`;
}
