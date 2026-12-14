"use client";
import { motion } from "motion/react";
import { BsNintendoSwitch } from "react-icons/bs";
import { FaGift, FaPlaystation, FaSteam, FaXbox } from "react-icons/fa";
import { Dices } from "lucide-react";
import { PLATFORM_IDS, PLATFORMS, type Platform } from "@/lib/platforms";

const ICONS = { pc: FaSteam, playstation: FaPlaystation, xbox: FaXbox, switch: BsNintendoSwitch, giftcards: FaGift };

/** As plataformas e, por último, a aba que sugere o próximo jogo. */
export function PlatformTabs({ value, onChange }: { value: Platform | "next"; onChange: (p: Platform | "next") => void }) {
  return (
    <nav aria-label="Categorias" className="flex rounded-xl border border-line bg-panel/80 p-1">
      {PLATFORM_IDS.map((p) => {
        const Icon = ICONS[p];
        const on = p === value;
        return (
          <button
            key={p}
            type="button"
            aria-pressed={on}
            aria-label={PLATFORMS[p].label}
            title={PLATFORMS[p].label}
            onClick={() => onChange(p)}
            className={`relative flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-neon sm:px-3 ${on ? "text-white" : "text-mute hover:text-white"}`}
          >
            {on && (
              <motion.span
                layoutId="platform-pill"
                className="absolute inset-0 rounded-lg bg-gradient-to-br from-violet-500/45 to-fuchsia-500/30 ring-1 ring-violet-400/40"
                transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
              />
            )}
            <Icon className="relative size-[18px]" aria-hidden />
            {on && <span className="relative hidden whitespace-nowrap md:inline">{PLATFORMS[p].label}</span>}
          </button>
        );
      })}
      <span aria-hidden className="mx-1 my-1.5 w-px bg-line" />
      <button
        type="button"
        aria-pressed={value === "next"}
        aria-label="Próximo jogo"
        title="Próximo jogo: responda e o baiacu sorteia"
        onClick={() => onChange("next")}
        className={`relative flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-neon sm:px-3 ${value === "next" ? "text-ink" : "text-deal hover:text-white"}`}
      >
        {value === "next" && (
          <motion.span layoutId="platform-pill" className="absolute inset-0 rounded-lg bg-deal" transition={{ type: "spring", bounce: 0.2, duration: 0.5 }} />
        )}
        <Dices className="relative size-[18px]" aria-hidden />
        <span className="relative hidden whitespace-nowrap md:inline">Próximo jogo</span>
      </button>
    </nav>
  );
}
