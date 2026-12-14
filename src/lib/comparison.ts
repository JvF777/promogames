"use client";
// Comparação de preços de um jogo de PC, guardada por alguns minutos no navegador.
// Começa quando o mouse para em cima do card, para já estar pronta quando a pessoa clicar.
import { useEffect, useSyncExternalStore } from "react";
import { readParts } from "./read-parts";
import type { Comparison, GameCard } from "./types";

type Snapshot = { result: Comparison | null; done: boolean; failed: boolean; at: number };

const KEEP = 5 * 60_000;
const REST = 200; // passar o mouse por cima sem parar não consulta as lojas
const MAX_AHEAD = 2;

const snapshots = new Map<string, Snapshot>();
const listeners = new Set<() => void>();
let running = 0;

const put = (title: string, s: Snapshot) => {
  snapshots.set(title, s);
  listeners.forEach((f) => f());
};

async function load(title: string) {
  const old = snapshots.get(title);
  if (old && !old.failed && (!old.done || Date.now() - old.at < KEEP)) return;
  const at = Date.now();
  let result: Comparison | null = null;
  put(title, { result, done: false, failed: false, at });
  running++;
  try {
    await readParts<Comparison>(`/api/compare?title=${encodeURIComponent(title)}`, ({ done, ...part }) => {
      result = part;
      put(title, { result, done, failed: false, at });
    });
  } catch {
    put(title, { result, done: true, failed: true, at });
  } finally {
    running--;
  }
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

/** Comparação do jogo aberto; `null` quando não há o que comparar. */
export function useComparison(title: string | null): Snapshot | undefined {
  useEffect(() => {
    if (title) void load(title);
  }, [title]);
  return useSyncExternalStore(
    subscribe,
    () => (title ? snapshots.get(title) : undefined),
    () => undefined,
  );
}

let timer: ReturnType<typeof setTimeout> | undefined;
const cancel = () => clearTimeout(timer);

/** Eventos do botão que abre o jogo: parar o mouse ou o foco nele adianta a comparação. */
export function lookAhead(card: GameCard) {
  if (!card.pc) return {}; // nas outras guias o card já traz todas as lojas
  const start = () => {
    cancel();
    timer = setTimeout(() => running < MAX_AHEAD && void load(card.title), REST);
  };
  return { onMouseEnter: start, onMouseLeave: cancel, onFocus: start, onBlur: cancel };
}
