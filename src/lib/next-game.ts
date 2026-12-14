// Próximo jogo (só roda no servidor): dá uma nota a cada jogo em promoção conforme as respostas da pessoa.
// O gosto de cada jogo vem da Steam (marcadores, modos de jogo e avaliações) e, nos consoles, também da loja.
import { cacheLife } from "next/cache";
import { consoleCatalog, gameKey, type StoreTraits } from "./consoles";
import { getJSON } from "./http";
import { GENRES, type Answers, type Genre, type Pick, type Style } from "./next-game-quiz";
import { pcCatalog, steamIndex } from "./pc";
import { baseKey, scoresFor } from "./metacritic";
import { pool } from "./pool";
import type { GameCard } from "./types";

type Traits = { genres: Set<Genre>; styles: Set<Style>; solo?: boolean; friends?: boolean; rating?: number; ratingFrom?: string };

/* ---------------- o que cada jogo é ---------------- */

const GENRE_MATCH: Record<Genre, RegExp> = {
  acao: /^(action|hack and slash|souls-like|beat 'em up|spectacle fighter|fighting|martial arts|acao e aventura|luta)$|^ACTION$|^FIGHTING$/i,
  aventura: /^(adventure|action-adventure|open world|story rich|exploration|metroidvania|narrative|choices matter|acao e aventura)$|^ADVENTURE$/i,
  rpg: /^(rpg|action rpg|jrpg|crpg|party-based rpg|turn-based rpg|role playing|role-playing|dungeon crawler)$|^ROLE_PLAYING$|^RPG$/i,
  tiro: /^(shooter|fps|third-person shooter|looter shooter|shoot 'em up|hero shooter|tiro)$|^SHOOTING$/i,
  estrategia: /^(strategy|rts|turn-based strategy|grand strategy|4x|tower defense|turn-based tactics|card game|deckbuilding|tactical|estrategia)$|^STRATEGY$/i,
  corrida: /^(racing|sports|football \(soccer\)|soccer|driving|basketball|automobile sim|corrida e voo|esportes)$|^RACING$|^SPORTS$/i,
  terror: /^(horror|survival horror|psychological horror|terror)$/i,
  casual: /^(casual|simulation|building|farming sim|life sim|cozy|puzzle|city builder|sandbox|crafting|colony sim|relaxing|simulacao|quebra-cabeca e curiosidades|familia e criancas)$|^PUZZLE$|^SIMULATION$|^PARTY$/i,
};

const STYLE_MATCH: Record<Style, RegExp> = {
  rapido: /^(roguelike|roguelite|arcade|short|casual|party|pvp|competitive|card game|puzzle|fighting|sports|racing|esportes|corrida e voo|luta)$|^PUZZLE$|^PARTY$|^SPORTS$|^RACING$|^FIGHTING$/i,
  historia: /^(story rich|narrative|choices matter|cinematic|visual novel|linear|adventure|action-adventure|acao e aventura)$|^ADVENTURE$/i,
  longo: /^(open world|rpg|jrpg|action rpg|sandbox|survival|crafting|massively multiplayer|mmorpg|grand strategy|base building|colony sim|farming sim|life sim|4x|city builder)$|^ROLE_PLAYING$|^RPG$/i,
};

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const classify = (words: string[], traits: Traits) => {
  for (const w of words) {
    const k = /^[A-Z_]+$/.test(w) ? w : plain(w); // códigos da Nintendo ficam em maiúsculas
    for (const g of GENRES) if (GENRE_MATCH[g.id].test(k)) traits.genres.add(g.id);
    for (const s of Object.keys(STYLE_MATCH) as Style[]) if (STYLE_MATCH[s].test(k)) traits.styles.add(s);
  }
};

/* ---------------- Steam ---------------- */

async function steamTagNames(): Promise<Record<number, string>> {
  "use cache";
  cacheLife("days");
  const j = await getJSON<{ response: { tags: { tagid: number; name: string }[] } }>("https://api.steampowered.com/IStoreService/GetTagList/v1/?language=english");
  return Object.fromEntries(j.response.tags.map((t) => [t.tagid, t.name]));
}

type SteamFacts = { tags: string[]; players: number[]; rating?: number };

async function steamFacts(ids: string[]): Promise<Record<string, SteamFacts>> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 86400, expire: 604800 });
  type Item = {
    appid: number;
    tags?: { tagid: number }[];
    reviews?: { summary_filtered?: { percent_positive?: number; review_count?: number } };
    categories?: { supported_player_categoryids?: number[] };
  };
  const names = await steamTagNames();
  const input = {
    ids: ids.map((id) => ({ appid: Number(id) })),
    context: { language: "english", country_code: "BR" },
    data_request: { include_tag_count: 12, include_reviews: true, include_categories: true },
  };
  const j = await getJSON<{ response: { store_items?: Item[] } }>(
    `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`,
  );
  return Object.fromEntries(
    (j.response.store_items ?? []).map((i) => {
      const r = i.reviews?.summary_filtered;
      return [
        String(i.appid),
        {
          tags: (i.tags ?? []).flatMap((t) => (names[t.tagid] ? [names[t.tagid]] : [])),
          players: i.categories?.supported_player_categoryids ?? [],
          rating: r?.percent_positive != null && (r.review_count ?? 0) >= 50 ? r.percent_positive : undefined, // poucas avaliações não dizem muito
        },
      ];
    }),
  );
}

