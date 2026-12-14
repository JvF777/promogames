"use client";
import { useEffect, useRef } from "react";
import { PC_STORES } from "@/lib/stores";
import { StoreIcon } from "./Cover";

/**
 * Todas as lojas comparadas no PC. A faixa anda sozinha, em loop. O mouse em cima ou o dedo param a faixa,
 * para dar tempo de escolher ou arrastar; ao sair ou soltar, ela volta a andar.
 */
export function StoreStrip({ onPick }: { onPick: (store: string) => void }) {
  const row = useRef<HTMLUListElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = strip.current!;
    const mq = matchMedia("(prefers-reduced-motion: no-preference)");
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
    // depois do dedo, espera o arrasto terminar de deslizar antes de seguir de onde parou
    const release = (e?: Event) => {
      clearTimeout(resume);
      const wait = e?.type === "mouseleave" ? 300 : 1800;
      resume = setTimeout(() => {
        const loop = width();
        pos = el.scrollLeft >= loop ? el.scrollLeft - loop : el.scrollLeft;
        held = false;
      }, wait);
    };
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    el.addEventListener("pointerdown", hold);
    el.addEventListener("touchstart", hold, { passive: true });
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("touchend", release);
    el.addEventListener("focusin", hold);
    el.addEventListener("mouseenter", hold);
    el.addEventListener("mouseleave", release);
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
      el.removeEventListener("mouseenter", hold);
      el.removeEventListener("mouseleave", release);
      el.removeEventListener("focusout", release);
    };
  }, []);

  return (
    <section aria-label="Ver ofertas por loja" className="halo mb-16 border-y border-line">
      <div ref={strip} className="scrollbar-none overflow-x-auto [mask-image:linear-gradient(to_right,transparent,#000_5%,#000_95%,transparent)]">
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
          {/* mais duas voltas: o loop não tem emenda nem em tela muito larga */}
          {[1, 2].flatMap((n) =>
            PC_STORES.map((s) => (
            <li key={`${n}-${s.id}`} aria-hidden className="motion-reduce:hidden">
              <button
                onClick={() => onPick(s.id)}
                tabIndex={-1}
                className="flex h-14 items-center gap-3 whitespace-nowrap rounded-xl px-5 font-display text-xl font-bold tracking-tight text-mute transition-colors hover:bg-violet-500/10 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neon sm:text-2xl lg:h-20 lg:px-7 lg:text-3xl"
              >
                <StoreIcon src={s.icon} name={s.name} size={28} />
                {s.name}
              </button>
            </li>
          )),
          )}
        </ul>
      </div>
    </section>
  );
}
