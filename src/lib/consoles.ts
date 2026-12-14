// Preços de console (só roda no servidor). Todos os valores vêm em reais das lojas brasileiras.
import { cacheLife } from "next/cache";
import { fetchText, getJSON } from "./http";
import { norm } from "./norm";
import { nuuvemCatalog } from "./nuuvem";
import type { RawNuuvem } from "./nuuvem-parse";
import type { Emit } from "./parts";
import type { ConsolePlatform } from "./platforms";
import { pool } from "./pool";
import { PS_CATALOG } from "./ps-catalog";
import { MICROSOFT, NUUVEM } from "./stores";
import type { GameCard, PriceRow, Store } from "./types";

const STORES: Record<ConsolePlatform, Store> = {
  playstation: { id: "psn", name: "PlayStation Store", icon: "https://store.playstation.com/favicon.ico" },
  xbox: MICROSOFT,
  switch: { id: "eshop", name: "Nintendo eShop", icon: "https://www.nintendo.com/favicon.ico" },
};
const PAGE_SIZE = 24;

/** Produto de uma loja oficial, antes de virar card. */
export type Product = { id: string; title: string; image: string; fallback?: string; square?: boolean; price: number; normal: number; link: string; released?: number };
/** O que a própria loja diz do jogo: usado para recomendar o próximo jogo. */
export type StoreTraits = { genres: string[]; rating?: number; multiplayer?: boolean };
type WithTraits = Product & { traits?: StoreTraits };

