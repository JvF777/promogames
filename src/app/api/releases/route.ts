import { consoleReleases } from "@/lib/consoles";
import { oldGames, pcReleases } from "@/lib/pc";
import { isPlatform } from "@/lib/platforms";

/** Lançamentos recentes que já entraram em oferta. */
// a leitura das lojas de gift card e da Nuuvem continua depois da resposta, com pausas entre as páginas
export const maxDuration = 300;

export async function GET(request: Request) {
  const platform = new URL(request.url).searchParams.get("platform") || "pc";
  if (!isPlatform(platform)) return Response.json({ error: "Plataforma inválida" }, { status: 400 });
  try {
    return Response.json({ cards: platform === "giftcards" ? [] : platform === "pc" ? await pcReleases() : await consoleReleases(platform, await oldGames()) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
