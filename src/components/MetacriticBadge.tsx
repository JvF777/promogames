"use client";
import { AnimatePresence, motion } from "motion/react";
import { useScores } from "@/lib/scores";
import type { GameCard, Score } from "@/lib/types";

// as cores que o próprio Metacritic usa para nota boa, mista e ruim
export const scoreColor = (s: number) => (s >= 75 ? "bg-[#66cc33] text-black" : s >= 50 ? "bg-[#ffcc33] text-black" : "bg-[#ff4433] text-white");

const NAME = { metacritic: "Metacritic", opencritic: "OpenCritic" };

/** Quadrado com a nota, que leva à página do jogo no site da crítica. */
export function ScoreBadge({ m, source }: { m: Score; source: keyof typeof NAME }) {
  return (
    <a
      href={m.url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Nota no ${NAME[source]}`}
      className="inline-flex items-center gap-2 rounded-lg text-sm text-mute transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon"
    >
      <span
        className={`grid size-8 place-items-center font-display text-sm font-bold tabular-nums ${
          source === "metacritic" ? `rounded-md ${scoreColor(m.score)}` : "rounded-full border-2 border-[#fc430a] text-white"
        }`}
      >
        {m.score}
      </span>
      {NAME[source]}
    </a>
  );
}

/**
 * Selo do Metacritic de um card, que surge quando a nota chega. Não é link: fica dentro de botões.
 * - cover: no canto da capa, com a palavra Metacritic; `big` na vitrine do topo
 * - inline: ao lado do nome da loja
 * - mini: só o quadrado, para listas apertadas
 */
export function MetaTag({ card, variant, big, className = "" }: { card: GameCard; variant: "cover" | "inline" | "mini"; big?: boolean; className?: string }) {
  const m = useScores(card)?.metacritic;
  return (
    <AnimatePresence>
      {m && (
        <motion.span
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", bounce: 0.45, duration: 0.5 }}
          title={`Nota ${m.score} no Metacritic`}
          className={`inline-flex shrink-0 items-center ${
            variant === "cover"
              ? `gap-1.5 rounded-lg bg-black/70 py-0.5 pl-0.5 pr-2 font-medium text-white shadow-lg shadow-black/40 backdrop-blur ${big ? "text-sm" : "text-[11px]"}`
              : "gap-1.5 text-sm text-mute"
          } ${className}`}
        >
          <span
            className={`grid place-items-center rounded-md px-1 font-display font-bold tabular-nums ${scoreColor(m.score)} ${
              variant === "cover" && big ? "h-7 min-w-8 text-sm" : variant === "mini" ? "h-[18px] min-w-6 text-[11px]" : "h-5 min-w-6 text-xs"
            }`}
          >
            {m.score}
          </span>
          {variant !== "mini" && "Metacritic"}
        </motion.span>
      )}
    </AnimatePresence>
  );
}
