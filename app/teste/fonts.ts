import { Archivo, Big_Shoulders_Display, Antonio, League_Gothic } from "next/font/google";

/*
 * Só no /teste: candidatas a fonte de título (cases e hero na paleta B),
 * parentes da condensada pesada da referência. Alternadas pelo botão
 * "Título" (components/FontToggle.tsx). A Anton continua como opção 1.
 */
export const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--f-archivo",
  display: "swap",
});
export const bigShoulders = Big_Shoulders_Display({
  subsets: ["latin"],
  variable: "--f-bigshoulders",
  display: "swap",
});
export const antonio = Antonio({
  subsets: ["latin"],
  variable: "--f-antonio",
  display: "swap",
});
export const leagueGothic = League_Gothic({
  subsets: ["latin"],
  variable: "--f-league",
  display: "swap",
});

export const testFontVars = [archivo, bigShoulders, antonio, leagueGothic].map((f) => f.variable).join(" ");

// produção: só a League Gothic (a escolhida)
export const prodFontVars = leagueGothic.variable;
