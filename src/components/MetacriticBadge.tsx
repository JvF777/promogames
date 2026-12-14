"use client";
import type { Score } from "@/lib/types";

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
