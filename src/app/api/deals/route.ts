import { consoleDeals } from "@/lib/consoles";
import { MAX_PRICES, SORTS } from "@/lib/constants";
import { giftBrand } from "@/lib/gift-brands";
import { giftDeals } from "@/lib/giftcards";
import { pcDeals } from "@/lib/pc";
import { isPlatform } from "@/lib/platforms";
import { PC_STORES } from "@/lib/stores";

// a leitura das lojas de gift card e da Nuuvem continua depois da resposta, com pausas entre as páginas
export const maxDuration = 300;

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const platform = p.get("platform") || "pc";
  if (!isPlatform(platform)) return Response.json({ error: "Plataforma inválida" }, { status: 400 });
  const q = {
    sort: SORTS.find((s) => s.value === p.get("sort"))?.value ?? "top",
    max: MAX_PRICES.find((m) => m.value === p.get("max"))?.value ?? "",
    page: Math.max(0, Math.min(100, Math.trunc(Number(p.get("page"))) || 0)),
  };
  try {
    if (platform === "giftcards") return Response.json(await giftDeals(giftBrand(p.get("store") || "")?.id ?? ""));
    if (platform !== "pc") return Response.json(await consoleDeals(platform, q));
    return Response.json(await pcDeals({ ...q, store: PC_STORES.find((s) => s.id === p.get("store"))?.id ?? "" }));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
