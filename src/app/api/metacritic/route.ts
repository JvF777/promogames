import { tooMany } from "@/lib/limit";
import { metacriticFor } from "@/lib/metacritic";

/** Nota do Metacritic de um jogo: ?title=Nome (e &app=número na Steam, quando o card já tem). */
export async function GET(request: Request) {
  const limited = tooMany(request, "metacritic", 60);
  if (limited) return limited;
  const p = new URL(request.url).searchParams;
  const title = (p.get("title") ?? "").trim().slice(0, 200);
  const app = /^\d{1,10}$/.test(p.get("app") ?? "") ? p.get("app")! : undefined;
  if (!title && !app) return Response.json({ error: "Falta o nome do jogo" }, { status: 400 });
  try {
    return Response.json({ metacritic: await metacriticFor(title, app) });
  } catch {
    return Response.json({ metacritic: null });
  }
}
