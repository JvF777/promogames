import { tooMany } from "@/lib/limit";
import { inParts } from "@/lib/parts";
import { pcCompare } from "@/lib/pc";

export async function GET(request: Request) {
  const title = (new URL(request.url).searchParams.get("title") || "").trim().slice(0, 150);
  if (!title) return Response.json({ error: "Faltou o nome do jogo" }, { status: 400 });
  const limited = tooMany(request, "compare", 60);
  if (limited) return limited;
  return inParts((emit) => pcCompare(title, emit));
}
