// Leitura educada de páginas de lojas (só roda no servidor), em segundo plano e guardada em disco.
//
// - um pedido por vez em cada loja, com pausa entre eles, e cada página só de tempos em tempos;
// - se a loja responder com erro (429 = pedidos demais), para tudo e espera, mesmo que o servidor reinicie;
// - se ela recusar o acesso (401 ou 403), só tenta de novo no dia seguinte;
// - nenhuma visita ao site espera pela loja: quem chega recebe o que já está guardado.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after } from "next/server";

const MIN = 60_000;
const HOUR = 60 * MIN;
const FIRST_WAIT = 30 * MIN;
const MAX_WAIT = 24 * HOUR;

type Saved<T> = { pages: Record<string, { at: number; items: T[] }>; blockedUntil: number; wait: number };
type Shared = { saved?: Promise<Saved<unknown>>; running: boolean };
// no globalThis para as rotas e o recarregamento do dev dividirem a mesma fila
const queues = ((globalThis as { __crawlers?: Record<string, Shared> }).__crawlers ??= {});

type Config<T> = {
  name: string; // nome do arquivo em .cache
  url: (page: string) => string;
  parse: (html: string) => T[];
  pause: number;
  refresh: number;
  maxAge: number; // preço mais velho que isso não é mostrado
  canBeEmpty?: (page: string) => boolean; // páginas depois do fim do catálogo vêm vazias
};

export const hours = (n: number) => n * HOUR;

export function crawler<T>(cfg: Config<T>) {
  const shared = (queues[cfg.name] ??= { running: false });
  // na Vercel só a pasta temporária aceita gravação; lá o que foi lido dura enquanto o servidor estiver de pé
  const dir =
    process.env.CRAWL_CACHE_DIR ||
    (process.env.VERCEL ? path.join(tmpdir(), "promogames") : path.join(/*turbopackIgnore: true*/ process.cwd(), ".cache"));
  const file = path.join(/*turbopackIgnore: true*/ dir, `${cfg.name}.json`);

  const load = () =>
    (shared.saved ??= readFile(file, "utf8")
      .then((t) => JSON.parse(t) as Saved<unknown>)
      .catch((): Saved<unknown> => ({ pages: {}, blockedUntil: 0, wait: 0 }))) as Promise<Saved<T>>;

  async function save(s: Saved<T>) {
    try {
      await mkdir(dir, { recursive: true });
      await writeFile(file, JSON.stringify(s));
    } catch (e) {
      console.warn(`${cfg.name}: não deu para gravar o cache:`, (e as Error).message);
    }
  }

  async function refresh(pages: string[], s: Saved<T>) {
    if (shared.running || Date.now() < s.blockedUntil) return;
    shared.running = true;
    try {
      for (const page of pages) {
        if (Date.now() - (s.pages[page]?.at ?? 0) < cfg.refresh) continue;
        let retryAfter = 0;
        let refused = false;
        try {
          const r = await fetch(cfg.url(page), { headers: { "User-Agent": "promogames/0.1" }, cache: "no-store", signal: AbortSignal.timeout(25_000) });
          retryAfter = (Number(r.headers.get("retry-after")) || 0) * 1000;
          refused = r.status === 401 || r.status === 403;
          if (!r.ok) throw new Error(`respondeu ${r.status}`);
          const items = cfg.parse(await r.text());
          if (!items.length && !cfg.canBeEmpty?.(page)) throw new Error(`veio sem produtos em ${page}`);
          s.pages[page] = { at: Date.now(), items };
          s.wait = 0;
          await save(s);
        } catch (e) {
          s.wait = refused ? MAX_WAIT : Math.min(MAX_WAIT, s.wait ? s.wait * 2 : FIRST_WAIT);
          s.blockedUntil = Date.now() + Math.max(s.wait, retryAfter);
          await save(s);
          console.warn(`${cfg.name} ${(e as Error).message}; nova tentativa depois de ${new Date(s.blockedUntil).toLocaleString("pt-BR")}`);
          return;
        }
        await new Promise((r) => setTimeout(r, cfg.pause));
      }
    } finally {
      shared.running = false;
    }
  }

  /** O que já está guardado. `ok` = ao menos metade das páginas; `busy` = ainda lendo agora. */
  return async function read(pages: string[], update = true): Promise<{ items: T[]; ok: boolean; busy: boolean }> {
    const s = await load();
    if (update) {
      const job = refresh(pages, s);
      // depois de responder, a Vercel congela o servidor: `after` pede para ela esperar a leitura terminar
      try {
        after(() => job);
      } catch {
        // fora de um pedido (no servidor próprio): a leitura segue sozinha
      }
    }
    const have = pages.map((p) => s.pages[p]).filter((x) => x && Date.now() - x.at < cfg.maxAge);
    const ok = have.length * 2 >= pages.length;
    return { items: have.flatMap((x) => x.items), ok, busy: have.length < pages.length && shared.running };
  };
}
