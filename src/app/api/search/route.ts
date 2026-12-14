import { consoleSearch } from "@/lib/consoles";
import { giftSearch } from "@/lib/giftcards";
import { tooMany } from "@/lib/limit";
import { inParts } from "@/lib/parts";
import { pcSearch } from "@/lib/pc";
import { isPlatform } from "@/lib/platforms";

// a leitura das lojas de gift card e da Nuuvem continua depois da resposta, com pausas entre as páginas
export const maxDuration = 300;

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const platform = p.get("platform") || "pc";
  if (!isPlatform(platform)) return Response.json({ error: "Plataforma inválida" }, { status: 400 });
  const q = (p.get("q") || "").trim().slice(0, 100);
  if (!q) return Response.json({ error: "Faltou o nome do jogo" }, { status: 400 });
  const limited = tooMany(request, "search", 30);
  if (limited) return limited;
  if (platform === "giftcards") return inParts<Awaited<ReturnType<typeof giftSearch>>>(async (emit) => emit({ ...(await giftSearch(q)), done: true }));
  if (platform === "pc") return inParts((emit) => pcSearch(q, emit));
  return inParts((emit) => consoleSearch(platform, q, emit));
}
