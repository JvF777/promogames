"use client";
import { useEffect, useRef, useState } from "react";
import { useReveal } from "@/lib/gsap";
import { PLATFORMS, type Platform } from "@/lib/platforms";
import type { GameCard as Card } from "@/lib/types";
import { CardSkeleton, GameCard } from "./GameCard";

/** Lançamentos recentes em oferta. Some se não houver nenhum ou se a loja não responder. */
export function Releases({ platform, onOpen }: { platform: Platform; onOpen: (c: Card) => void }) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const list = useRef<HTMLUListElement>(null);
  useReveal(list, cards);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/releases?platform=${platform}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { cards: [] }))
      .then((d: { cards: Card[] }) => setCards(d.cards))
      .catch((e) => e?.name !== "AbortError" && setCards([]));
    return () => ctrl.abort();
  }, [platform]);

  if (cards && !cards.length) return null;
  const item = "w-[78vw] max-w-80 shrink-0 snap-start sm:w-auto sm:max-w-none";
  return (
    <section aria-labelledby="lancamentos" className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
      <h2 id="lancamentos" className="halo font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
        Lançamentos em oferta
      </h2>
      <p className="halo mt-1.5 text-sm text-mute">Jogos de {PLATFORMS[platform].label} que saíram nos últimos quatro meses e já estão com desconto.</p>
      <ul ref={list} className="scrollbar-none -mx-5 mt-6 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3 xl:grid-cols-4">
        {cards
          ? cards.map((c) => (
              <li key={c.key} data-reveal className={`${item} grid`}>
                <GameCard card={c} onOpen={onOpen} />
              </li>
            ))
          : Array.from({ length: 4 }, (_, i) => (
              <li key={i} className={item}>
                <CardSkeleton video={platform !== "pc"} />
              </li>
            ))}
      </ul>
    </section>
  );
}
