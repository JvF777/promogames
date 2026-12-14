"use client";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import { ArrowLeft, Loader2, SearchX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReveal, useScrollRefresh } from "@/lib/gsap";
import { isPlatform, PLATFORMS, type Platform } from "@/lib/platforms";
import { readParts } from "@/lib/read-parts";
import { PC_STORES } from "@/lib/stores";
import type { GameCard as Card } from "@/lib/types";
import { Filters, type FilterState } from "./Filters";
import { CardSkeleton, GameCard } from "./GameCard";
import { GameModal } from "./GameModal";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { Hero } from "./Hero";
import { Mascot } from "./Mascot";
import { NextGame } from "./NextGame";
import { pickDrops, PriceDrops } from "./PriceDrops";
import { Releases } from "./Releases";
import { StoreStrip } from "./StoreStrip";

type Mode = { kind: "deals" } | { kind: "search"; q: string };
const DEFAULT_FILTERS: FilterState = { sort: "top", store: "", max: "" };

type Result = { cards: Card[]; pages?: number; othersOk?: boolean; featured?: Card[]; busy?: boolean };

async function getJSON<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Erro");
  return j;
}

export function App() {
  const [platform, setPlatformState] = useState<Platform | null>(null); // null até ler o endereço da página
  const [next, setNext] = useState(false); // aba "Próximo jogo"
  const [mode, setMode] = useState<Mode>({ kind: "deals" });
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [cards, setCards] = useState<Card[]>([]);
  const [featured, setFeatured] = useState<Card[]>([]);
  const [drops, setDrops] = useState<Card[]>([]);
  const [busy, setBusy] = useState(false); // o servidor ainda está lendo as lojas de gift card
  const [arriving, setArriving] = useState(false); // a busca já mostra jogos, mas ainda faltam lojas
  const [tick, setTick] = useState(0);
  const [othersOk, setOthersOk] = useState(false);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Card | null>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const listRef = useRef(""); // lista na tela; descarta um "carregar mais" que chegou atrasado

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const fromUrl = q.get("plataforma");
    setPlatformState(isPlatform(fromUrl) ? fromUrl : "pc");
    setNext(q.get("aba") === "proximo-jogo");
  }, []);

  // a logo volta para o começo de tudo
  useEffect(() => {
    const home = () => {
      setNext(false);
      setMode({ kind: "deals" });
      setFilters(DEFAULT_FILTERS);
      setOpen(null);
      if (platform !== "pc") {
        setPlatformState("pc");
        setCards([]);
        setFeatured([]);
        setDrops([]);
        setBusy(false);
        setLoading(true);
      }
      history.replaceState(null, "", location.pathname);
      scrollTo({ top: 0, behavior: "smooth" });
    };
    addEventListener("promogames:inicio", home);
    return () => removeEventListener("promogames:inicio", home);
  }, [platform]);

  // trocar de plataforma mantém a busca e zera os filtros, que mudam de uma para outra
  const setPlatform = (p: Platform | "next") => {
    if (p === "next") {
      setNext(true);
      scrollTo({ top: 0 });
      return history.replaceState(null, "", "?aba=proximo-jogo");
    }
    if (next) {
      setNext(false);
      scrollTo({ top: 0 });
      if (p === platform) return history.replaceState(null, "", p === "pc" ? location.pathname : `?plataforma=${p}`);
    }
    if (p === platform) return;
    setPlatformState(p);
    setFilters(DEFAULT_FILTERS);
    setCards([]);
    setFeatured([]);
    setDrops([]);
    setBusy(false);
    setLoading(true);
    history.replaceState(null, "", p === "pc" ? location.pathname : `?plataforma=${p}`);
  };

  // ofertas (recarrega quando os filtros mudam)
  useEffect(() => {
    if (mode.kind !== "deals" || !platform) return;
    const ctrl = new AbortController();
    setLoading(true);
    setArriving(false);
    setError(null);
    const p = new URLSearchParams({ platform, sort: filters.sort, store: filters.store, max: filters.max, page: "0" });
    listRef.current = p.toString();
    getJSON<Result>(`/api/deals?${p}`, ctrl.signal)
      .then((d) => {
        setCards(d.cards);
        setPages(d.pages ?? 0);
        setOthersOk(!!d.othersOk);
        setBusy(!!d.busy);
        // a vitrine não muda com os filtros
        if (d.featured) setFeatured((prev) => (prev.length ? prev : d.featured!));
        // a lista sem filtros define as maiores quedas, que também não mudam com os filtros
        if (filters === DEFAULT_FILTERS) setDrops(pickDrops(d.cards, d.featured ?? []));
        setPage(0);
      })
      .catch((e) => e.name !== "AbortError" && setError("Não deu para carregar as ofertas agora."))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [mode, filters, platform]);

  // busca
  useEffect(() => {
    if (mode.kind !== "search" || !platform) return;
    listRef.current = "";
    const ctrl = new AbortController();
    setLoading(true);
    setArriving(true);
    setError(null);
    let shown = false;
    readParts<Result>(
      `/api/search?platform=${platform}&q=${encodeURIComponent(mode.q)}`,
      (d) => {
        if (ctrl.signal.aborted || (!d.cards.length && !d.done)) return;
        shown = true;
        setCards(d.cards);
        setOthersOk(!!d.othersOk);
        setBusy(!!d.busy);
        setLoading(false);
      },
      ctrl.signal,
    )
      // se parou no meio, fica o que já apareceu
      .catch((e: Error) => !ctrl.signal.aborted && (shown ? setOthersOk(false) : setError(e.message.startsWith("Muitas") ? e.message : "A busca falhou. Tente de novo.")))
      .finally(() => {
        if (ctrl.signal.aborted) return;
        setLoading(false);
        setArriving(false);
      });
    return () => ctrl.abort();
  }, [mode, platform]);

  // gift cards: as lojas são lidas aos poucos, então atualiza a lista enquanto a leitura não termina
  useEffect(() => {
    if (!busy || platform !== "giftcards") return;
    const ctrl = new AbortController();
    const url = mode.kind === "search" ? `/api/search?platform=giftcards&q=${encodeURIComponent(mode.q)}` : `/api/deals?platform=giftcards&store=${filters.store}`;
    const t = setTimeout(() => {
      const apply = (d: Result) => {
        setCards(d.cards);
        setBusy(!!d.busy);
        setTick((n) => n + 1);
      };
      (mode.kind === "search" ? readParts<Result>(url, apply, ctrl.signal) : getJSON<Result>(url, ctrl.signal).then(apply)).catch(
        (e) => e.name !== "AbortError" && setBusy(false),
      );
    }, 4000);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [busy, tick, platform, mode, filters.store]);

  const search = useCallback((q: string) => {
    setNext(false);
    setMode({ kind: "search", q });
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);

  const loadMore = async () => {
    const list = listRef.current;
    setLoadingMore(true);
    const next = page + 1;
    const p = new URLSearchParams(list);
    p.set("page", String(next));
    try {
      const d = await getJSON<{ cards: Card[] }>(`/api/deals?${p}`);
      if (listRef.current !== list) return;
      setCards((prev) => {
        const have = new Set(prev.map((c) => c.key));
        return [...prev, ...d.cards.filter((c) => !have.has(c.key))];
      });
      setPage(next);
    } catch {
      // o botão continua na tela para tentar de novo
    } finally {
      setLoadingMore(false);
    }
  };

  const pickStore = (store: string) => {
    setFilters({ ...DEFAULT_FILTERS, store });
    resultsRef.current?.scrollIntoView({ block: "start" });
  };

  useScrollRefresh();
  useReveal(gridRef, loading ? null : cards);

  const close = useCallback(() => setOpen(null), []);
  const isSearch = mode.kind === "search";
  const current = platform ?? "pc";
  const isPC = current === "pc";
  const info = PLATFORMS[current];
  const isGift = current === "giftcards";
  const storeName = isPC && !isSearch ? PC_STORES.find((s) => s.id === filters.store)?.name : undefined;
  const storesText = isPC && !othersOk ? "Steam, GOG e Microsoft Store · as outras lojas não responderam agora" : info.stores;

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <Header platform={next ? "next" : current} setPlatform={setPlatform} onSearch={search} />
        {/* acima do baiacu, que nada atrás do conteúdo; as margens vazias deixam o clique chegar nele */}
        <main className="pointer-events-none relative *:pointer-events-auto" style={{ zIndex: 10 }}>
          {next ? (
            <NextGame onOpen={setOpen} />
          ) : (
            <>
              <Hero platform={current} featured={featured} loading={loading} onSearch={search} onOpen={setOpen} />

              {platform === "pc" && !isSearch && <StoreStrip onPick={pickStore} />}

              {/* a PlayStation Store não informa a data de lançamento */}
              {platform && !isSearch && platform !== "giftcards" && platform !== "playstation" && <Releases key={platform} platform={platform} onOpen={setOpen} />}

              {!isSearch && drops.length > 0 && <PriceDrops cards={drops} onOpen={setOpen} />}

              <section ref={resultsRef} className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-24 sm:px-8">
                <div className="halo mb-6 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <AnimatePresence mode="wait">
                      <motion.h2
                        key={`${current}-${isSearch ? mode.q : "deals"}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.35 }}
                        className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
                      >
                        {isSearch ? (
                          <>
                            Preços de <span className="text-neon">“{mode.q}”</span>{!isPC && !isGift && ` no ${info.label}`}
                      </>
                    ) : (
                      isPC ? "Promoções de hoje" : isGift ? "Escolha o gift card" : current === "playstation" ? "Jogos de PlayStation" : `Promoções de ${info.label}`
                    )}
                  </motion.h2>
                </AnimatePresence>
                <p className="mt-1.5 text-sm text-mute">
                  {loading || (busy && !cards.length)
                    ? "Buscando nas lojas…"
                    : arriving
                      ? `${cards.length} resultado${cards.length === 1 ? "" : "s"} até agora · buscando mais…`
                    : isSearch
                      ? `${cards.length} resultado${cards.length === 1 ? "" : "s"} · ${storesText}`
                      : `${cards.length} ${isGift ? "cartões" : "jogos na tela"} · ${storesText}`}
                  {busy && !loading && " · buscando mais…"}
                </p>
              </div>
              {isSearch && (
                <button
                  onClick={() => setMode({ kind: "deals" })}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-panel px-4 text-sm text-white transition hover:-translate-x-0.5 hover:border-violet-400/40 active:scale-[0.98]"
                >
                  <ArrowLeft className="size-4" /> Ver promoções
                </button>
              )}
            </div>

            {!isSearch && (
              <div className="mb-6">
                <Filters value={filters} onChange={setFilters} platform={current} />
              </div>
            )}

            {error && <p className="rounded-2xl border border-line bg-panel py-16 text-center text-mute">{error}</p>}

            {!error && (
              <div ref={gridRef} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {loading || (busy && !cards.length)
                  ? Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} video={!isPC} />)
                  : cards.map((c) => (
                      <div key={c.key} data-reveal className="grid">
                        <GameCard card={c} onOpen={setOpen} />
                      </div>
                    ))}
              </div>
            )}

            {!loading && !arriving && !busy && !error && cards.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-panel py-16 text-center">
                <SearchX className="size-8 text-violet-300" />
                <p className="text-white">{storeName && !filters.max ? `A ${storeName} não tem promoções agora.` : isGift ? "Nenhum gift card encontrado." : "Nenhum jogo encontrado."}</p>
                <p className="text-sm text-mute">
                  {storeName && !filters.max
                    ? "O preço dela continua aparecendo ao abrir cada jogo."
                    : isGift
                      ? "Tente outra marca ou valor."
                      : isSearch
                        ? "Confira o nome ou tente em inglês."
                        : "Afrouxe os filtros para ver mais ofertas."}
                </p>
                {isSearch && info.searchUrl && (
                  <a href={info.searchUrl(mode.q)} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center text-sm text-neon underline-offset-4 hover:underline">
                    Procurar direto na {info.storeName}
                  </a>
                )}
              </div>
            )}

            {!isSearch && !loading && page + 1 < pages && (
              <div className="mt-10 flex justify-center">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-6 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-violet-500/20 active:translate-y-0 active:scale-[0.98] disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="size-4 animate-spin" />}
                  Carregar mais jogos
                </button>
              </div>
            )}
          </section>
            </>
          )}
        </main>

        <Footer />

        <GameModal card={open} onClose={close} />
        {/* na aba do próximo jogo o baiacu é o apresentador, dentro da página */}
        {!next && <Mascot loading={loading || arriving || (busy && !cards.length)} searching={isSearch} failed={!!error} cards={cards} open={open} />}
      </LayoutGroup>
    </MotionConfig>
  );
}