export const clean = (s: string) => norm(s.replace(/['’]/g, ""));
/** Nome sem plataforma, para casar a loja oficial com a Nuuvem. */
export const gameKey = (s: string) =>
  clean(s)
    .replace(/\b(para )?(nintendo switch( 2)?|xbox( one| series x s)*|windows)\b(?! edition)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export const queryWords = (q: string) => clean(q).split(" ").filter(Boolean);

/** Nomes que as pessoas ainda usam: o FIFA virou EA Sports FC em 2023 (do FC 24 em diante). */
export const knownAs = (q: string) =>
  q
    .replace(/\bfifa\b(?!\s*(1\d|2[0-3])\b)/i, "EA Sports FC")
    .replace(/^cod\b/i, "Call of Duty");

/** Ordens diferentes das palavras: a busca da Microsoft só acha o jogo com elas na ordem do nome. */
const orders = (ws: string[]): string[] => {
  if (ws.length < 2 || ws.length > 3) return [];
  const all = ws.length === 2 ? [[ws[1], ws[0]]] : [[0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((o) => o.map((i) => ws[i]));
  return all.map((o) => o.join(" "));
};
export const matches = (name: string, ws: string[]) => {
  const tokens = clean(name).split(" ");
  // números precisam bater inteiros ("2" não casa com "2077")
  return ws.every((w) => tokens.some((t) => (/^\d+$/.test(w) ? t === w : t.startsWith(w))));
};

/** Data sem hora (meia-noite em UTC) vira meio-dia, para não cair no dia anterior no fuso do Brasil. */
const releaseTime = (d: string | undefined) => (d ? Date.parse(d) + (d.includes("T00:00:00") ? 43_200_000 : 0) : undefined);

/* ---------------- PlayStation ---------------- */

async function psProduct(id: string): Promise<Product | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 10800, expire: 43200 });
  const url = `https://store.playstation.com/pt-br/product/${id}`;
  const html = await fetchText(url);
  const ld = html.match(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!ld) return null;
  const info = JSON.parse(ld) as { name: string; image: string; offers?: { price?: number; priceCurrency?: string } };

  // a página traz outras edições: só valem os preços do sku deste produto, sem exigir assinatura
  let best: { price: number; normal: number } | null = null;
  for (const part of html.split(`"name":"skuId","value":"${id}-`).slice(1)) {
    const at = part.indexOf('"__typename":"Price"');
    const nextSku = part.indexOf('"name":"skuId"');
    if (at < 0 || (nextSku >= 0 && nextSku < at)) continue;
    const p = part.slice(at, at + 900);
    const num = (k: string) => Number(p.match(new RegExp(`"${k}":(\\d+)`))?.[1] ?? NaN);
    const price = num("discountedValue") / 100;
    const normal = num("basePriceValue") / 100;
    if (!p.includes('"currencyCode":"BRL"') || !p.includes('"isTiedToSubscription":false') || Number.isNaN(price)) continue;
    if (!best || price < best.price) best = { price, normal: Math.max(price, normal || 0) };
  }
  if (!best && info.offers?.priceCurrency === "BRL" && typeof info.offers.price === "number") {
    best = { price: info.offers.price, normal: info.offers.price };
  }
  return best && { id, title: info.name, image: `${info.image}?w=720`, square: true, ...best, link: url };
}

/* ---------------- Xbox ---------------- */

type XboxSummary = {
  productId: string;
  title: string;
  availableOn?: string[];
  releaseDate?: string;
  categories?: string[];
  averageRating?: number;
  ratingCount?: number;
  images?: Record<string, { url: string } | undefined>;
  specificPrices?: { purchaseable?: { listPrice: number; msrp: number; currency: string; eligibilityInfo?: { eligibility: string } }[] };
};
const xboxLink = (id: string) => `https://www.xbox.com/pt-BR/games/store/jogo/${id}`;
const xboxImage = (u: string) => `${u.startsWith("//") ? "https:" : ""}${u}?w=960&q=85`;

/** Lê o objeto JSON que começa em `start`, respeitando textos com chaves dentro. */
function sliceJSON(s: string, start: number): string {
  let depth = 0;
  let quoted = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === "\\") i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return s.slice(start, i + 1);
  }
  throw new Error("Página do Xbox mudou de formato");
}

// cada ordenação ou gênero da página de ofertas mostra 25 jogos
const XBOX_DEAL_VIEWS = ["?orderby=WishlistCountTotal+desc", "", "?orderby=ReleaseDate+desc", "?Genre=Shooter", "?Genre=Action+%26+adventure", "?orderby=Title+Asc"];

async function xboxDeals(view: string): Promise<(WithTraits & { on: string[] })[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  const html = await fetchText(`https://www.xbox.com/pt-BR/games/browse/DynamicChannel.GameDeals${view}`);
  const at = html.indexOf("__PRELOADED_STATE__");
  if (at < 0) throw new Error("Página do Xbox mudou de formato");
  const state = JSON.parse(sliceJSON(html, html.indexOf("{", at)));
  const list = Object.values(state.core2.products.productSummaries) as XboxSummary[];
  return list.flatMap((p) => {
    // "None" = preço para todos; os outros exigem Game Pass ou EA Play
    const offers = (p.specificPrices?.purchaseable ?? []).filter((o) => o.currency === "BRL" && (o.eligibilityInfo?.eligibility ?? "None") === "None");
    const o = offers.sort((a, b) => a.listPrice - b.listPrice)[0];
    const art = p.images?.superHeroArt?.url ?? p.images?.boxArt?.url;
    if (!o || !art) return [];
    // nota de 0 a 5 dada por quem comprou; com poucas avaliações ela não diz muito
    const traits: StoreTraits = { genres: p.categories ?? [], rating: (p.ratingCount ?? 0) >= 20 && p.averageRating ? p.averageRating * 20 : undefined };
    return [{ traits, on: p.availableOn ?? [], released: releaseTime(p.releaseDate), id: p.productId, title: p.title, image: xboxImage(art), square: !p.images?.superHeroArt, price: o.listPrice, normal: Math.max(o.msrp, o.listPrice), link: xboxLink(p.productId) }];
  });
}

/** Ofertas da Microsoft Store que rodam no aparelho pedido. */
export async function xboxDealList(device: "Xbox" | "PC"): Promise<Product[]> {
  const r = await pool(XBOX_DEAL_VIEWS, 3, xboxDeals);
  if (!r.ok.length) throw new Error("A Microsoft Store não respondeu");
  return r.ok.flat().filter((p) => p.on.some((a) => a.startsWith(device)));
}

type CatalogProduct = {
  ProductId: string;
  ProductType: string;
  LocalizedProperties: { ProductTitle: string; Images: { ImagePurpose: string; Uri: string }[] }[];
  DisplaySkuAvailabilities: {
    Sku: { SkuType: string };
    Availabilities: {
      Actions: string[];
      Remediations?: unknown[];
      Conditions?: { StartDate?: string; EndDate?: string; ClientConditions?: { AllowedPlatforms?: { PlatformName: string }[] } };
      OrderManagementData?: { Price?: { CurrencyCode: string; ListPrice: number; MSRP: number } };
    }[];
  }[];
};

export async function xboxSearch(q: string, device: "Windows.Xbox" | "Windows.Desktop"): Promise<Product[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  const API = "https://displaycatalog.mp.microsoft.com/v7.0";
  const s = await getJSON<{ Results?: { Products: { ProductId: string; Type: string }[] }[] }>(
    `${API}/productFamilies/autosuggest?market=BR&languages=pt-BR&query=${encodeURIComponent(q)}&productFamilyNames=Games&platformdependencyname=${device}`,
  );
  const ids = [...new Set((s.Results ?? []).flatMap((r) => r.Products).filter((p) => p.Type === "Game").map((p) => p.ProductId))].slice(0, 20);
  if (!ids.length) return [];
  const { Products } = await getJSON<{ Products: CatalogProduct[] }>(`${API}/products?bigIds=${ids.join(",")}&market=BR&languages=pt-BR`);
  const now = new Date().toISOString();
  return Products.flatMap((p) => {
    if (/\b(demo|trial)\b/i.test(p.LocalizedProperties[0]?.ProductTitle ?? "")) return [];
    const offers = p.DisplaySkuAvailabilities.filter((d) => d.Sku.SkuType === "full")
      .flatMap((d) => d.Availabilities)
      .filter((a) => {
        const c = a.Conditions;
        return (
          a.Actions.includes("Purchase") &&
          !a.Remediations?.length &&
          a.OrderManagementData?.Price?.CurrencyCode === "BRL" &&
          (!c?.StartDate || c.StartDate <= now) &&
          (!c?.EndDate || c.EndDate >= now) &&
          (c?.ClientConditions?.AllowedPlatforms ?? []).some((x) => x.PlatformName === device)
        );
      })
      .map((a) => a.OrderManagementData!.Price!)
      .sort((a, b) => a.ListPrice - b.ListPrice);
    const info = p.LocalizedProperties[0];
    const find = (k: string) => info?.Images.find((i) => i.ImagePurpose === k)?.Uri;
    const wide = find("TitledHeroArt") ?? find("SuperHeroArt");
    const art = wide ?? find("BoxArt");
    if (!offers[0] || !art) return [];
    return [{ id: p.ProductId, title: info.ProductTitle, image: xboxImage(art), square: !wide, price: offers[0].ListPrice, normal: Math.max(offers[0].MSRP, offers[0].ListPrice), link: xboxLink(p.ProductId) }];
  });
}

/* ---------------- Nintendo ---------------- */

const NIN = "https://www.nintendo.com/pt-br/store";
type NinPrices = { currency: string; finalPrice: number | null; regularPrice: number | null };
type NinProduct = {
  releaseDate?: string;
  name: string;
  urlKey: string;
  prices?: NinPrices;
  productImage?: { publicId: string };
  topLevelCategory?: { code: string };
  genres?: { code: string }[];
  playerCount?: string | null;
};

const nextData = (html: string) => {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error("Página da Nintendo mudou de formato");
  return JSON.parse(m[1]);
};

function ninProduct(p: NinProduct, prices: NinPrices | undefined): WithTraits | null {
  if (!prices || prices.currency !== "BRL" || prices.finalPrice == null || !p.productImage) return null;
  if (p.topLevelCategory && p.topLevelCategory.code !== "GAMES") return null;
  return {
    released: releaseTime(p.releaseDate),
    id: p.urlKey,
    // a loja vende a versão de cada aparelho com o mesmo nome
    title: p.urlKey.endsWith("-switch-2") && !/switch 2/i.test(p.name) ? `${p.name} (Nintendo Switch 2)` : p.name,
    image: `https://assets.nintendo.com/image/upload/f_auto/q_auto/w_960/${p.productImage.publicId.replace(/^\//, "")}`,
    price: prices.finalPrice,
    normal: Math.max(prices.finalPrice, prices.regularPrice ?? 0),
    link: `${NIN}/products/${p.urlKey}/`,
    traits: { genres: (p.genres ?? []).map((g) => g.code), multiplayer: p.playerCount ? !/um jogador/i.test(p.playerCount) : undefined },
  };
}

const NIN_DEAL_PAGES = ["sales-and-deals/best-sellers/", "sales-and-deals/", "games/nintendo-switch-games/", "games/nintendo-switch-2-games/"];

async function ninDeals(page: string): Promise<Product[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  const found = new Map<string, Product>();
  const walk = (o: unknown) => {
    if (!o || typeof o !== "object") return;
    const p = o as NinProduct;
    if (typeof p.urlKey === "string" && typeof p.name === "string") {
      const x = ninProduct(p, p.prices);
      if (x && x.price < x.normal) found.set(x.id, x);
    }
    Object.values(o).forEach(walk);
  };
  walk(nextData(await fetchText(`${NIN}/${page}`)));
  return [...found.values()];
}

async function ninSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("days");
  const xml = await fetchText(`${NIN}/sitemap.xml`);
  const slugs = [...xml.matchAll(/\/store\/products\/([a-z0-9-]+-switch(?:-2)?)\//g)].map((m) => m[1]);
  return [...new Set(slugs)].filter((s) => !/-70\d{12}-|upgrade-pack|-demo-/.test(s)); // número de 14 dígitos = DLC
}

async function ninPage(slug: string): Promise<Product | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 10800, expire: 43200 });
  const state = nextData(await fetchText(`${NIN}/products/${slug}/`)).props?.pageProps?.initialApolloState ?? {};
  const p = (Object.values(state) as (NinProduct & Record<string, unknown>)[]).find((x) => x?.urlKey === slug);
  if (!p) return null;
  const key = Object.keys(p).find((k) => k === "prices" || k.startsWith("prices("));
  return ninProduct(p, key ? (p[key] as NinPrices) : undefined);
}

