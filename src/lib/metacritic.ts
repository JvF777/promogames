// Notas da crítica (Metacritic e OpenCritic). Só roda no servidor.
// Vêm do IsThereAnyDeal, que reúne as duas; sem ele, a nota do Metacritic vem da Steam.
import { cacheLife } from "next/cache";
import { gameKey } from "./consoles";
import { getJSON } from "./http";
import { itadIds, itadReviews, itadTitleId } from "./itad";

import type { Score, Scores } from "./types";

export type { Score, Scores };
export type Ask = { key: string; title: string; app?: string };

/** Nome sem plataforma nem edição, para achar o mesmo jogo em outra loja. */
export const baseKey = (title: string) =>
  gameKey(title)
    .replace(/\b(ps4|ps5|para|e|edicao|edition|definitiva|definitive|ultimate|deluxe|standard|digital|gold|complete|completa|goty|game of the year|bundle|pacote|cross gen|nintendo switch 2|nintendo switch|xbox series x s|xbox one)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "Hollow Knight (Nintendo Switch)" -> "Hollow Knight"; "Origins - Edição Deluxe" -> "Origins". */
const plainTitle = (t: string) =>
  t
    .replace(/[™®©]/g, "")
    .replace(/^edição\s+\S+\s+(do|da|de)\s+/i, "") // "Edição Ultimate do EA SPORTS FC 27 para PS4" 
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*[-–:]?\s*(edição|edition|pacote|bundle)\b.*$/i, "")
    .replace(/\s+(para\s+)?(ps4|ps5|xbox|nintendo switch)\b.*$/i, "")
    .trim();

/** Nota do Metacritic pela Steam, pelo número do jogo lá. */
export async function metacriticOf(app: string): Promise<Score | null> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 7 * 86400, expire: 30 * 86400 });
  type R = Record<string, { success: boolean; data?: { metacritic?: Score } }>;
  const j = await getJSON<R>(`https://store.steampowered.com/api/appdetails?appids=${app}&filters=metacritic`);
  const m = j[app]?.data?.metacritic;
  return m?.score && m.url?.startsWith("https://www.metacritic.com/") ? { score: m.score, url: m.url } : null;
}

/** As notas de um jogo; vazio quando ninguém tem nota para ele. */
export async function scoresFor({ title, app }: Omit<Ask, "key">): Promise<Scores> {
  let game: string | null = null;
  try {
    if (app) game = (await itadIds([app]))[0]?.[1] ?? null;
    if (!game && title) game = await itadTitleId(title);
    const plain = plainTitle(title);
    if (!game && plain && plain !== title) game = await itadTitleId(plain);
  } catch {
    game = null;
  }
  const found: Scores = game ? await itadReviews(game).catch(() => ({})) : {};
  if (!found.metacritic && app) found.metacritic = (await metacriticOf(app).catch(() => null)) ?? undefined;
  return found;
}
