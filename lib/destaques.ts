import type { Translated } from "@/lib/LanguageContext";
import { PROJECT_DATA, type ProjectData } from "@/lib/projects";

/*
 * Cases da seção empilhada (/teste). Um por tela, na ordem daqui.
 * Para trocar um case: aponte `from` para o id de projects.json, ou
 * preencha vimeoId (e vimeoHash, se o vídeo for não listado) direto.
 * `proof` é a linha de prova (resultado, cliente, prêmio); vazia = some.
 *
 * PROVISÓRIO: os dois slots abaixo seguram o lugar de CIENP e do
 * institucional Gloss até os links do Vimeo chegarem.
 */
export type Destaque = {
  slot: string; // nome interno do slot
  from?: number; // id em projects.json
  vimeoId?: string;
  vimeoHash?: string;
  name?: Translated;
  client?: string;
  year?: string;
  tags?: Translated;
  proof?: Translated;
};

const SLOTS: Destaque[] = [
  { slot: "cienp", from: 1, proof: { pt: "", en: "" } },
  { slot: "institucional-gloss", from: 3, proof: { pt: "", en: "" } },
];

export type Case = Required<Pick<Destaque, "slot">> &
  Pick<ProjectData, "vimeoId" | "vimeoHash" | "client" | "year" | "name" | "tags"> & { proof: Translated };

export const CASES: Case[] = SLOTS.map((s) => {
  const base = PROJECT_DATA.find((p) => p.id === s.from);
  return {
    slot: s.slot,
    vimeoId: s.vimeoId ?? base?.vimeoId ?? "",
    vimeoHash: s.vimeoHash ?? base?.vimeoHash,
    name: s.name ?? base?.name ?? { pt: s.slot, en: s.slot },
    client: s.client ?? base?.client ?? "",
    year: s.year ?? base?.year ?? "",
    tags: s.tags ?? base?.tags ?? { pt: "", en: "" },
    proof: s.proof ?? { pt: "", en: "" },
  };
}).filter((c) => c.vimeoId);