async function ninSearch(q: string, onReady: OnReady): Promise<Product[]> {
  const ws = queryWords(q);
  const start = ws.join("-");
  const strip = (s: string) => s.replace(/-switch(-2)?$/, "");
  const hits = (await ninSlugs())
    .filter((s) => matches(strip(s).replace(/-/g, " "), ws))
    .sort((a, b) => Number(b.startsWith(start)) - Number(a.startsWith(start)) || a.length - b.length)
    .slice(0, 16);
  const r = await pool(hits, 6, ninPage, onReady);
  if (hits.length && !r.ok.length) throw new Error("Nintendo não respondeu");
  return r.ok.filter((p) => p !== null);
}

type OnReady = (ready: (Product | null)[]) => void;

/** A Nuuvem não vende jogos de PlayStation. */
const nuuvemFor = async (p: ConsolePlatform): Promise<RawNuuvem[]> => (p === "playstation" ? [] : (await nuuvemCatalog(p === "xbox" ? "xbox" : "nintendo")).items);

/* ---------------- montagem dos cards ---------------- */

export const pct = (price: number, normal: number) => (normal > price ? Math.round((1 - price / normal) * 100) : 0);

function toCards(p: ConsolePlatform, products: Product[], nuuvem: RawNuuvem[], keepExtra: (n: RawNuuvem) => boolean): GameCard[] {
  const row = (store: Store, price: number, normal: number, link: string): PriceRow => ({ store, price, normal, savings: pct(price, normal), link });
  const byKey = new Map<string, RawNuuvem>();
  for (const n of nuuvem) {
    const k = gameKey(n.name);
    const old = byKey.get(k);
    if (!old || n.price < old.price) byKey.set(k, n);
  }
  const card = (key: string, title: string, image: string, square: boolean | undefined, rows: PriceRow[]): GameCard => {
    rows.sort((a, b) => a.price - b.price);
    return { key: `${p}:${key}`, title, image, fallback: image, square, rows };
  };

  const used = new Set<string>();
  const seen = new Set<string>();
  const cards: GameCard[] = [];
  for (const x of products) {
    if (seen.has(x.id)) continue;
    seen.add(x.id);
    const rows = [row(STORES[p], x.price, x.normal, x.link)];
    const n = byKey.get(gameKey(x.title));
    if (n) {
      used.add(gameKey(x.title));
      rows.push(row(NUUVEM, n.price, n.normal, n.url));
    }
    cards.push(card(x.id, x.title, x.image, x.square, rows));
  }
  for (const [k, n] of byKey) {
    if (used.has(k) || !keepExtra(n)) continue;
    cards.push(card(n.url, n.name, n.image ?? "", false, [row(NUUVEM, n.price, n.normal, n.url)]));
  }
  return cards;
}

