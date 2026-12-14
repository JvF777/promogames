import { tooMany } from "@/lib/limit";
import { scoresFor, type Ask, type Scores } from "@/lib/metacritic";
import { pool } from "@/lib/pool";

export const maxDuration = 60;

/** Notas da crítica de vários jogos de uma vez: { games: [{ key, title, app? }] } -> { scores: { key: notas } }. */
export async function POST(request: Request) {
  const limited = tooMany(request, "notas", 60);
  if (limited) return limited;
  const body = (await request.json().catch(() => null)) as { games?: unknown } | null;
  const games = (Array.isArray(body?.games) ? body.games : [])
    .filter((g): g is Ask => !!g && typeof g.key === "string" && typeof g.title === "string")
    .slice(0, 48)
    .map((g) => ({ key: g.key.slice(0, 200), title: g.title.trim().slice(0, 200), app: /^\d{1,10}$/.test(g.app ?? "") ? g.app : undefined }));
  if (!games.length) return Response.json({ error: "Faltam os jogos" }, { status: 400 });
  const scores: Record<string, Scores> = {};
  await pool(games, 6, async (g) => {
    scores[g.key] = await scoresFor(g).catch(() => ({}));
  });
  return Response.json({ scores });
}
