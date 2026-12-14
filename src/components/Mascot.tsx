"use client";
import { useEffect, useRef, useState } from "react";
import { MOODS, type Mood } from "@/lib/baiacu";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import type { GameCard } from "@/lib/types";

type Say = { mood: Mood; text?: string };
type Api = { swim: () => void; settle: (s: Say) => void; feel: (m: Mood, seconds?: number) => void; modal: (open: boolean) => void };
type Props = { loading: boolean; searching: boolean; failed: boolean; cards: GameCard[]; open: GameCard | null };

const SIZE = 104; // largura nas margens
const SIZE_BAR = 46; // largura dentro do menu
const GAP = 16;
const TOP = 88; // abaixo do menu
const CONTENT = 1088; // max-w-6xl sem o respiro lateral
const MIN_SWIM = 1.2; // segundos: resposta guardada chega na hora, e ele mal sairia do lugar
const W = 424; // tamanho dos desenhos em public/baiacu
const H = 332;
const TAIL = 130; // a cauda vai da borda esquerda do desenho até aqui
const TAG = 335; // daqui até a borda direita fica a etiqueta

/**
 * O baiacu da logo, com o mesmo nado do baiacu do portfólio.
 *
 * - Com margem livre, passeia pelas laterais, fora do texto. Quando troca de lado, cruza a página por trás do
 *   conteúdo e só aparece nos vãos entre os cards.
 * - Sem margem (celular, janela estreita), mora no espaço vazio do menu. Assim nunca cobre o texto.
 *
 * Cruza de um lado para o outro enquanto as lojas respondem, acompanha quem digita, conta o resultado num balão,
 * nada até o card em que o mouse está e reage a cliques.
 * É enfeite: fica fora da leitura de tela e do Tab, e tudo que o balão diz também está na página.
 */
