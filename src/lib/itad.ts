// Preços de PC pela API oficial do IsThereAnyDeal (só roda no servidor; a chave fica no .env.local).
// Regras deles: não alterar preços nem links, e citar a fonte (está no rodapé e na janela do jogo).
import { cacheLife } from "next/cache";
import { gameKey, type Product } from "./consoles";
import { getJSON } from "./http";
import { ITAD_STORES } from "./stores";
import type { Store } from "./types";

export type ItadOffer = Product & { store: Store; note: string | null; game: string };

type Money = { amount: number; currency: string };
type Deal = { shop: { id: number }; price: Money; regular: Money; voucher: string | null; drm: { name: string }[]; url: string };
type Game = { id: string; title: string; type: string | null; mature: boolean; assets?: { banner400?: string; banner600?: string } };

const byShop = new Map(ITAD_STORES.map((s) => [s.shop, s.store]));
const shopsParam = (id: string) =>
  ITAD_STORES.filter((s) => !id || s.store.id === id)
    .map((s) => s.shop)
    .join(",");
const isGame = (g: Game) => (g.type === "game" || g.type === "package") && !g.mature;

function call<T>(path: string, body?: unknown): Promise<T> {
  const key = process.env.ITAD_API_KEY;
  if (!key) throw new Error("Falta a ITAD_API_KEY no .env.local");
  return getJSON<T>(`https://api.isthereanydeal.com${path}`, {
    headers: { "ITAD-API-Key": key, ...(body ? { "Content-Type": "application/json" } : {}) }, // sem corpo, o Content-Type dá erro 400
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
}

function toOffer(g: Game, d: Deal): ItadOffer[] {
  const store = byShop.get(d.shop.id);
  if (!store || d.price.currency !== "BRL") return [];
  const drm = d.drm[0]?.name;
  const note = d.voucher ? `Com o cupom ${d.voucher}` : drm && !store.name.startsWith(drm) ? `Ativa na ${drm}` : null;
  return [
    {
      store,
      game: g.id,
      id: `${g.id}:${d.shop.id}`,
      title: g.title,
      image: g.assets?.banner600 ?? g.assets?.banner400 ?? "",
      price: d.price.amount,
      normal: Math.max(d.price.amount, d.regular.amount),
      link: d.url,
      note,
    },
  ];
}

/** Promoções em alta. `store` vazio = todas as lojas da API. */
export async function itadDeals(store: string, offset: number): Promise<ItadOffer[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  const j = await call<{ list: (Game & { deal: Deal })[] }>(`/deals/v2?country=BR&limit=200&offset=${offset}&sort=-trending&shops=${shopsParam(store)}`);
  return j.list.filter(isGame).flatMap((g) => toOffer(g, g.deal));
}

/** Número do jogo na Steam -> jogo na API. Casa melhor que o nome: "Resident Evil 4" lá é "Resident Evil 4 (2023)". */
export async function itadIds(apps: string[]): Promise<[app: string, game: string][]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 86400, expire: 604800 });
  if (!apps.length) return [];
  const j = await call<Record<string, string | null>>(
    "/lookup/id/shop/61/v1",
    apps.map((a) => `app/${a}`),
  );
  return Object.entries(j).flatMap(([a, id]): [string, string][] => (id ? [[a.slice(4), id]] : []));
}

/** Jogo na API -> número dele na Steam, para usar a arte em alta resolução de lá. */
export async function itadApps(games: string[]): Promise<[game: string, app: string][]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 86400, expire: 604800 });
  if (!games.length) return [];
  const j = await call<Record<string, string[] | null>>("/lookup/shop/61/id/v1", games);
  return Object.entries(j).flatMap(([game, ids]): [string, string][] => {
    const app = ids?.find((x) => x.startsWith("app/"));
    return app ? [[game, app.slice(4)]] : [];
  });
}

type Known = { id: string; title: string; image: string };
const toGame = (g: Known): Game => ({ id: g.id, title: g.title, type: "game", mature: false, assets: { banner600: g.image } });

async function pricesOf(games: Game[]): Promise<ItadOffer[]> {
  if (!games.length) return [];
  const prices = await call<{ id: string; deals: Deal[] }[]>(
    `/games/prices/v3?country=BR&shops=${shopsParam("")}`,
    games.map((g) => g.id),
  );
  const found = new Map(prices.map((p) => [p.id, p.deals]));
  return games.flatMap((g) => (found.get(g.id) ?? []).flatMap((d) => toOffer(g, d)));
}

/** Preço em cada loja dos jogos já conhecidos (até 200). */
export async function itadPrices(known: Known[]): Promise<ItadOffer[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  return pricesOf(known.slice(0, 200).map(toGame));
}

/** Jogos da API com esse nome, ainda sem preço. */
export async function itadNames(q: string): Promise<Known[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  const found = await call<Game[]>(`/games/search/v1?results=30&title=${encodeURIComponent(q)}`);
  return found.filter((g) => isGame(g) && gameKey(g.title)).map((g) => ({ id: g.id, title: g.title, image: g.assets?.banner600 ?? g.assets?.banner400 ?? "" }));
}

// juntas, estas buscas trazem todos os cartões brasileiros da Nuuvem que a API conhece
const GIFT_QUERIES = ["RP League of Legends", "VP Valorant", "Cartão Presente", "Gift Card Digital", "Gift Card Roblox", "App Store Gift Card", "Saldo Blizzard", "Google Play"];

/** Gift cards da Nuuvem, com o preço em reais. */
export async function itadGiftCards(): Promise<{ name: string; price: number; normal: number; link: string }[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  const lists = await Promise.all(GIFT_QUERIES.map((q) => call<Game[]>(`/games/search/v1?results=100&title=${encodeURIComponent(q)}`)));
  const games = new Map(lists.flat().filter((g) => /R\$|\breais\b|\b[RV]P\b/i.test(g.title)).map((g) => [g.id, g]));
  if (!games.size) return [];
  const prices = await call<{ id: string; deals: Deal[] }[]>(`/games/prices/v3?country=BR&shops=${shopsParam("nuuvem")}`, [...games.keys()].slice(0, 200));
  return prices.flatMap((p) => p.deals.flatMap((d) => toOffer(games.get(p.id)!, d))).map((o) => ({ name: o.title, price: o.price, normal: o.normal, link: o.link }));
}

/** Jogo na API pelo nome exato, ou null. */
export async function itadTitleId(title: string): Promise<string | null> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 7 * 86400, expire: 30 * 86400 });
  const j = await call<Record<string, string | null>>("/lookup/id/title/v1", [title]);
  return j[title] ?? null;
}

type Review = { score: number | null; source: string; url: string };

/** Notas do jogo que a API reúne: Metacritic (crítica) e OpenCritic. */
export async function itadReviews(game: string): Promise<{ metacritic?: { score: number; url: string }; opencritic?: { score: number; url: string } }> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 7 * 86400, expire: 30 * 86400 });
  const j = await call<{ reviews?: Review[] }>(`/games/info/v2?id=${encodeURIComponent(game)}`);
  const pick = (source: string) => {
    const r = j.reviews?.find((x) => x.source === source && x.score);
    return r && /^https:\/\/(www\.)?(metacritic|opencritic)\.com\//.test(r.url) ? { score: r.score!, url: r.url } : undefined;
  };
  return { metacritic: pick("Metascore"), opencritic: pick("OpenCritic") };
}
