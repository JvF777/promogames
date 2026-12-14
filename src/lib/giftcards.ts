// Gift cards (só roda no servidor): Hype Games, GCM Games e Nuuvem (pela API do IsThereAnyDeal), sempre em reais.
import { clean, pct } from "./consoles";
import { crawler, hours } from "./crawl";
import { GIFT_BRANDS } from "./gift-brands";
import { itadGiftCards } from "./itad";
import { nuuvemGiftCards } from "./nuuvem";
import { GCM, HYPE, NUUVEM } from "./stores";
import type { GameCard, PriceRow, Store } from "./types";

type Gift = { name: string; price: number; normal: number; link: string };

/* ---------------- Hype Games ---------------- */

const HYPE_PAGES = [
  "valorant", "league-of-legends", "cartao-presente-playstation-store", "cartao-presente-xbox", "cartao-presente-nintendo-eshop",
  "roblox-robux", "fortnite", "free-fire", "google-play",
];

function parseHype(html: string): Gift[] {
  // os dados vêm em pedaços de texto dentro da página: emenda os pedaços e tira as barras
  const text = html.replace(/\\"/g, '"').replace(/"\]\)<\/script><script>self\.__next_f\.push\(\[1,"/g, "");
  const out = new Map<string, Gift>();
  const parts = text.split('"gtmProduct":');
  parts.slice(1).forEach((part, i) => {
    const field = (k: string) => part.slice(0, 900).match(new RegExp(`"${k}":(?:"([^"]*)"|([\\w.]+))`));
    const link = [...parts[i].matchAll(/"(\/br\/product\/[a-z0-9-]+)"/g)].at(-1)?.[1];
    const name = field("name")?.[1];
    const price = Number(field("currentPrice")?.[2]);
    // "avaliable" está escrito assim mesmo na loja
    if (!link || !name || !(price > 0) || field("currency")?.[1] !== "BRL" || field("avaliable")?.[2] !== "true") return;
    out.set(link, { name, price, normal: Number(field("originalPrice")?.[2]) || price, link: `https://www.hype.games${link}` });
  });
  return [...out.values()];
}

const hype = crawler<Gift>({ name: "hype", url: (p) => `https://hype.games/br/${p}`, parse: parseHype, pause: 2_000, refresh: hours(6), maxAge: hours(36) });

/* ---------------- GCM Games ---------------- */

const GCM_PAGES = [
  "gift-card-valorant-s199/", "video-game-/-gift-card-league-of-legends", "playstation-/-brasileiro/", "xbox-/-brasileiro/",
  "roblox/", "steam-s105/", "gift-card-freefire-diamantes-s177/",
];

function parseGcm(html: string): Gift[] {
  const list = html.slice(Math.max(0, html.indexOf('id="listagemProdutos"')));
  return list.split('class="listagem-item').slice(1).flatMap((h) => {
    const name = h.match(/title="([^"]*)"/)?.[1];
    const link = h.match(/href="(https:\/\/www\.gcmgames\.com\.br\/[^"]*)"/)?.[1];
    const price = Number(h.match(/data-sell-price="([\d.]+)"/)?.[1]); // sem preço = esgotado
    return name && link && price > 0 ? [{ name, link, price, normal: price }] : [];
  });
}

// o robots.txt da GCM pede 10 segundos entre os pedidos
const gcm = crawler<Gift>({ name: "gcm", url: (p) => `https://www.gcmgames.com.br/${p}`, parse: parseGcm, pause: 10_000, refresh: hours(12), maxAge: hours(36) });

/* ---------------- montagem ---------------- */

const toNumber = (s: string) => Number(s.replace(/\.(?=\d{3})/g, "").replace(",", "."));