/** Em blocos de 100 e em ordem, para o mesmo bloco servir a todas as buscas. */
async function allSteamFacts(ids: string[]): Promise<Map<string, SteamFacts>> {
  const sorted = [...new Set(ids)].sort();
  const blocks = Array.from({ length: Math.ceil(sorted.length / 100) }, (_, i) => sorted.slice(i * 100, i * 100 + 100));
  const { ok } = await pool(blocks, 2, steamFacts);
  return new Map(ok.flatMap((m) => Object.entries(m)));
}

const SOLO = [2];
const FRIENDS = [1, 9, 24, 27, 36, 37, 38, 39, 47, 48, 49]; // multijogador, cooperativo, tela dividida, online e rede local

function fromSteam(f: SteamFacts, t: Traits) {
  classify(f.tags, t);
  if (f.players.length) {
    t.solo = f.players.some((p) => SOLO.includes(p));
    t.friends = f.players.some((p) => FRIENDS.includes(p));
  }
  if (f.rating != null) {
    t.rating = f.rating;
    t.ratingFrom = "Steam";
  }
}

function fromStore(s: StoreTraits, t: Traits, store: string) {
  classify(s.genres, t);
  if (t.friends == null && s.multiplayer != null) {
    t.friends = s.multiplayer;
    t.solo = true;
  }
  if (t.rating == null && s.rating != null) {
    t.rating = Math.round(s.rating);
    t.ratingFrom = store;
  }
}

/* ---------------- nota ---------------- */

function score(card: GameCard, t: Traits, a: Answers): Pick | null {
  const best = card.rows[0];
  if (!(best.savings > 0) || (a.max && best.price > Number(a.max))) return null;
  const why: string[] = [];
  let points = 0;

  const hits = GENRES.filter((g) => a.genres.includes(g.id) && t.genres.has(g.id));
  if (a.genres.length) {
    if (!hits.length) return null; // sem nada do que a pessoa gosta, nem entra na roleta
    points += 32 + 13 * Math.min(1, (hits.length - 1) / 2);
    why.push(hits.map((g) => g.label).join(", "));
  } else points += 30;

  if (a.mode === "amigos") {
    if (t.friends === false) return null;
    points += t.friends ? 20 : 6;
    if (t.friends) why.push("Dá para jogar com amigos");
  } else if (a.mode === "solo") {
    points += t.solo === false ? 0 : t.solo ? 20 : 10;
    if (t.solo && !t.friends) why.push("Feito para jogar sozinho");
  } else points += 20;

  if (a.style && a.style !== "tanto") {
    points += t.styles.has(a.style) ? 15 : t.styles.size ? 2 : 6;
    if (t.styles.has(a.style)) why.push(a.style === "rapido" ? "Bom para partidas rápidas" : a.style === "historia" ? "Tem uma boa história" : "Rende muitas horas");
  } else points += 15;

  if (t.rating != null) {
    points += 15 * Math.min(1, Math.max(0, (t.rating - 60) / 35));
    if (t.rating >= 80) why.push(t.ratingFrom === "Steam" ? `${t.rating}% de avaliações positivas na Steam` : `Nota ${(t.rating / 20).toFixed(1).replace(".", ",")} na ${t.ratingFrom}`);
  } else points += 6;

  points += 5 * (best.savings / 100);
  why.push(`${best.savings}% de desconto`);
  return { card, match: Math.min(99, Math.round(points)), why };
}

/** Os jogos que mais combinam, do melhor para o pior. */
export async function nextGames(a: Answers): Promise<{ picks: Pick[]; total: number }> {
  const base = a.platform === "pc" ? await pcCatalog() : await consoleCatalog(a.platform);
  const store = "traits" in base ? base.traits : new Map<string, StoreTraits>();
  const index = new Map([...(await steamIndex().catch(() => new Map<string, string>()))].map(([k, id]) => [baseKey(k), id]));

  // número na Steam: pelo link da Steam no card ou pelo nome
  const appOf = (c: GameCard) => c.rows.find((r) => r.store.id === "steam")?.link.match(/\/app\/(\d+)/)?.[1] ?? index.get(baseKey(c.title));
  const apps = new Map(base.cards.flatMap((c) => {
    const id = appOf(c);
    return id ? [[c.key, id] as const] : [];
  }));
  const facts = await allSteamFacts([...apps.values()]).catch(() => new Map<string, SteamFacts>());
  const storeName = a.platform === "xbox" ? "loja do Xbox" : "Nintendo eShop";

  const picks = base.cards.flatMap((c) => {
    const t: Traits = { genres: new Set(), styles: new Set() };
    const f = facts.get(apps.get(c.key) ?? "");
    if (f) fromSteam(f, t);
    const s = store.get(c.key);
    if (s) fromStore(s, t, storeName);
    if (!f && !s) return []; // sem saber nada do jogo, não dá para dizer que combina
    const p = score(c, t, a);
    return p ? [p] : [];
  });
  picks.sort((x, y) => y.match - x.match || y.card.rows[0].savings - x.card.rows[0].savings);
  const top = picks.slice(0, 12);

  // nota do Metacritic dos que vão para a roleta
  await pool(top, 4, async (p) => {
    const m = (await scoresFor({ title: p.card.title, app: apps.get(p.card.key) }).catch(() => null))?.metacritic;
    if (!m) return;
    p.metacritic = m;
    if (m.score >= 75) p.why.splice(p.why.length - 1, 0, `Nota ${m.score} no Metacritic`);
  });
  return { picks: top, total: picks.length };
}
