"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useEffect, useRef, type RefObject } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/** Quem pede menos movimento no sistema vê a página pronta, sem animação. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/** Mostra os filhos de `scope` em grupos, conforme entram na tela. Quem já apareceu não some de novo. */
export function useReveal(scope: RefObject<HTMLElement | null>, items: unknown) {
  const seen = useRef(new WeakSet<Element>());
  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        const fresh = gsap.utils.toArray<HTMLElement>("[data-reveal]", scope.current).filter((el) => !seen.current.has(el));
        if (!fresh.length) return;
        // só opacidade, sem visibility: o card continua alcançável pela tecla Tab
        gsap.set(fresh, { opacity: 0, y: 32 });
        // IntersectionObserver, e não ScrollTrigger com `once`: criar vários já visíveis de uma vez
        // (o "Carregar mais jogos") faz o ScrollTrigger se apagar no meio da própria lista e quebra a página
        const io = new IntersectionObserver(
          (entries) => {
            const visible = entries.filter((e) => e.isIntersecting).map((e) => e.target);
            if (!visible.length) return;
            visible.forEach((el) => {
              seen.current.add(el);
              io.unobserve(el);
            });
            gsap.to(visible, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", stagger: { amount: Math.min(0.25, visible.length * 0.05) }, overwrite: true, clearProps: "opacity,transform" });
          },
          { rootMargin: "0px 0px -4% 0px" },
        );
        fresh.forEach((el) => io.observe(el));
        return () => io.disconnect();
      });
    },
    { dependencies: [items], scope, revertOnUpdate: true },
  );
}

/** As seções chegam aos poucos e mudam a altura da página; recalcula onde cada animação começa. */
export function useScrollRefresh() {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let height = 0;
    const ro = new ResizeObserver(([e]) => {
      if (Math.abs(e.contentRect.height - height) < 2) return;
      height = e.contentRect.height;
      clearTimeout(t);
      t = setTimeout(() => ScrollTrigger.refresh(true), 120); // true: espera a rolagem acabar, senão ela para no meio
    });
    ro.observe(document.body);
    return () => {
      clearTimeout(t);
      ro.disconnect();
    };
  }, []);
}

export { gsap, ScrollTrigger, SplitText, useGSAP };
