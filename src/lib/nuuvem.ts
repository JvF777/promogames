// Catálogo da Nuuvem (só roda no servidor). O robots.txt dela proíbe a página de busca (/catalog/search/)
// e libera o catálogo da página 1 à 10, então é só isso que lemos.
import { crawler, hours } from "./crawl";
import { norm } from "./norm";
import { parseNuuvem, type RawNuuvem } from "./nuuvem-parse";

export type NuuvemPlatform = "pc" | "xbox" | "nintendo";

const read = crawler<RawNuuvem>({
  name: "nuuvem",
  url: (page) => {
    const [platform, n] = page.split("/");
    return `https://www.nuuvem.com/br-pt/catalog/platforms/${platform}/sort/bestselling/sort-mode/desc/page/${n}`;
  },
  parse: parseNuuvem,
  pause: 8_000,
  refresh: hours(12),
  maxAge: hours(36),
  canBeEmpty: (page) => !page.endsWith("/1"), // o catálogo de cada plataforma tem menos de 10 páginas
});
const pagesOf = (p: NuuvemPlatform) => Array.from({ length: 10 }, (_, i) => `${p}/${i + 1}`);

const NOT_A_GAME = new Set(["coin", "coins", "minecoins", "credit", "credits", "creditos", "points", "pontos", "silver", "mes", "meses", "vp", "rp"]);
const isGame = (name: string) => {
  const k = norm(name);
  return !/gift ?card|cartao presente|game pass|v bucks|switch online/.test(k) && !k.split(" ").some((w) => NOT_A_GAME.has(w));
};

/** Os mais vendidos da plataforma que já estão guardados. `ok` = a maior parte do catálogo foi lida. */
export async function nuuvemCatalog(p: NuuvemPlatform): Promise<{ items: RawNuuvem[]; ok: boolean }> {
  const { items, ok } = await read(pagesOf(p));
  return { items: items.filter((n) => isGame(n.name)), ok };
}

/** Gift cards que apareceram nas páginas de catálogo já guardadas; não faz nenhum pedido novo. */
export async function nuuvemGiftCards(): Promise<RawNuuvem[]> {
  const { items } = await read([...pagesOf("pc"), ...pagesOf("xbox"), ...pagesOf("nintendo")], false);
  return items.filter((n) => !isGame(n.name));
}
