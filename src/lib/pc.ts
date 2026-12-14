// Preços de PC (só roda no servidor). Só lojas que cobram em reais, com o preço lido da versão brasileira.
import { cacheLife } from "next/cache";
import {
  gameKey,
  matches,
  isNew,
  pct,
  pickFeatured,
  pickReleases,
  queryWords,
  sortAndPage,
  xboxDealList,
  xboxSearch,
  type DealsQuery,
  type Product,
} from "./consoles";
import { getJSON } from "./http";
import { itadApps, itadDeals, itadIds, itadNames, itadPrices, type ItadOffer } from "./itad";
import type { Emit } from "./parts";
import { pool } from "./pool";
import { GOG, ITAD_STORES, MICROSOFT, STEAM } from "./stores";
import type { Comparison, GameCard, PriceRow, Store } from "./types";

type Offer = Product & { store: Store; hero?: string; note?: string | null; edition?: string };

/* ---------------- Steam ---------------- */

const entities: Record<string, string> = { amp: "&", quot: '"', lt: "<", gt: ">", "#39": "'", "#039": "'", nbsp: " " };
const decode = (s: string) => s.replace(/&(#?\w+);/g, (m, e) => entities[e] ?? m).trim();
/** "R$1.299,90" -> 1299.9; null se não for um preço em reais. */
const reais = (s: string | undefined) => {
  const m = s?.match(/R\$\s*([\d.]+(?:,\d+)?)/);
  return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : null;
};

type Extra = { image?: string; hero?: string; option?: string; cents?: number; released?: number };

const EDITION = /\b(ultimate|deluxe|gold|premium|complete|definitive|bundle|conjunto|pacote)\b/i;

/** Arte em alta resolução, data de lançamento e a edição a que o preço se refere; a página de busca não traz nada disso. */
async function steamExtras(ids: string[]): Promise<Map<string, Extra>> {
  type Assets = Partial<Record<"asset_url_format" | "header" | "header_2x" | "main_capsule" | "main_capsule_2x" | "library_hero", string>>;
  type Item = {
    appid: number;
    assets?: Assets;
    release?: { steam_release_date?: number; original_release_date?: number };
    best_purchase_option?: { purchase_option_name?: string; final_price_in_cents?: string };
  };
  const input = {
    ids: ids.map((id) => ({ appid: Number(id) })),
    context: { language: "brazilian", country_code: "BR" },
    data_request: { include_assets: true, include_release: true },
  };
  const j = await getJSON<{ response: { store_items?: Item[] } }>(
    `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`,
  );
  return new Map(
    (j.response.store_items ?? []).map((i) => {
      const a = i.assets ?? {};
      const url = (name?: string) =>
        name && a.asset_url_format ? `https://shared.akamai.steamstatic.com/store_item_assets/${a.asset_url_format.replace("${FILENAME}", name)}` : undefined;
      const date = i.release?.original_release_date || i.release?.steam_release_date;
      return [
        String(i.appid),
        {
          image: url(a.header_2x ?? a.main_capsule_2x ?? a.main_capsule ?? a.header), // header simples tem só 460 px
          hero: url(a.main_capsule_2x ?? a.library_hero ?? a.main_capsule),
          released: date && date * 1000,
          option: i.best_purchase_option?.purchase_option_name,
          cents: Number(i.best_purchase_option?.final_price_in_cents),
        },
      ] as const;
    }),
  );
}

/** A lista como vem na página da Steam: nome e preço, com a capa pequena. */
async function readSteam(query: string): Promise<Offer[]> {
  const j = await getJSON<{ success: number; results_html: string }>(
    `https://store.steampowered.com/search/results/?${query}&category1=998&cc=br&l=brazilian&infinite=1`,
  );
  if (!j.success) throw new Error("A Steam não respondeu");
  return j.results_html
    .split("<a href=")
    .slice(1)
    .flatMap((h): Offer[] => {
      const id = h.match(/data-ds-appid="(\d+)"/)?.[1];
      const title = h.match(/class="title">([^<]*)</)?.[1];
      const final = h.match(/class="discount_final_price([^"]*)">([^<]*)</);
      if (!id || !title || !final) return []; // sem preço: ainda não lançado ou fora de venda
      const price = final[1].includes("free") ? 0 : reais(final[2]);
      if (price === null) return [];
      const thumb = h.match(/<img src="([^"]+)"/)?.[1] ?? "";
      const normal = reais(h.match(/class="discount_original_price">([^<]*)</)?.[1]) ?? price;
      return [
        {
          store: STEAM,
          id,
          title: decode(title),
          image: thumb,
          fallback: thumb,
          price,
          normal: Math.max(price, normal),
          link: `https://store.steampowered.com/app/${id}/?l=brazilian`,
        },
      ];
    });
}

