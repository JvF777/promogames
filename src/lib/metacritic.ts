// Nota do Metacritic, como a Steam informa na página de cada jogo. Só roda no servidor.
import { cacheLife } from "next/cache";
import { gameKey } from "./consoles";
import { getJSON } from "./http";
import { steamFind } from "./pc";

export type Metacritic = { score: number; url: string };

/** Nome sem plataforma nem edição, para achar na Steam o mesmo jogo de um console. */
export const baseKey = (title: string) =>
  gameKey(title)
    .replace(/\b(ps4|ps5|para|e|edicao|edition|definitiva|definitive|ultimate|deluxe|standard|digital|gold|complete|completa|goty|game of the year|bundle|pacote|cross gen|nintendo switch 2|nintendo switch|xbox series x s|xbox one)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Nota de um jogo pelo número dele na Steam; null quando a Steam não tem nota. */
export async function metacriticOf(app: string): Promise<Metacritic | null> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 7 * 86400, expire: 30 * 86400 });
  type R = Record<string, { success: boolean; data?: { metacritic?: Metacritic } }>;
  const j = await getJSON<R>(`https://store.steampowered.com/api/appdetails?appids=${app}&filters=metacritic`);
  const m = j[app]?.data?.metacritic;
  return m?.score && m.url?.startsWith("https://www.metacritic.com/") ? { score: m.score, url: m.url } : null;
}

/** Nota pelo nome do jogo (ou pelo número na Steam, quando já se sabe). */
export async function metacriticFor(title: string, app?: string): Promise<Metacritic | null> {
  const id = app || (await steamFind(title, baseKey));
  return id ? metacriticOf(id) : null;
}
