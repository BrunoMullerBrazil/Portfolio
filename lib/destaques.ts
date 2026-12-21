import type { Translated } from "@/lib/LanguageContext";
import { PROJECT_DATA, type ProjectData } from "@/lib/projects";
import { withBasePath } from "@/lib/basePath";

/*
 * Cases da seção empilhada (/teste). Um por tela, na ordem daqui.
 * Para trocar um case: aponte `from` para o id de projects.json, ou
 * preencha vimeoId (e vimeoHash, se o vídeo for não listado) direto.
 * `proof` é a linha de prova (resultado, cliente, prêmio); vazia = some.
 *
 * Loops de fundo ficam em public/loops (fora de public/trabalhos, que
 * alimenta o arquivo). PROVISÓRIO: o segundo slot segura o lugar do
 * institucional Gloss.
 */
export type Destaque = {
  slot: string; // nome interno do slot
  from?: number; // id em projects.json
  vimeoId?: string;
  vimeoHash?: string;
  loop?: string; // mp4 curto e mudo em public/loops para o fundo (sem ele, usa o Vimeo)
  poster?: string; // quadro do loop, aparece enquanto ele carrega
  name?: Translated;
  client?: string;
  year?: string;
  tags?: Translated;
  proof?: Translated;
};

const SLOTS: Destaque[] = [
  {
    slot: "cienp",
    loop: "/loops/cienp-loop.mp4",
    poster: "/loops/cienp-loop.webp",
    name: { pt: "CIEnP", en: "CIEnP" },
    client: "Centro de Inovação e Ensaios Pré-Clínicos",
    year: "",
    tags: { pt: "Filme institucional", en: "Institutional film" },
    proof: { pt: "", en: "" },
  },
  { slot: "institucional-gloss", from: 3, proof: { pt: "", en: "" } },
];

export type Case = Required<Pick<Destaque, "slot">> &
  Pick<
    ProjectData,
    "vimeoId" | "vimeoHash" | "client" | "year" | "name" | "tags"
  > & {
    proof: Translated;
    loop?: string;
    poster?: string;
  };

export const CASES: Case[] = SLOTS.map((s) => {
  const base = PROJECT_DATA.find((p) => p.id === s.from);
  return {
    slot: s.slot,
    vimeoId: s.vimeoId ?? base?.vimeoId ?? "",
    vimeoHash: s.vimeoHash ?? base?.vimeoHash,
    loop: s.loop && withBasePath(s.loop),
    poster: s.poster && withBasePath(s.poster),
    name: s.name ?? base?.name ?? { pt: s.slot, en: s.slot },
    client: s.client ?? base?.client ?? "",
    year: s.year ?? base?.year ?? "",
    tags: s.tags ?? base?.tags ?? { pt: "", en: "" },
    proof: s.proof ?? { pt: "", en: "" },
  };
}).filter((c) => c.vimeoId || c.loop);