/** Completa com a capa grande, a data e a edição. */
async function addExtras(found: Offer[]): Promise<Offer[]> {
  const extras = found.length ? await steamExtras(found.map((x) => x.id)).catch(() => new Map<string, Extra>()) : new Map<string, Extra>();
  return found.map((x) => {
    const { option, cents, ...art } = extras.get(x.id) ?? {};
    // às vezes a Steam mostra no jogo o preço de uma edição maior que está em promoção
    const other = option && cents === Math.round(x.price * 100) && EDITION.test(option) && !EDITION.test(x.title);
    return { ...x, ...art, image: art.image ?? x.image, edition: other ? option : undefined };
  });
}

async function steamList(query: string): Promise<Offer[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  return addExtras(await readSteam(query));
}

// na busca as duas etapas ficam separadas: as outras lojas só precisam da primeira
async function steamSearch(term: string): Promise<Offer[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  return readSteam(`term=${term}&start=0&count=50`);
}
/** Número na Steam do jogo com este nome; `key` diz quando dois nomes são o mesmo jogo. */
export async function steamFind(title: string, key: (t: string) => string): Promise<string | null> {
  const want = key(title);
  if (!want) return null;
  const found = await steamSearch(want).catch(() => [] as Offer[]);
  return found.find((o) => key(o.title) === want)?.id ?? null;
}
async function steamDetails(found: Offer[]): Promise<Offer[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  return addExtras(found);
}

/* ---------------- GOG ---------------- */

type GogMoney = { amount: string; currency: string };
type GogProduct = { id: string; title: string; storeLink: string; coverHorizontal?: string; price?: { finalMoney: GogMoney; baseMoney: GogMoney } | null };

async function gogList(query: string): Promise<Offer[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  const j = await getJSON<{ products: GogProduct[] }>(
    `https://catalog.gog.com/v1/catalog?limit=48&countryCode=BR&currencyCode=BRL&locale=en-US&productType=in:game,pack&${query}`,
  );
  return j.products.flatMap((p) => {
    if (p.price?.finalMoney.currency !== "BRL" || /\b(tool|red)kit\b|\bdemo\b/i.test(p.title)) return [];
    const price = Number(p.price.finalMoney.amount);
    const full = p.coverHorizontal ?? "";
    return [
      {
        store: GOG,
        id: p.id,
        title: p.title,
        image: full.replace(/\.(png|jpg)$/, "_product_tile_extended_432x243_2x.jpg"),
        hero: full.replace(/\.(png|jpg)$/, "_1600.jpg"),
        fallback: full.replace(/\.png$/, ".jpg"),
        price,
        normal: Math.max(price, Number(p.price.baseMoney.amount)),
        link: p.storeLink,
        note: "Sem DRM",
      },
    ];
  });
}

/* ---------------- Microsoft Store ---------------- */

const microsoft = (list: Product[]): Offer[] => list.map((p) => ({ ...p, store: MICROSOFT }));

/* ---------------- IsThereAnyDeal ---------------- */

/** Jogo na API -> o mesmo jogo na lista da Steam. Se a API falhar, sobra casar pelo nome. */
async function steamGames(steam: Offer[]): Promise<Map<string, Offer>> {
  const byApp = new Map(steam.map((o) => [o.id, o]));
  const apps = [...byApp.keys()];
  const groups = Array.from({ length: Math.ceil(apps.length / 100) }, (_, i) => apps.slice(i * 100, i * 100 + 100));
  const { ok } = await pool(groups, 2, itadIds);
  return new Map(ok.flat().flatMap(([app, game]) => (byApp.has(app) ? [[game, byApp.get(app)!] as const] : [])));
}

/** Usa o nome da Steam quando é o mesmo jogo, para as ofertas caírem no mesmo card. */
const named = (list: ItadOffer[], games: Map<string, Offer>): Offer[] => list.map((o) => ({ ...o, title: games.get(o.game)?.title ?? o.title }));

/** Promoções da API com a arte da Steam, que é maior que a da API (600 px). */
async function apiDeals(store: string, offset: number): Promise<(ItadOffer & { hero?: string })[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 14400 });
  const list = await itadDeals(store, offset);
  const apps = new Map(await itadApps([...new Set(list.map((o) => o.game))]).catch(() => []));
  const ids = [...new Set(apps.values())];
  const groups = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, i * 100 + 100));
  const art = new Map((await pool(groups, 2, steamExtras)).ok.flatMap((m) => [...m]));
  return list.map((o) => {
    const a = art.get(apps.get(o.game) ?? "");
    return a?.image ? { ...o, image: a.image, fallback: o.image, hero: a.hero } : o;
  });
}

/* ---------------- montagem ---------------- */

