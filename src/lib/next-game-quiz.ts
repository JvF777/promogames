// Perguntas da aba "Próximo jogo". Usadas na tela e no servidor.
import type { GameCard } from "./types";

export const GENRES = [
  { id: "acao", label: "Ação" },
  { id: "aventura", label: "Aventura" },
  { id: "rpg", label: "RPG" },
  { id: "tiro", label: "Tiro" },
  { id: "estrategia", label: "Estratégia" },
  { id: "corrida", label: "Corrida e esporte" },
  { id: "terror", label: "Terror" },
  { id: "casual", label: "Relaxar e construir" },
] as const;
export type Genre = (typeof GENRES)[number]["id"];

export type Style = "rapido" | "historia" | "longo";
export type Answers = {
  platform: "pc" | "playstation" | "xbox" | "switch";
  max: string; // "" = qualquer preço
  genres: Genre[];
  mode: "solo" | "amigos" | "tanto";
  style: Style | "tanto";
};

/** Um jogo sugerido: quanto combina (0 a 99) e por quê. */
export type Pick = { card: GameCard; match: number; why: string[]; metacritic?: { score: number; url: string } };

const GENRE_IDS: string[] = GENRES.map((g) => g.id);

/** Lê as respostas do endereço; o que vier errado volta ao padrão. */
export function readAnswers(p: URLSearchParams): Answers {
  const pick = <T extends string>(v: string | null, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
  return {
    platform: pick(p.get("platform"), ["pc", "playstation", "xbox", "switch"], "pc"),
    max: pick(p.get("max"), ["", "30", "60", "100", "200"], ""),
    genres: (p.get("genres") ?? "").split(",").filter((g): g is Genre => GENRE_IDS.includes(g)),
    mode: pick(p.get("mode"), ["solo", "amigos", "tanto"], "tanto"),
    style: pick(p.get("style"), ["rapido", "historia", "longo", "tanto"], "tanto"),
  };
}
