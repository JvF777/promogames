"use client";
import { useEffect, useState } from "react";
import type { GameCard } from "@/lib/types";

type Score = { score: number; url: string };

// as cores que o próprio Metacritic usa para nota boa, mista e ruim
const color = (s: number) => (s >= 75 ? "bg-[#66cc33] text-black" : s >= 50 ? "bg-[#ffcc33] text-black" : "bg-[#ff4433] text-white");

/** Quadrado com a nota, que leva à página do jogo no Metacritic. `pcOnly` avisa que a nota é da versão de PC. */
export function MetacriticBadge({ m, pcOnly }: { m: Score; pcOnly?: boolean }) {
  return (
    <a
      href={m.url}
      target="_blank"
      rel="noopener noreferrer"
      title={pcOnly ? "Nota da versão de PC no Metacritic" : "Nota no Metacritic"}
      className="group inline-flex items-center gap-2 rounded-lg text-sm text-mute transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon"
    >
      <span className={`grid size-8 place-items-center rounded-md font-display text-sm font-bold tabular-nums ${color(m.score)}`}>{m.score}</span>
      <span className="leading-tight">
        Metacritic
        {pcOnly && <span className="block text-xs text-mute/80">versão de PC</span>}
      </span>
    </a>
  );
}

const known = new Map<string, Promise<Score | null>>();

/** Nota do jogo, pedida uma vez por jogo enquanto a página está aberta. */
export function useMetacritic(card: GameCard | null): Score | null {
  const [m, setM] = useState<{ key: string; score: Score | null } | null>(null);
  const key = card && !card.gift ? card.key : "";
  useEffect(() => {
    if (!card || !key) return;
    const app = card.rows.find((r) => r.store.id === "steam")?.link.match(/\/app\/(\d+)/)?.[1] ?? "";
    if (!known.has(key)) {
      const q = new URLSearchParams({ title: card.title, ...(app && { app }) });
      known.set(
        key,
        fetch(`/api/metacritic?${q}`)
          .then((r) => r.json())
          .then((j) => j.metacritic ?? null)
          .catch(() => (known.delete(key), null)),
      );
    }
    let live = true;
    known.get(key)!.then((score) => live && setM({ key, score }));
    return () => {
      live = false;
    };
  }, [key, card]);
  return m && m.key === key ? m.score : null;
}
