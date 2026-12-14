"use client";
import { useEffect, useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { PC_STORES } from "@/lib/stores";
import { StoreIcon } from "./Cover";

/**
 * Todas as lojas comparadas no PC. No computador a faixa anda com o scroll. No celular ela anda sozinha, em loop:
 * o dedo para a faixa, arrasta e toca numa loja; ao soltar, ela volta a andar.
 */
export function StoreStrip({ onPick }: { onPick: (store: string) => void }) {
  const box = useRef<HTMLElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = strip.current!;
    const mq = matchMedia("(max-width: 1023px) and (prefers-reduced-motion: no-preference)");
    const SPEED = 28; // px por segundo
    let pos = el.scrollLeft;
    let held = false;
    let visible = true;
    let frame = 0;
    let last = 0;
    let resume: ReturnType<typeof setTimeout> | undefined;

    // distância entre a primeira loja e a cópia dela
    const width = () => {
      const items = el.querySelectorAll("li");
      return items[PC_STORES.length].getBoundingClientRect().left - items[0].getBoundingClientRect().left;
    };
    let loopW = 0; // medida guardada; refeita quando a tela muda de tamanho
    const remeasure = () => (loopW = 0);
    addEventListener("resize", remeasure);
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      if (held || !visible || !mq.matches) return;
      const loop = (loopW ||= width()); // a lista aparece duas vezes: ao chegar na cópia, volta ao começo sem salto
      pos += SPEED * dt;
      if (pos >= loop) pos -= loop;
      el.scrollLeft = pos;
    };
    const hold = () => {
      held = true;
      clearTimeout(resume);
    };
    // espera o arrasto com o dedo terminar de deslizar antes de seguir de onde parou
    const release = () => {
      clearTimeout(resume);
      resume = setTimeout(() => {
        const loop = width();
        pos = el.scrollLeft >= loop ? el.scrollLeft - loop : el.scrollLeft;
        held = false;
      }, 1800);
    };
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    el.addEventListener("pointerdown", hold);
    el.addEventListener("touchstart", hold, { passive: true });
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("touchend", release);
    el.addEventListener("focusin", hold);
    el.addEventListener("focusout", release);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", remeasure);
      clearTimeout(resume);
      io.disconnect();
      el.removeEventListener("pointerdown", hold);
      el.removeEventListener("touchstart", hold);
      el.removeEventListener("pointerup", release);
      el.removeEventListener("pointercancel", release);
      el.removeEventListener("touchend", release);
      el.removeEventListener("focusin", hold);
      el.removeEventListener("focusout", release);
    };
  }, []);

  useGSAP(
    () => {
      gsap.matchMedia().add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const over = () => Math.max(0, row.current!.scrollWidth - row.current!.parentElement!.clientWidth);
        gsap.to(row.current, {
          x: () => -over(),
          ease: "none",
          scrollTrigger: { trigger: box.current, start: "clamp(top 90%)", end: "top 15%", scrub: 0.6, invalidateOnRefresh: true },
        });
      });
    },
    { scope: box },
  );

  return (
    <section ref={box} aria-label="Ver ofertas por loja" className="halo mb-16 border-y border-line">
      <div ref={strip} className="scrollbar-none overflow-x-auto lg:motion-safe:overflow-x-hidden">
        <ul ref={row} className="flex w-max items-center gap-2 px-5 py-3 sm:px-8">
          {PC_STORES.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => onPick(s.id)}
                className="flex h-14 items-center gap-3 whitespace-nowrap rounded-xl px-5 font-display text-xl font-bold tracking-tight text-mute transition-colors hover:bg-violet-500/10 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neon sm:text-2xl lg:h-20 lg:px-7 lg:text-3xl"
              >
                <StoreIcon src={s.icon} name={s.name} size={28} />
                {s.name}
              </button>
            </li>
          ))}
          {/* segunda volta da faixa no celular, para o loop não ter emenda */}
          {PC_STORES.map((s) => (
            <li key={`copia-${s.id}`} aria-hidden className="lg:hidden motion-reduce:hidden">
              <button
                onClick={() => onPick(s.id)}
                tabIndex={-1}
                className="flex h-14 items-center gap-3 whitespace-nowrap rounded-xl px-5 font-display text-xl font-bold tracking-tight text-mute transition-colors hover:bg-violet-500/10 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neon sm:text-2xl lg:h-20 lg:px-7 lg:text-3xl"
              >
                <StoreIcon src={s.icon} name={s.name} size={28} />
                {s.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
