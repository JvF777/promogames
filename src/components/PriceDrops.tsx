"use client";
import { useRef } from "react";
import { baiacu } from "@/lib/baiacu";
import { lookAhead } from "@/lib/comparison";
import { fmt } from "@/lib/format";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";
import type { GameCard } from "@/lib/types";
import { MetaTag } from "./MetacriticBadge";
import { Cover, StoreIcon } from "./Cover";

/** Os jogos da lista com a maior diferença em reais, fora os que já estão na vitrine. */
export function pickDrops(cards: GameCard[], featured: GameCard[]): GameCard[] {
  const shown = new Set(featured.map((c) => c.title));
  const drop = (c: GameCard) => c.rows[0].normal - c.rows[0].price;
  const picked = cards
    .filter((c) => !c.gift && !shown.has(c.title) && !c.rows[0].edition && c.rows[0].price > 0 && c.rows[0].savings > 0)
    .sort((a, b) => drop(b) - drop(a))
    .slice(0, 4);
  return picked.length >= 3 ? picked : [];
}

/**
 * A barra inteira é o preço cheio e encolhe até o preço de hoje. A queda toca uma vez, ao entrar na tela, e não
 * fica presa ao scroll: quem parasse no meio veria um preço que não existe.
 */
export function PriceDrops({ cards, onOpen }: { cards: GameCard[]; onOpen: (c: GameCard) => void }) {
  const root = useRef<HTMLElement>(null);
  const top = Math.max(...cards.map((c) => c.rows[0].normal)); // todas as barras na mesma escala

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.utils.toArray<HTMLElement>("[data-drop]", root.current).forEach((row, i) => {
          const { price, normal } = cards[i].rows[0];
          const label = row.querySelector<HTMLElement>("[data-price]")!;
          const n = { v: normal };
          label.textContent = fmt(normal);
          gsap
            .timeline({
              defaults: { duration: 1.1, ease: "power3.inOut" },
              scrollTrigger: { trigger: row, start: "top 85%" },
              onStart: () => void (i === 0 && baiacu("susto")),
            })
            .from(row.querySelector("[data-bar]"), { scaleX: 1 }, 0)
            .to(n, { v: price, onUpdate: () => void (label.textContent = fmt(n.v)), onComplete: () => void (label.textContent = fmt(price)) }, 0)
            .from(row.querySelector("[data-saved]"), { opacity: 0, x: -10, duration: 0.4, ease: "power2.out" }, 0.9);
          });
        return () => {
          root.current?.querySelectorAll("[data-price]").forEach((el, i) => (el.textContent = fmt(cards[i].rows[0].price)));
        };
      });
    },
    { dependencies: [cards], scope: root, revertOnUpdate: true },
  );

  return (
    <section ref={root} aria-labelledby="quedas" className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
      <h2 id="quedas" className="halo font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
        Onde o preço mais caiu
      </h2>
      <p className="halo mt-1.5 text-sm text-mute">A barra inteira é o preço cheio. A parte verde é o que você paga hoje.</p>
      <ul className="mt-6 rounded-2xl border border-line bg-panel px-4 sm:px-6">
        {cards.map((c) => {
          const best = c.rows[0];
          return (
            <li key={c.key} data-drop className="border-b border-line last:border-b-0">
              <button
                onClick={() => onOpen(c)}
                {...lookAhead(c)}
                className="group grid w-full grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 py-5 text-left focus-visible:outline-2 focus-visible:outline-neon sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-x-6"
              >
                <span className={`relative block overflow-hidden rounded-xl bg-panel-2 ${c.pc ? "aspect-[460/215]" : "aspect-video"}`}>
                  <Cover
                    src={c.image}
                    fallback={c.fallback}
                    alt=""
                    className={`size-full ${c.square ? "object-contain" : "object-cover"} transition-transform duration-700 ease-out-expo group-hover:scale-[1.04]`}
                  />
                </span>
                <span className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-1">
                  <span className="min-w-0 flex-1 basis-40">
                    <span className="line-clamp-2 font-display text-lg font-bold leading-tight text-white transition-colors group-hover:text-neon sm:text-2xl">{c.title}</span>
                    <span className="mt-1.5 flex items-center gap-2 text-sm text-mute">
                      <StoreIcon src={best.store.icon} name={best.store.name} />
                      {best.store.name}
                      <MetaTag card={c} variant="inline" className="ml-2" />
                    </span>
                  </span>
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-deal sm:text-4xl">
                    <span className="sr-only">{fmt(best.price)}</span>
                    <span aria-hidden data-price>
                      {fmt(best.price)}
                    </span>
                  </span>
                </span>
                <span className="col-span-2 grid gap-2 sm:col-span-1 sm:col-start-2">
                  <span className="relative block h-2.5 overflow-hidden rounded-full bg-violet-500/25" style={{ width: `${(best.normal / top) * 100}%` }}>
                    <span data-bar className="absolute inset-0 origin-left bg-deal" style={{ transform: `scaleX(${best.price / best.normal})` }} />
                  </span>
                  <span className="flex flex-wrap gap-x-4 text-sm text-mute">
                    <span>
                      Preço cheio <span className="font-mono">{fmt(best.normal)}</span>
                    </span>
                    <span data-saved className="text-white">
                      {fmt(best.normal - best.price)} a menos
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