/** Marca e valor a partir do nome; null se não for um cartão brasileiro reconhecido. */
function identify(name: string): { brand: string; amount: string; face: number | null; order: number } | null {
  if (/\b(usa|eua|ddp|b2b)\b|\+ nintendo|game pass|us\$/i.test(name)) return null;
  const brand = GIFT_BRANDS.find((b) => b.match.test(name));
  if (!brand) return null;
  if (brand.unit) {
    const n = name.match(/([\d.]+)\s*diamantes/i);
    return n && { brand: brand.id, amount: `${toNumber(n[1]).toLocaleString("pt-BR")} ${brand.unit}`, face: null, order: toNumber(n[1]) };
  }
  const reais = name.match(/R\$\s*(\d[\d.]*(?:,\d{2})?)/) ?? name.match(/(\d[\d.]*) reais/i); // a Nuuvem escreve "200 Reais"
  if (reais) {
    const face = toNumber(reais[1]);
    return { brand: brand.id, amount: `R$ ${face.toLocaleString("pt-BR", { minimumFractionDigits: face % 1 ? 2 : 0 })}`, face, order: face };
  }
  const points = name.match(/([\d.]+)\s*(VP|RP)\b/);
  return points && { brand: brand.id, amount: `${toNumber(points[1]).toLocaleString("pt-BR")} ${points[2]}`, face: null, order: toNumber(points[1]) };
}

/** Se a API falhar, usa os cartões que apareceram no catálogo da Nuuvem já guardado. */
const nuuvemGifts = (): Promise<Gift[]> =>
  itadGiftCards().catch(async () => (await nuuvemGiftCards()).map((x) => ({ name: x.name, price: x.price, normal: x.normal, link: x.url })));

async function allGifts(): Promise<{ cards: GameCard[]; busy: boolean; ready: boolean }> {
  const [h, g, n] = await Promise.all([hype(HYPE_PAGES), gcm(GCM_PAGES), nuuvemGifts()]);
  const found = new Map<string, { card: GameCard; order: number }>();
  const add = (store: Store, list: Gift[], payment?: string) => {
    for (const x of list) {
      const id = identify(x.name);
      if (!id) continue;
      const key = `gift:${id.brand}:${id.amount}`;
      const label = GIFT_BRANDS.find((b) => b.id === id.brand)!.label;
      const normal = Math.max(x.price, id.face ?? x.normal);
      const over = id.face !== null && x.price > id.face;
      const row: PriceRow = {
        store,
        price: x.price,
        normal,
        savings: pct(x.price, normal),
        link: x.link,
        note: over ? "Acima do valor do cartão" : payment && x.price < x.normal ? payment : null,
      };
      const entry = found.get(key) ?? { card: { key, title: `${label} ${id.amount}`, image: "", fallback: "", gift: { brand: id.brand, amount: id.amount }, rows: [] }, order: id.order };
      const same = entry.card.rows.findIndex((r) => r.store.id === store.id);
      if (same < 0) entry.card.rows.push(row);
      else if (row.price < entry.card.rows[same].price) entry.card.rows[same] = row;
      found.set(key, entry);
    }
  };
  add(HYPE, h.items, "Pagando no Pix");
  add(GCM, g.items);
  add(NUUVEM, n);

  const rank = (c: GameCard) => GIFT_BRANDS.findIndex((b) => b.id === c.gift!.brand);
  const sorted = [...found.values()].sort((a, b) => rank(a.card) - rank(b.card) || a.order - b.order);
  const cards = sorted.map((x) => x.card);
  cards.forEach((c) => c.rows.sort((a, b) => a.price - b.price));
  return { cards, busy: h.busy || g.busy, ready: h.ok || g.ok };
}

export async function giftDeals(brand: string): Promise<{ cards: GameCard[]; pages: number; busy: boolean }> {
  const { cards, busy, ready } = await allGifts();
  if (!cards.length && !busy && !ready) throw new Error("As lojas de gift card não responderam");
  return { cards: brand ? cards.filter((c) => c.gift!.brand === brand) : cards, pages: 1, busy };
}

const ALIASES: Record<string, string> = { lol: "league of legends", psn: "playstation", riot: "", gift: "", card: "", cards: "", giftcard: "", cartao: "", presente: "", eshop: "nintendo", apple: "app store", battlenet: "blizzard" };

export async function giftSearch(q: string): Promise<{ cards: GameCard[]; busy: boolean }> {
  const { cards, busy } = await allGifts();
  const asked = clean(q).split(" ");
  const ws = asked.flatMap((w) => (ALIASES[w] ?? w).split(" ")).filter(Boolean);
  const riot = asked.includes("riot");
  return {
    busy,
    cards: cards.filter((c) => {
      const title = clean(c.title).split(" ");
      return (!riot || ["valorant", "lol", "riot"].includes(c.gift!.brand)) && ws.every((w) => title.some((t) => (/^\d+$/.test(w) ? t === w : t.startsWith(w))));
    }),
  };
}
