"use client";
import { motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { MAX_PRICES, SORTS } from "@/lib/constants";
import { GIFT_BRANDS } from "@/lib/gift-brands";
import type { Platform } from "@/lib/platforms";
import { PC_STORES } from "@/lib/stores";
import { GiftIcon } from "./GiftArt";

/** `store` é a loja no PC e a marca nos gift cards. */
export type FilterState = { sort: string; store: string; max: string };

type Props = { value: FilterState; onChange: (f: FilterState) => void; platform: Platform };

export function Filters({ value, onChange, platform }: Props) {
  const set = (patch: Partial<FilterState>) => onChange({ ...value, ...patch });

  if (platform === "giftcards") {
    return (
      <div role="radiogroup" aria-label="Marca" className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
        {[{ id: "", label: "Todos" }, ...GIFT_BRANDS].map((b) => {
          const on = value.store === b.id;
          return (
            <button
              key={b.id}
              role="radio"
              aria-checked={on}
              onClick={() => set({ store: b.id })}
              className={`flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition-colors ${
                on ? "border-violet-400/50 bg-violet-500/20 text-white" : "border-line bg-panel text-mute hover:border-violet-400/30 hover:text-white"
              }`}
            >
              {b.id && <GiftIcon brand={b.id} className="size-4" />}
              {b.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="scrollbar-none -mx-5 flex gap-1 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <div role="radiogroup" aria-label="Ordenar" className="flex gap-1 rounded-2xl border border-line bg-panel p-1">
          {SORTS.map((s) => (
            <button
              key={s.value}
              role="radio"
              aria-checked={value.sort === s.value}
              onClick={() => set({ sort: s.value })}
              className={`relative h-10 whitespace-nowrap rounded-xl px-3.5 text-sm font-medium transition-colors ${
                value.sort === s.value ? "text-white" : "text-mute hover:text-white"
              }`}
            >
              {value.sort === s.value && (
                <motion.span
                  layoutId="sort-pill"
                  className="absolute inset-0 rounded-xl bg-gradient-to-br from-violet-500/40 to-fuchsia-500/25 ring-1 ring-violet-400/40"
                  transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                />
              )}
              <span className="relative">{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {platform === "pc" && (
          <Select label="Loja" value={value.store} onChange={(v) => set({ store: v })}>
            <option value="">Todas as lojas</option>
            {PC_STORES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
        <Select label="Preço máximo" value={value.max} onChange={(v) => set({ max: v })}>
          {MAX_PRICES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 cursor-pointer appearance-none rounded-xl border border-line bg-panel pl-3.5 pr-9 text-sm text-white transition hover:border-violet-400/40 focus:border-violet-400/60 focus:outline-none"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-mute" />
    </label>
  );
}