export type DealsQuery = { sort: string; max: string; page: number };

/** Filtra, ordena e corta a página. O primeiro preço de cada card é sempre o menor. */
export function sortAndPage(all: GameCard[], q: DealsQuery): { cards: GameCard[]; pages: number } {
  const cards = q.max ? all.filter((c) => c.rows[0].price <= Number(q.max)) : [...all];
  if (q.sort === "savings") cards.sort((a, b) => b.rows[0].savings - a.rows[0].savings);
  if (q.sort === "price") cards.sort((a, b) => a.rows[0].price - b.rows[0].price);
  return { cards: cards.slice(q.page * PAGE_SIZE, (q.page + 1) * PAGE_SIZE), pages: Math.ceil(cards.length / PAGE_SIZE) };
}

/** Principais ofertas para a vitrine: as primeiras da ordem da loja com desconto de verdade. */
export function pickFeatured(cards: GameCard[]): GameCard[] {
  const good = cards.filter((c) => c.rows[0].savings >= 20 && c.rows[0].price > 0 && c.image);
  return good.slice(0, 6).map((c) => ({ ...c, hero: c.hero ?? c.image.replace(/([?/]w[=_])\d+\b/, (_, w) => w + "1200") }));
}

const NEW_DAYS = 120;
export const isNew = (released: number | undefined) => !!released && released <= Date.now() && released > Date.now() - NEW_DAYS * 86_400_000;

