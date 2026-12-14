"use client";
import { AnimatePresence, motion } from "motion/react";
import type { MouseEvent } from "react";
import { lookAhead } from "@/lib/comparison";
import { useScores } from "@/lib/scores";
import { fmt } from "@/lib/format";
import type { GameCard as Card } from "@/lib/types";
import { Cover, StoreIcon } from "./Cover";
import { GiftArt } from "./GiftArt";
import { scoreColor } from "./MetacriticBadge";

const day = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });

export function GameCard({ card, onOpen }: { card: Card; onOpen: (c: Card) => void }) {
  const track = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  const [best, other] = card.rows;
  const meta = useScores(card)?.metacritic;
  // a data aparece sem o ano, então só vale para jogo recente
  const released = card.released && Date.now() - card.released < 130 * 864e5 ? card.released : 0;

  return (
    <motion.button
      type="button"
      onClick={() => onOpen(card)}
      {...lookAhead(card)}
      onMouseMove={track}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      className="spotlight group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-panel text-left shadow-[0_0_0_rgba(0,0,0,0)] transition-shadow duration-500 hover:shadow-[0_24px_70px_-28px_rgba(168,85,247,0.7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon"
    >
      <motion.div layoutId={`art-${card.key}`} className={`relative overflow-hidden bg-panel-2 ${card.pc ? "aspect-[460/215]" : "aspect-video"}`}>
        {card.gift ? (
          <GiftArt gift={card.gift} />
        ) : (
          <>
            {card.square && (
              <Cover src={card.image} fallback={card.fallback} alt="" className="absolute inset-0 size-full scale-125 object-cover blur-xl brightness-50" />
            )}
            <Cover
              src={card.image}
              fallback={card.fallback}
              alt=""
              className={`relative size-full ${card.square ? "object-contain" : "object-cover"} transition-transform duration-700 ease-out-expo group-hover:scale-[1.04]`}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-panel via-transparent to-transparent opacity-80" />
          </>
        )}
        <AnimatePresence>
          {meta && (
            <motion.span
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", bounce: 0.45, duration: 0.5 }}
              title={`Nota ${meta.score} no Metacritic`}
              className="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-lg bg-black/70 py-0.5 pl-0.5 pr-2 text-[11px] font-medium text-white shadow-lg shadow-black/40 backdrop-blur"
            >
              <span className={`grid h-5 min-w-6 place-items-center rounded-md px-1 font-display text-xs font-bold tabular-nums ${scoreColor(meta.score)}`}>{meta.score}</span>
              Metacritic
            </motion.span>
          )}
        </AnimatePresence>
        {best.savings > 0 && (
          <span className="absolute right-2.5 top-2.5 rounded-lg bg-deal px-2 py-0.5 font-mono text-xs font-bold text-ink shadow-lg shadow-black/40">
            -{best.savings}%
          </span>
        )}
      </motion.div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className={`line-clamp-2 ${released ? "" : "min-h-[2.6em]"} text-[15px] font-semibold leading-snug text-white`}>{card.title}</h3>
        {released > 0 && <p className="-mt-2 text-xs text-mute">Lançado em {day.format(released)}</p>}
        <div className="mt-auto flex items-end justify-between gap-3">
          <div className="min-w-0 text-xs text-mute">
            <span className="flex items-center gap-1.5">
              <StoreIcon src={best.store.icon} name={best.store.name} />
              <span className="truncate">{best.store.name}</span>
            </span>
            {best.edition && <span className="mt-1 line-clamp-2 text-[11px] leading-tight text-violet-200">{best.edition}</span>}
            {other && !best.edition && (
              <span className="mt-1 flex items-center gap-1.5 text-[11px] text-mute/80">
                <StoreIcon src={other.store.icon} name={other.store.name} size={12} />
                {other.store.name} {fmt(other.price)}
              </span>
            )}
          </div>
          <div className="shrink-0 text-right">
            {best.savings > 0 && <div className="font-mono text-[11px] text-mute line-through">{fmt(best.normal)}</div>}
            <div className="font-mono text-lg font-bold tracking-tight text-deal">{fmt(best.price)}</div>
          </div>
        </div>
      </div>
    </motion.button>
  );
}

export function CardSkeleton({ video }: { video?: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-panel">
      <div className={`skeleton ${video ? "aspect-video" : "aspect-[460/215]"}`} />
      <div className="space-y-3 p-4">
        <div className="skeleton h-4 w-4/5 rounded" />
        <div className="skeleton h-4 w-2/5 rounded" />
        <div className="flex justify-between pt-2">
          <div className="skeleton h-3 w-20 rounded" />
          <div className="skeleton h-5 w-16 rounded" />
        </div>
      </div>
    </div>
  );
}