const toRow = (o: Offer): PriceRow => ({
  store: o.store,
  price: o.price,
  normal: o.normal,
  savings: pct(o.price, o.normal),
  link: o.link,
  note: o.note,
  edition: o.edition,
});

const fromItad = new Set(ITAD_STORES.map((s) => s.store.id));

/** Uma linha por loja: vale a primeira, que é a mais relevante. Nas lojas da API, a oferta mais barata. */
function addRow(rows: PriceRow[], o: Offer) {
  const i = rows.findIndex((r) => r.store.id === o.store.id);
  if (i < 0) rows.push(toRow(o));
  else if (fromItad.has(o.store.id) && o.price < rows[i].price) rows[i] = toRow(o);
}

/** Junta as ofertas do mesmo jogo em um card. A ordem da lista é mantida e a capa é a da primeira loja. */
function toCards(offers: Offer[]): GameCard[] {
  const byGame = new Map<string, GameCard>();
  for (const o of offers) {
    const k = gameKey(o.title);
    if (!k) continue;
    const card = byGame.get(k);
    if (card) addRow(card.rows, o);
    else
      byGame.set(k, {
        key: `pc:${k}`,
        title: o.title,
        image: o.image,
        fallback: o.fallback ?? o.image,
        square: o.square,
        hero: o.hero,
        released: o.released,
        pc: true,
        rows: [toRow(o)],
      });
  }
  const cards = [...byGame.values()];
  cards.forEach((c) => c.rows.sort((a, b) => a.price - b.price));
  return cards;
}

const STEAM_PAGES = [0, 100, 200, 300, 400, 500].map((start) => `specials=1&start=${start}&count=100`);
const ITAD_OFFSETS = [0, 200, 400];
const GOG_PAGES = [1, 2, 3, 4, 5, 6].map((page) => `discounted=eq:true&order=desc:trending&page=${page}`);

export async function pcDeals(q: DealsQuery & { store: string }): Promise<{ cards: GameCard[]; pages: number; othersOk: boolean; featured: GameCard[] }> {
  const { cards, othersOk, popular } = await pcCatalog(q.store);
  return { ...sortAndPage(cards, q), othersOk, featured: pickFeatured(cards.filter((c) => popular.has(c.key))) };
}

/** Todas as ofertas de PC. `popular` = cards do topo da Steam. */
export async function pcCatalog(store = ""): Promise<{ cards: GameCard[]; othersOk: boolean; popular: Set<string> }> {
  const q = { store };
  const want = (s: Store) => !q.store || q.store === s.id;
  const none = { ok: [] as Offer[][], failed: 0 };
  const [steam, gog, ms, others] = await Promise.all([
    want(STEAM) ? pool(STEAM_PAGES, 2, steamList) : none,
    want(GOG) ? pool(GOG_PAGES, 2, gogList) : none,
    want(MICROSOFT) ? xboxDealList("PC").then(microsoft, () => null) : [],
    !q.store || fromItad.has(q.store) ? pool(ITAD_OFFSETS, 2, (offset) => apiDeals(q.store, offset)) : { ok: [] as ItadOffer[][], failed: 0 },
  ]);
  const other = named(others.ok.flat(), others.ok.length ? await steamGames(steam.ok.flat()) : new Map());
  const lists: [Offer[], number][] = [
    [steam.ok.flat(), 4],
    [ms ?? [], 1],
    [gog.ok.flat(), 2],
    [other, 2],
  ];
  if ((steam.failed || gog.failed || others.failed || !ms) && lists.every(([l]) => !l.length)) throw new Error("As lojas não responderam");

  // intercala as lojas, com mais peso para a Steam, para a primeira página não ser de uma só
  const queues = lists.map(([list, n]) => ({ list: list.filter((o) => o.price < o.normal), n }));
  const mixed: Offer[] = [];
  for (let turn = 0; queues.some((x) => turn * x.n < x.list.length); turn++) {
    for (const x of queues) mixed.push(...x.list.slice(turn * x.n, (turn + 1) * x.n));
  }
  const cards = toCards(mixed);
  // a ordem da Steam é a de popularidade, então a vitrine sai do topo dela
  const popular = new Set((steam.ok[0] ?? []).map((o) => `pc:${gameKey(o.title)}`));
  return { cards, othersOk: !others.failed, popular };
}

const TOP_PAGES = [0, 100, 200, 300].map((start) => `filter=topsellers&start=${start}&count=100`);

/** Nome do jogo -> número dele na Steam, das listas de ofertas e de mais vendidos. */
export async function steamIndex(): Promise<Map<string, string>> {
  const { ok } = await pool([...STEAM_PAGES, ...TOP_PAGES], 2, steamList);
  return new Map(ok.flat().map((o) => [gameKey(o.title), o.id]));
}