export function Mascot({ loading, searching, failed, cards, open }: Props) {
  const scope = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null); // posição
  const float = useRef<HTMLDivElement>(null); // sobe e desce
  const turn = useRef<HTMLButtonElement>(null); // lado e inclinação
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<Api | null>(null);
  const [say, setSay] = useState<{ text: string; left: boolean }>();

  useGSAP(
    () => {
      const el = root.current!;
      const btn = turn.current!;
      const ctx = canvas.current!.getContext("2d")!;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const dur = (s: number) => (still ? 0 : s);
      const { clamp, random } = gsap.utils;
      const vw = () => document.documentElement.clientWidth;

      // ---- onde ele pode ficar ----
      let mode: "free" | "search" | "type" | "news" = "free";
      let roomy = true; // há margem livre dos dois lados
      let side = 1; // 1 direita, -1 esquerda
      let w = SIZE;
      let h = (SIZE * H) / W;
      const measure = () => {
        const gutter = (vw() - Math.min(CONTENT, vw())) / 2;
        roomy = gutter >= SIZE + GAP;
        w = roomy ? SIZE : SIZE_BAR;
        h = (w * H) / W;
        el.style.width = `${w}px`;
        return gutter;
      };
      const barY = () => (scrollY > 24 ? 10 : 0) + (64 - h) / 2;
      const area = () => {
        const gutter = measure();
        if (!roomy) {
          const nav = document.querySelector("header nav")?.getBoundingClientRect();
          const bar = document.querySelector("header > div")?.getBoundingClientRect();
          const search = innerWidth >= 1024 ? 344 : 0; // a busca do menu aparece depois que a página desce
          const x0 = (nav?.right ?? 0) + 8;
          const x1 = (bar?.right ?? vw()) - search - w - 6;
          return { x0, x1: Math.max(x0, x1), y0: barY(), y1: barY(), fits: x1 >= x0 };
        }
        const inner = Math.min(GAP, (gutter - w) / 2);
        const x0 = side < 0 ? inner : vw() - gutter + inner;
        const x1 = side < 0 ? gutter - w - inner : vw() - w - inner;
        return { x0, x1, y0: TOP, y1: Math.max(TOP, innerHeight - h - GAP), fits: true };
      };
      const at = () => ({ x: Number(gsap.getProperty(el, "x")), y: Number(gsap.getProperty(el, "y")) });
      const center = () => ({ x: at().x + w / 2, y: at().y + h / 2 });

      // ---- desenho ----
      const art = Object.fromEntries(
        MOODS.map((m) => {
          const img = new Image();
          img.src = `/baiacu/${m}.webp`;
          return [m, img];
        }),
      ) as Record<Mood, HTMLImageElement>;
      let felt: Mood | null = null; // reação passageira
      let near = false; // mouse por perto
      let card: Element | null = null; // card em que o mouse está

      /** Desenha em fatias: a cauda varre de um lado para o outro e a etiqueta balança; o corpo do baiacu é rígido. */
      const draw = (beat: number, power: number) => {
        const img = art[felt ?? (near || card ? "risada" : "calmo")];
        if (!img.complete || !img.naturalWidth) return;
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(img, TAIL, 0, TAG - TAIL, H, TAIL, 0, TAG - TAIL, H);
        let x1 = TAIL;
        for (let x = TAIL - 2; x >= 0; x -= 2) {
          const far = (TAIL - x) / TAIL;
          const bend = far ** 1.4 * power;
          // vista de lado, a cauda que vira para longe parece encurtar
          const thin = 2 * (1 - 0.45 * bend * (0.5 + 0.5 * Math.sin(beat - far * 1.2)));
          x1 -= thin;
          ctx.drawImage(img, x, 0, 2, H, x1, 11 * bend * Math.sin(beat - 0.9 - far * 1.2), thin + 0.6, H);
        }
        for (let x = TAG; x < W; x += 3) {
          const far = (x - TAG) / (W - TAG);
          ctx.drawImage(img, x, 0, 3, H, x, 7 * far * power * Math.sin(beat * 0.5), 3, H);
        }
      };

      let moving: gsap.core.Tween | null = null;
      let speaking = false;
      let modal = false;
      let beat = 0;
      let power = 0.35;
      const tick = (_: number, ms: number) => {
        const dt = Math.min(ms / 1000, 0.1);
        power += ((moving ? 1 : 0.35) - power) * (1 - Math.exp(-dt * 3));
        beat += dt * (2.2 + power * 6);
        draw(beat, still ? 0 : power);
        // atrás do conteúdo, menos para falar; com um jogo aberto, só vem à frente quando está na margem
        const x = at().x;
        const edge = x < (vw() - CONTENT) / 2 - w + 8 || x > (vw() + CONTENT) / 2 - 8;
        el.style.zIndex = !roomy ? "45" : modal && edge ? "60" : speaking ? "30" : "0";
      };

      // ---- virar e soltar bolhas ----
      let right = true; // o desenho olha para a direita
      const face = (dir: number) => {
        if (dir > 0 === right) return;
        right = dir > 0;
        gsap.to(btn, { scaleX: right ? 1 : -1, duration: dur(0.3), ease: "power2.inOut" });
      };
      const faceContent = () => face(-side);

      const bubbles = (n = 3) => {
        if (still || !roomy) return;
        const c = center();
        const mouth = c.x + (right ? 1 : -1) * w * 0.14;
        for (let i = 0; i < n; i++) {
          const b = document.createElement("span");
          const t = random(6, 13);
          b.style.cssText = `position:fixed;left:0;top:0;z-index:0;width:${t}px;height:${t}px;border-radius:50%;border:2px solid #c4b5fd;background:rgb(196 181 253 / 0.18);pointer-events:none;opacity:0`;
          scope.current?.append(b);
          gsap.fromTo(
            b,
            { x: mouth - t / 2, y: c.y - t / 2, opacity: 0.9, scale: 0.5 },
            {
              x: `+=${random(-18, 18)}`,
              y: `-=${random(60, 110)}`,
              opacity: 0,
              scale: 1.2,
              duration: random(1.3, 2),
              delay: i * 0.18,
              immediateRender: false,
              ease: "sine.out",
              onComplete: () => b.remove(),
            },
          );
        }
      };

      const hop = () => {
        if (still) return;
        gsap
          .timeline()
          .to(canvas.current, { y: roomy ? -16 : -6, duration: 0.22, ease: "power2.out", overwrite: true })
          .to(canvas.current, { y: 0, duration: 0.5, ease: "bounce.out" });
      };

      let calm: gsap.core.Tween | undefined;
      const feel = (m: Mood, seconds = 2.6) => {
        calm?.kill();
        felt = m === "calmo" ? null : m;
        if (felt) calm = gsap.delayedCall(seconds, () => (felt = null));
      };

      // ---- nadar ----
      let next: gsap.core.Tween | undefined;
      const swimTo = (x: number, y: number, then?: () => void) => {
        const p = at();
        const dx = x - p.x;
        const dy = y - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        moving?.kill();
        if (Math.abs(dx) > 6) face(dx);
        // inclina o corpo na direção em que sobe ou desce
        if (!still) gsap.to(btn, { rotation: clamp(-14, 14, (dy / dist) * 14 * (right ? 1 : -1)), duration: 0.4 });
        moving = gsap.to(el, {
          x,
          y,
          duration: dur(clamp(1.2, 5, dist / 150)),
          ease: "sine.inOut",
          onComplete: () => {
            moving = null;
            if (!still) gsap.to(btn, { rotation: 0, duration: 0.5 });
            then?.();
          },
        });
      };

      const later = (min = 2.5, max = 6) => {
        next?.kill();
        if (!still) next = gsap.delayedCall(random(min, max), roam);
      };
      function roam() {
        if (card) return;
        mode = "free";
        measure();
        if (roomy && !modal && Math.random() < 0.35) side = -side;
        const a = area();
        swimTo(random(a.x0, a.x1), random(a.y0, a.y1), () => {
          faceContent();
          if (Math.random() < 0.55) bubbles(random(2, 4, 1));
          later();
        });
      }

      // ---- busca ----
      let since = 0;
      const swim = () => {
        if (still || mode === "search") return;
        next?.kill();
        mode = "search";
        card = null;
        speaking = false;
        since = gsap.ticker.time;
        setSay(undefined);
        const lap = () => {
          if (!roomy) {
            const a = area();
            return swimTo(at().x > (a.x0 + a.x1) / 2 ? a.x0 : a.x1, a.y0, lap);
          }
          side = -side;
          const a = area();
          bubbles(3);
          swimTo((a.x0 + a.x1) / 2, innerHeight * random(0.35, 0.75), lap);
        };
        lap();
      };

      const settle = ({ mood: m, text }: Say) => {
        const wait = mode === "search" ? Math.max(0, MIN_SWIM - (gsap.ticker.time - since)) : 0;
        next?.kill();
        next = gsap.delayedCall(wait, () => {
          if (m === "calmo") {
            // termina a travessia em que está e volta a passear
            mode = "free";
            const a = area();
            return swimTo((a.x0 + a.x1) / 2, clamp(a.y0, a.y1, at().y), () => {
              faceContent();
              later();
            });
          }
          // dá a notícia no pé da margem mais perto; no menu não cabe balão, só a cara dele muda
          mode = "news";
          measure();
          if (roomy) side = center().x > vw() / 2 ? 1 : -1;
          const a = area();
          swimTo((a.x0 + a.x1) / 2, a.y1, () => {
            faceContent();
            hop();
            feel(m, 4.5);
            bubbles(4);
            if (text && roomy) {
              speaking = true;
              setSay({ text, left: side < 0 });
            }
            next = gsap.delayedCall(4.5, () => {
              speaking = false;
              setSay(undefined);
              mode = "free";
              later(0.5, 2);
            });
          });
        });
      };

      // enquanto a pessoa digita, ele fica por perto da busca, no espaço vazio acima dela
      const onInput = (e: Event) => {
        const input = e.target as HTMLElement;
        if ((input.id !== "hero-q" && input.id !== "head-q") || mode === "search") return;
        feel("bravo", 2.5);
        if (input.id !== "hero-q" || still || !roomy) return;
        const row = input.closest("form")!.parentElement!.getBoundingClientRect();
        if (mode !== "type" && row.top < h + 60) return;
        next?.kill();
        next = gsap.delayedCall(4, roam);
        if (mode === "type") return;
        mode = "type";
        card = null;
        speaking = false;
        setSay(undefined);
        const x = row.right - w;
        const lap = (dir: number) => swimTo(dir > 0 ? x : x - 190, row.top - h - 4, () => lap(-dir));
        lap(1);
      };

      // ---- mouse ----
      // no card: nada pela margem em que já está até a altura dele
      const onOver = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || still || mode !== "free" || modal) return;
        const over = (e.target as Element).closest?.("main [data-reveal], main [data-drop]") ?? null;
        if (over === card) return;
        card = over;
        if (!over) return later(1.5, 3.5);
        measure();
        if (!roomy) return;
        next?.kill();
        side = center().x < vw() / 2 ? -1 : 1;
        const a = area();
        const r = over.getBoundingClientRect();
        swimTo(side < 0 ? a.x1 : a.x0, clamp(a.y0, a.y1, Math.max(r.top, TOP) + 24), () => {
          faceContent();
          if (card === over) bubbles(2);
        });
      };
      const onMove = (e: PointerEvent) => {
        const c = center();
        near = !moving && Math.hypot(e.clientX - c.x, e.clientY - c.y) < (roomy ? 160 : 60);
      };

      // clicar troca a cara dele; depois de uma pausa, recomeça da primeira
      const faces = ["uau", "risada", "piscada", "susto", "bravo"] as const;
      let pokes = 0;
      let poked = 0;
      const onPoke = () => {
        if (Date.now() - poked > 4000) pokes = 0;
        poked = Date.now();
        feel(faces[pokes++ % faces.length], 1.8);
        hop();
        bubbles(4);
      };
      const onReact = (e: Event) => mode === "free" && feel((e as CustomEvent<Mood>).detail);

      api.current = {
        swim,
        settle,
        feel,
        modal: (on) => {
          modal = on;
          card = null;
          if (mode === "free" && !moving) later();
        },
      };

      // ---- início ----
      const place = () => {
        const a = area();
        gsap.set(el, { x: (a.x0 + a.x1) / 2, y: a.y0 + (a.y1 - a.y0) * 0.35, autoAlpha: a.fits ? 1 : 0 });
        faceContent();
      };
      place();
      let width = vw();
      let wait: gsap.core.Tween | undefined;
      const onResize = () => {
        if (vw() === width && roomy === false) return; // no celular, a barra do navegador muda só a altura
        wait?.kill();
        wait = gsap.delayedCall(0.2, () => {
          width = vw();
          moving?.kill();
          moving = null;
          card = null;
          place();
          if (mode !== "search") return later();
          mode = "free";
          swim();
        });
      };
      // no menu, acompanha a barra quando ela se solta do topo
      let y = barY();
      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: () => {
          if (mode === "type") roam();
          if (roomy || y === barY()) return;
          y = barY();
          if (moving) {
            const a = area();
            swimTo(a.x1, y, () => later());
          } else gsap.to(el, { y, duration: dur(0.5), ease: "expo.out" });
        },
      });

      if (!still) gsap.to(float.current, { y: () => (roomy ? -7 : -3), duration: 1.6, ease: "sine.inOut", yoyo: true, repeat: -1 });
      gsap.ticker.add(tick);
      document.addEventListener("input", onInput);
      document.addEventListener("pointerover", onOver, { passive: true });
      document.addEventListener("pointermove", onMove, { passive: true });
      btn.addEventListener("click", onPoke);
      addEventListener("baiacu", onReact);
      addEventListener("resize", onResize);
      later(3.5, 5);
      return () => {
        gsap.ticker.remove(tick);
        document.removeEventListener("input", onInput);
        document.removeEventListener("pointerover", onOver);
        document.removeEventListener("pointermove", onMove);
        btn.removeEventListener("click", onPoke);
        removeEventListener("baiacu", onReact);
        removeEventListener("resize", onResize);
        [calm, next, wait, moving].forEach((t) => t?.kill());
        gsap.killTweensOf([el, btn, float.current, canvas.current]);
        api.current = null;
      };
    },
    { scope },
  );

  // lê o resultado na hora em que a busca termina, sem reagir de novo quando a lista cresce
  const last = useRef({ searching, failed, cards });
  useEffect(() => {
    last.current = { searching, failed, cards };
  });
  useEffect(() => {
    if (loading) return api.current?.swim();
    const { searching: s, failed: f, cards: c } = last.current;
    if (f) return api.current?.settle({ mood: "susto", text: "As lojas não responderam." });
    if (!s) return api.current?.settle({ mood: "calmo" });
    if (!c.length) return api.current?.settle({ mood: "susto", text: "Não achei nada com esse nome." });
    const off = Math.max(...c.map((x) => x.rows[0].savings));
    const found = `Achei ${c.length} resultado${c.length === 1 ? "" : "s"}!`;
    api.current?.settle(off >= 40 ? { mood: "uau", text: `${found} Tem desconto de ${off}%.` } : { mood: "piscada", text: found });
  }, [loading]);

  useEffect(() => {
    api.current?.modal(!!open);
    if (open) api.current?.feel(open.rows[0].savings >= 50 ? "uau" : open.rows[0].savings > 0 ? "risada" : "piscada", 3);
  }, [open]);

  return (
    <div ref={scope} aria-hidden>
      <div ref={root} data-mascot className="pointer-events-none invisible fixed left-0 top-0" style={{ zIndex: 0 }}>
        {say && (
          <p
            className={`absolute bottom-full mb-3 w-max max-w-56 rounded-2xl bg-white px-4 py-2.5 text-sm font-semibold leading-snug text-ink shadow-xl shadow-black/50 ${say.left ? "left-1 rounded-bl-sm" : "right-1 rounded-br-sm"}`}
          >
            {say.text}
          </p>
        )}
        <div ref={float}>
          <button ref={turn} type="button" tabIndex={-1} className="pointer-events-auto block w-full cursor-pointer">
            <canvas ref={canvas} width={W} height={H} className="block aspect-[424/332] w-full" />
          </button>
        </div>
      </div>
    </div>
  );
}
