"use client";
// Notas da crítica no navegador: junta os cards que aparecem num pedido só e guarda a resposta enquanto a página está aberta.
import { useEffect, useSyncExternalStore } from "react";
import type { GameCard, Scores } from "./types";

const known = new Map<string, Scores>();
const asked = new Set<string>();
const queue = new Map<string, { key: string; title: string; app?: string }>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

const notify = () => listeners.forEach((l) => l());

async function flush() {
  timer = undefined;
  const games = [...queue.values()].slice(0, 48);
  games.forEach((g) => queue.delete(g.key));
  if (queue.size) timer = setTimeout(flush, 50);
  try {
    const r = await fetch("/api/notas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ games }) });
    if (!r.ok) throw new Error();
    const { scores } = (await r.json()) as { scores: Record<string, Scores> };
    for (const g of games) known.set(g.key, scores[g.key] ?? {});
    notify();
  } catch {
    games.forEach((g) => asked.delete(g.key)); // tenta de novo quando o card aparecer outra vez
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Notas do jogo do card; undefined enquanto não chegam. Gift cards não têm nota. */
export function useScores(card: GameCard | null): Scores | undefined {
  const key = card && !card.gift ? card.key : "";
  const scores = useSyncExternalStore(
    subscribe,
    () => (key ? known.get(key) : undefined),
    () => undefined,
  );
  useEffect(() => {
    if (!card || !key || asked.has(key)) return;
    asked.add(key);
    const app = card.rows.find((r) => r.store.id === "steam")?.link.match(/\/app\/(\d+)/)?.[1];
    queue.set(key, { key, title: card.title, ...(app && { app }) });
    timer ??= setTimeout(flush, 120);
  }, [card, key]);
  return scores;
}