/** Jogos que a Steam mostra como lançados há mais tempo. */
export async function oldGames(): Promise<Set<string>> {
  const { ok } = await pool([...STEAM_PAGES, ...TOP_PAGES], 2, steamList);
  return new Set(ok.flat().flatMap((o) => (o.released && !isNew(o.released) ? [gameKey(o.title)] : [])));
}

/** Lançamentos dos últimos meses, entre os mais vendidos da Steam, com desconto em alguma das lojas. */
export async function pcReleases(): Promise<GameCard[]> {
  const top = await pool(TOP_PAGES, 2, steamList);
  if (!top.ok.length) throw new Error("A Steam não respondeu");
  const recent = top.ok.flat().filter((o) => isNew(o.released) && o.price > 0);
  const keys = new Set(recent.map((o) => gameKey(o.title)));
  const games = await steamGames(recent);
  const [api, ms, gog] = await Promise.all([
    itadPrices([...games].map(([id, o]) => ({ id, title: o.title, image: o.image }))).catch(() => [] as ItadOffer[]),
    xboxDealList("PC").then(microsoft, () => [] as Offer[]),
    pool(GOG_PAGES, 2, gogList),
  ]);
  const others = [...named(api, games), ...ms, ...gog.ok.flat()].filter((o) => keys.has(gameKey(o.title)));
  return pickReleases(toCards([...recent, ...others]));
}

const OTHERS = "Epic, EA, Nuuvem e outras";

type Found = { offers: Offer[]; failed: string[]; done: boolean };

/**
 * Procura nas lojas de PC e avisa a cada uma que responde, com tudo o que já chegou.
 * Uma loja fora do ar não derruba as outras. Com `steamFirst`, nada sai antes da Steam: a ordem e as
 * capas são as dela, e as outras lojas só acrescentam, sem trocar os cards de lugar.
 */
async function findOffers(q: string, steamFirst: boolean, onFound: (f: Found) => void): Promise<void> {
  const text = q.toLowerCase().replace(/’/g, "'").replace(/[™®©]/g, "").replace(/\s+/g, " ").trim();
  const term = encodeURIComponent(text);
  const failed: string[] = [];
  const lists: Offer[][] = [];
  let left = 4;
  let held = steamFirst;
  const ask = async (name: string, p: Promise<Offer[]>) => {
    const list = await p.catch(() => {
      failed.push(name);
      return [] as Offer[];
    });
    if (name === STEAM.name) {
      lists.unshift(list);
      held = false;
    } else lists.push(list);
    left--;
    if (failed.length === 4) throw new Error("As lojas não responderam");
    if (!held) onFound({ offers: lists.flat(), failed: [...failed], done: !left });
  };

  const found = steamSearch(term);
  const fromApi = async () => {
    const [byName, games] = await Promise.all([itadNames(text), found.then(steamGames, () => new Map<string, Offer>())]);
    const have = new Set(byName.map((g) => g.id));
    const known = [...games].filter(([id]) => !have.has(id)).map(([id, o]) => ({ id, title: o.title, image: o.image }));
    return named(await itadPrices([...byName, ...known]), games);
  };
  await Promise.all([
    ask(STEAM.name, found.then(steamDetails)),
    ask(GOG.name, gogList(`order=desc:score&query=like:${term}`)),
    ask(MICROSOFT.name, xboxSearch(text, "Windows.Desktop").then(microsoft)),
    ask(OTHERS, fromApi()),
  ]);
}

export async function pcSearch(q: string, emit: Emit<{ cards: GameCard[]; othersOk: boolean }>): Promise<void> {
  const ws = queryWords(q);
  if (!ws.length) return emit({ cards: [], othersOk: true, done: true });
  await findOffers(q, true, ({ offers, failed, done }) => emit({ cards: toCards(offers.filter((o) => matches(o.title, ws))), othersOk: !failed.includes(OTHERS), done }));
}

/** O mesmo jogo em todas as lojas de PC, do menor para o maior preço. */
export async function pcCompare(title: string, emit: Emit<Comparison>): Promise<void> {
  const k = gameKey(title);
  await findOffers(title, false, ({ offers, failed, done }) => {
    const rows: PriceRow[] = [];
    offers.filter((o) => gameKey(o.title) === k).forEach((o) => addRow(rows, o));
    // uma edição maior em promoção pode sair mais barata que a comum; entra com o nome dela
    for (const o of offers) {
      const extra = gameKey(o.title);
      if (fromItad.has(o.store.id) && extra.startsWith(`${k} `) && /^(digital )?(ultimate|deluxe|gold|premium|complete) edition$/.test(extra.slice(k.length + 1)))
        addRow(rows, { ...o, edition: o.title });
    }
    emit({ rows: rows.sort((a, b) => a.price - b.price), failed, done });
  });
}