/** Lançamentos em oferta: os jogos de preço cheio vêm antes dos pequenos; dentro de cada grupo vale a ordem da loja. */
export function pickReleases(cards: GameCard[]): GameCard[] {
  const big = (c: GameCard) => Number(Math.max(...c.rows.map((r) => r.normal)) >= 150);
  return cards
    .filter((c) => isNew(c.released) && c.rows[0].savings >= 5 && c.rows[0].price > 0)
    .sort((a, b) => big(b) - big(a))
    .slice(0, 8)
    .map((c) => ({ ...c, key: `novo:${c.key}` })); // o mesmo jogo pode estar também na lista de baixo
}

/** `old` = jogos que já existiam antes: as lojas de console trocam a data quando o jogo é relançado. */
export async function consoleReleases(p: ConsolePlatform, old: Set<string>): Promise<GameCard[]> {
  if (p === "playstation") return []; // a página da loja não informa a data
  const list = p === "xbox" ? await xboxDealList("Xbox") : (await pool(NIN_DEAL_PAGES, 2, ninDeals)).ok.flat();
  const dates = new Map(list.map((x) => [`${p}:${x.id}`, x.released]));
  const recent = list.filter((x) => isNew(x.released) && !old.has(gameKey(x.title)));
  return pickReleases(toCards(p, recent, await nuuvemFor(p), () => false).map((c) => ({ ...c, released: dates.get(c.key) })));
}

