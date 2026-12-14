"use client";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { Platform } from "@/lib/platforms";
import { PlatformTabs } from "./PlatformTabs";

/**
 * Logo completa; com `compact`, só o mascote no celular, onde ela não cabe ao lado das abas.
 * Leva à página inicial: ofertas de PC, sem busca nem filtros. Sem recarregar a página.
 */
export function Logo({ compact, className }: { compact?: boolean; className: string }) {
  return (
    <a
      href="/"
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; // abrir em outra aba continua funcionando
        e.preventDefault();
        dispatchEvent(new Event("promogames:inicio"));
      }}
      className="shrink-0 rounded-lg transition-transform duration-300 ease-out-expo hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon"
      aria-label="PromoGames, início"
    >
      <picture>
        {compact && <source media="(max-width: 639px)" srcSet="/mascote.webp" />}
        <img src="/logo.webp" alt="" className={`w-auto ${className}`} />
      </picture>
    </a>
  );
}

type Props = {
  platform: Platform | "next";
  setPlatform: (p: Platform | "next") => void;
  onSearch: (q: string) => void;
};

export function Header({ platform, setPlatform, onSearch }: Props) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [q, setQ] = useState("");
  const [floating, setFloating] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    setFloating(y > 24);
    setScrolled(y > 420);
  });

  // a tecla "/" leva para a busca que estiver à vista
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]") || document.querySelector("[role=dialog]")) return;
      const head = document.getElementById("head-q");
      const input = head?.offsetParent ? head : document.getElementById("hero-q");
      if (!input) return;
      e.preventDefault();
      input.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) onSearch(q.trim());
  };

  return (
    <header className={`pointer-events-none fixed inset-x-0 top-0 z-40 px-2 transition-transform duration-500 ease-out-expo ${floating ? "translate-y-2.5" : ""}`}>
      {/* no topo a barra some no fundo; ao descer ela se solta e flutua */}
      <div
        className={`pointer-events-auto mx-auto flex h-16 max-w-6xl items-center gap-2 rounded-2xl border px-3 transition-[background-color,border-color,box-shadow] duration-500 sm:gap-4 sm:px-6 ${
          floating ? "border-white/10 bg-panel/80 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl" : "border-transparent"
        }`}
      >
        <Logo compact className="h-10 sm:h-[52px]" />
        <PlatformTabs value={platform} onChange={setPlatform} />
        <AnimatePresence>
          {scrolled && (
            <motion.form
              onSubmit={submit}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="ml-auto hidden max-w-xs flex-1 items-center gap-2 rounded-xl border border-line bg-panel/80 px-3 lg:flex"
            >
              <Search className="size-4 text-mute" />
              <label htmlFor="head-q" className="sr-only">
                Buscar jogo
              </label>
              <input
                id="head-q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar"
                className="h-10 min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-mute/70 focus:outline-none"
              />
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
