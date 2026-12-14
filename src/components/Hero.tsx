"use client";
import { motion } from "motion/react";
import { Search } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { gsap, MOTION_OK, SplitText, useGSAP } from "@/lib/gsap";
import { PLATFORMS, type Platform } from "@/lib/platforms";
import type { GameCard } from "@/lib/types";
import { Featured, SHOWCASE_COLS } from "./Featured";

const EASE = [0.16, 1, 0.3, 1] as const;
const up = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: EASE, delay },
});

type Props = { platform: Platform; featured: GameCard[]; loading: boolean; onSearch: (q: string) => void; onOpen: (c: GameCard) => void };

export function Hero({ platform, featured, loading, onSearch, onOpen }: Props) {
  const [q, setQ] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) onSearch(q.trim());
  };
  const info = PLATFORMS[platform];
  const root = useRef<HTMLElement>(null);

  // o título sobe palavra por palavra ao abrir o site e ao trocar de plataforma
  useGSAP(
    () => {
      gsap.set("h1", { opacity: 1 });
      gsap.matchMedia().add(MOTION_OK, () => {
        SplitText.create("h1", {
          type: "words",
          mask: "words",
          autoSplit: true,
          onSplit: (self) => gsap.from(self.words, { yPercent: 110, duration: 0.8, ease: "power4.out", stagger: 0.05 }),
        });
      });
    },
    { dependencies: [platform], scope: root, revertOnUpdate: true },
  );

  // ao descer, a vitrine recua e o brilho do fundo fica para trás
  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.to("[data-aurora]", { yPercent: 35, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true } });
        gsap.to("[data-stage]", {
          scale: 0.93,
          opacity: 0.35,
          transformOrigin: "50% 100%",
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "clamp(bottom 65%)", end: "bottom top", scrub: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className="pointer-events-none! relative isolate overflow-hidden pb-16 pt-24 sm:pt-28">
      {/* a máscara fica fora do que se move, para o brilho sempre sumir no fim da seção */}
      <div className="pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(#000_calc(100%-12rem),transparent)]">
        <div data-aurora className="absolute inset-0">
          <div className="animate-aurora absolute left-1/2 top-[-30rem] h-[46rem] w-[80rem] -translate-x-1/2 rounded-full bg-violet-700/35 blur-[130px]" />
        </div>
      </div>

      <div className="pointer-events-auto mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div>
          <h1 key={platform} className="opacity-0 font-display text-[clamp(2rem,4.1vw,2.9rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-white">
            {info.headline}
          </h1>
          <motion.p {...up(0.04)} className="mt-3 text-pretty text-base text-mute sm:text-lg">
            {info.blurb}
          </motion.p>
        </div>

        {/* mesmas colunas da vitrine logo abaixo: a busca tem a largura do destaque e as sugestões, a da lista */}
        <motion.div {...up(0.08)} className={`mt-7 grid items-center gap-x-4 gap-y-3 ${SHOWCASE_COLS}`}>
          <form
            onSubmit={submit}
            role="search"
            className="flex min-w-0 items-center gap-2 rounded-2xl border border-white/15 bg-panel p-2 transition-colors focus-within:border-violet-400"
          >
            <Search className="ml-3 size-5 shrink-0 text-mute" />
            <label htmlFor="hero-q" className="sr-only">
              {platform === "giftcards" ? "Nome do gift card" : "Nome do jogo"}
            </label>
            <input
              id="hero-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={platform === "giftcards" ? "Buscar gift card" : "Buscar um jogo"}
              autoComplete="off"
              className="h-12 min-w-0 flex-1 bg-transparent text-base text-white placeholder:text-mute focus:outline-none sm:text-lg"
            />
            <kbd aria-hidden className="hidden size-7 shrink-0 place-items-center rounded-md border border-white/15 font-mono text-xs text-mute lg:grid">
              /
            </kbd>
            <button
              type="submit"
              className="h-12 shrink-0 rounded-xl bg-violet-600 px-5 text-[15px] font-semibold text-white transition hover:bg-violet-500 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon sm:px-7"
            >
              Comparar<span className="hidden sm:inline"> preços</span>
            </button>
          </form>
          {/* no computador mostra só as sugestões que cabem em uma linha */}
          <div className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:px-0 lg:h-11 lg:flex-wrap lg:overflow-hidden">
            {info.suggestions.map((s) => (
              <button
                key={s}
                onClick={() => {
                  setQ(s);
                  onSearch(s);
                }}
                className="h-11 shrink-0 whitespace-nowrap rounded-xl border border-line bg-white/[0.03] px-3.5 text-sm text-mute transition-colors hover:border-violet-400/40 hover:bg-violet-500/10 hover:text-white"
              >
                {s}
              </button>
            ))}
          </div>
        </motion.div>

        {platform !== "giftcards" && (
          <motion.div {...up(0.16)} className="mt-4">
            <div data-stage>
              <Featured key={platform} cards={featured} loading={loading} onOpen={onOpen} />
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}
