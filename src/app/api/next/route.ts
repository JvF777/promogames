import { tooMany } from "@/lib/limit";
import { nextGames } from "@/lib/next-game";
import { readAnswers } from "@/lib/next-game-quiz";

export const maxDuration = 300;

/** Jogos em promoção que mais combinam com as respostas do quiz. */
export async function GET(request: Request) {
  const limited = tooMany(request, "next", 20);
  if (limited) return limited;
  try {
    return Response.json(await nextGames(readAnswers(new URL(request.url).searchParams)));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