export async function consoleDeals(p: ConsolePlatform, q: DealsQuery): Promise<{ cards: GameCard[]; pages: number; featured?: GameCard[] }> {
  // PlayStation na ordem padrão: lê só os jogos da página pedida
  if (p === "playstation" && q.sort === "top" && !q.max) {
    const r = await pool(PS_CATALOG.slice(q.page * PAGE_SIZE, (q.page + 1) * PAGE_SIZE), 6, (x) => psProduct(x.id));
    if (!r.ok.length && r.failed) throw new Error("A PlayStation Store não respondeu");
    const cards = toCards(p, r.ok.filter((x) => x !== null), [], () => false);
    return { cards, featured: pickFeatured(cards), pages: Math.ceil(PS_CATALOG.length / PAGE_SIZE) };
  }

  const { cards } = await consoleCatalog(p);
  return { ...sortAndPage(cards, q), featured: pickFeatured(cards) };
}

/** Todas as ofertas da plataforma, com o que a loja diz de cada jogo (pela chave do card). */
export async function consoleCatalog(p: ConsolePlatform): Promise<{ cards: GameCard[]; traits: Map<string, StoreTraits> }> {
  const source =
    p === "playstation" ? pool(PS_CATALOG, 6, async (x) => [await psProduct(x.id)])
    : p === "xbox" ? xboxDealList("Xbox").then((list) => ({ ok: [list] }), () => ({ ok: [] as Product[][] }))
    : pool(NIN_DEAL_PAGES, 2, ninDeals);
  const [r, nuuvem] = await Promise.all([source, nuuvemFor(p)]);
  const products = (r.ok.flat() as (WithTraits | null)[]).filter((x) => x !== null);
  if (!products.length && !nuuvem.length) throw new Error("As lojas não responderam");

  let cards = toCards(p, products, nuuvem, (n) => n.price < n.normal);
  if (p !== "playstation") cards = cards.filter((c) => c.rows[0].savings > 0);
  const traits = new Map(products.flatMap((x) => (x.traits ? [[`${p}:${x.id}`, x.traits] as const] : [])));
  return { cards, traits };
}

/** PlayStation e Nintendo são lidas uma página por jogo, então os primeiros aparecem antes de ler todas. */
export async function consoleSearch(p: ConsolePlatform, typed: string, emit: Emit<{ cards: GameCard[] }>): Promise<void> {
  const q = knownAs(typed);
  const ws = queryWords(q);
  if (!ws.length) return emit({ cards: [], done: true });
  const nuuvem = await nuuvemFor(p); // já está guardado, não espera pela loja
  const onReady: OnReady = (ready) => {
    const cards = toCards(p, ready.filter((x) => x !== null), nuuvem, () => false);
    if (cards.length) emit({ cards, done: false });
  };
  const official = async (): Promise<Product[]> => {
    if (p === "xbox") {
      const found = await xboxSearch(q.toLowerCase().replace(/’/g, "'"), "Windows.Xbox");
      if (found.length >= 3) return found;
      // poucos resultados: tenta as palavras em outra ordem e procura também nas promoções já lidas
      const more = await Promise.all([
        ...orders(ws).map((t) => xboxSearch(t, "Windows.Xbox").catch(() => [])),
        xboxDealList("Xbox").catch(() => []),
      ]);
      const seen = new Set(found.map((x) => x.id));
      return [...found, ...more.flat().filter((x) => matches(x.title, ws) && !seen.has(x.id) && seen.add(x.id))];
    }
    if (p === "switch") return ninSearch(q, onReady);
    const hits = PS_CATALOG.filter((x) => matches(x.name, ws));
    const r = await pool(hits, 6, (x) => psProduct(x.id), onReady);
    if (hits.length && !r.ok.length) throw new Error("A PlayStation Store não respondeu");
    return r.ok.filter((x) => x !== null);
  };
  const products = await official().catch(() => null);
  const cards = toCards(p, products ?? [], nuuvem, (n) => matches(n.name, ws));
  if (!products && !cards.length) throw new Error("A loja não respondeu");
  emit({ cards, done: true });
}
