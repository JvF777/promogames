"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { lookAhead } from "@/lib/comparison";
import { fmt } from "@/lib/format";
import type { GameCard } from "@/lib/types";
import { MetaTag } from "./MetacriticBadge";
import { Cover, StoreIcon } from "./Cover";

const EASE = [0.16, 1, 0.3, 1] as const;
const SECONDS = 7;
export const SHOWCASE_COLS = "lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]";

/** Vitrine da hero: os principais jogos em oferta, um grande por vez e a fila ao lado. */
export function Featured({ cards, loading, onOpen }: { cards: GameCard[]; loading: boolean; onOpen: (c: GameCard) => void }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const still = useReducedMotion();
  const index = cards.length ? at % cards.length : 0;
  const card = cards[index];
  const playing = !paused && !hover && !still && cards.length > 1;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setAt(index + 1), SECONDS * 1000);
    return () => clearTimeout(t);
  }, [playing, index]);

  if (!card) {
    if (!loading) return null;
    return (
      <div className={`grid gap-4 ${SHOWCASE_COLS}`}>
        <div className="skeleton aspect-video rounded-3xl lg:aspect-auto lg:h-[500px]" />
        <div className="skeleton hidden rounded-3xl lg:block" />
      </div>
    );
  }

  const best = card.rows[0];
  return (
    <section
      aria-label="Principais jogos em oferta"
      className={`grid gap-4 ${SHOWCASE_COLS}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <div className="flex flex-col overflow-hidden rounded-3xl border border-violet-400/25 bg-panel shadow-[0_40px_120px_-50px_rgba(168,85,247,0.8)]">
        <div className="relative aspect-video overflow-hidden bg-panel-2">
          <AnimatePresence initial={false}>
            <motion.div
              key={card.key}
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: EASE }}
            >
              {/* a capa quadrada aparece inteira, com ela mesma desfocada nas laterais */}
              <Cover src={card.image} fallback={card.fallback} alt="" className="absolute inset-0 size-full scale-125 object-cover blur-2xl brightness-50" />
              <Cover src={card.hero ?? card.image} fallback={card.image} alt="" className={`absolute inset-0 size-full ${card.square ? "object-contain" : "object-cover"}`} />
            </motion.div>
          </AnimatePresence>
          {best.savings > 0 && (
            <span className="absolute left-4 top-4 rounded-xl bg-deal px-3 py-1 font-mono text-base font-bold text-ink shadow-lg shadow-black/40">
              -{best.savings}%
            </span>
          )}
          <MetaTag key={card.key} card={card} variant="cover" big className="absolute right-4 top-4" />
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 py-4 text-left sm:px-6">
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="line-clamp-2 font-display text-xl font-bold leading-tight text-white sm:text-2xl">{card.title}</h2>
            <p className="mt-1.5 flex items-center gap-2 text-sm text-mute">
              <StoreIcon src={best.store.icon} name={best.store.name} />
              {best.store.name}
            </p>
            {best.edition && <p className="mt-1 truncate text-xs text-violet-200">{best.edition}</p>}
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              {best.savings > 0 && <div className="font-mono text-xs text-mute line-through">{fmt(best.normal)}</div>}
              <div className="font-mono text-2xl font-bold tracking-tight text-deal">{fmt(best.price)}</div>
            </div>
            <button
              onClick={() => onOpen(card)}
              {...lookAhead(card)}
              className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-white px-5 text-sm font-semibold text-black transition hover:-translate-y-0.5 hover:bg-violet-100 active:translate-y-0 active:scale-[0.98]"
            >
              Ver preços <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex h-9 items-center justify-between px-1">
          <h2 className="text-sm font-medium text-white">Em destaque agora</h2>
          {!still && cards.length > 1 && (
            <button
              onClick={() => setPaused(!paused)}
              aria-label={paused ? "Continuar a troca automática" : "Pausar a troca automática"}
              className="grid size-9 place-items-center rounded-lg text-mute transition hover:bg-white/5 hover:text-white"
            >
              {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </button>
          )}
        </div>
        <ul className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:px-0 lg:flex-1 lg:flex-col lg:overflow-visible">
          {cards.map((c, i) => {
            const on = i === index;
            return (
              <li key={c.key} className="w-60 shrink-0 lg:w-auto lg:flex-1">
                <button
                  onClick={() => setAt(i)}
                  aria-current={on}
                  className={`relative flex size-full min-h-16 items-center gap-3 overflow-hidden rounded-2xl border p-2 pr-4 text-left transition-colors ${
                    on ? "border-violet-400/50 bg-violet-500/15" : "border-line bg-panel/80 hover:border-violet-400/30 hover:bg-panel-2"
                  }`}
                >
                  <span className="relative h-12 w-[86px] shrink-0 overflow-hidden rounded-lg bg-panel-2">
                    <Cover src={c.image} fallback={c.fallback} alt="" className="size-full object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">{c.title}</span>
                    <span className="mt-0.5 flex items-baseline gap-2 font-mono text-[13px]">
                      <span className="font-bold text-deal">{fmt(c.rows[0].price)}</span>
                      {c.rows[0].savings > 0 && <span className="text-mute">-{c.rows[0].savings}%</span>}
                      <MetaTag card={c} variant="mini" className="ml-auto self-center" />
                    </span>
                  </span>
                  {on && playing && (
                    <motion.span
                      key={index}
                      className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-gradient-to-r from-violet-500 to-fuchsia-400"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: SECONDS, ease: "linear" }}
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
