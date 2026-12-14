"use client";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Info, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useComparison } from "@/lib/comparison";
import { fmt } from "@/lib/format";
import type { GameCard } from "@/lib/types";
import { Cover, StoreIcon } from "./Cover";
import { GiftArt } from "./GiftArt";
import { useScores } from "@/lib/scores";
import { ScoreBadge } from "./MetacriticBadge";

const EASE = [0.16, 1, 0.3, 1] as const;

export function GameModal({ card, onClose }: { card: GameCard | null; onClose: () => void }) {
  const current = useComparison(card?.pc ? card.title : null); // nas outras guias o card já traz todas as lojas
  const checking = !!card?.pc && !current?.done;
  const scores = useScores(card);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!card) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = "";
    };
  }, [card, onClose]);

  // os preços do card aparecem na hora; cada loja entra quando responde
  const fresh = current?.result?.rows ?? [];
  const rows = [...fresh, ...(card?.rows ?? []).filter((r) => !fresh.some((f) => f.store.id === r.store.id))].sort((a, b) => a.price - b.price);
  const best = rows[0];
  const max = Math.max(...rows.map((r) => r.price), 1);
  const saving = rows.length > 1 ? rows[rows.length - 1].price - best.price : 0;
  const failed = (current?.result?.failed ?? []).filter((name) => !rows.some((r) => r.store.name === name));

  return (
    <AnimatePresence>
      {card && (
        <motion.div className="fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/75 backdrop-blur-md" onClick={onClose} />
          <div
            className="relative flex h-full items-start justify-center overflow-y-auto p-3 sm:p-8"
            onClick={(e) => e.target === e.currentTarget && onClose()}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`Preços de ${card.title}`}
              initial={{ y: 40, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 24, opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="relative my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-panel shadow-[0_40px_120px_-30px_rgba(168,85,247,0.55)]"
            >
              <div className="relative">
                <motion.div
                  layoutId={`art-${card.key}`}
                  className={`relative max-h-[48svh] w-full overflow-hidden bg-panel-2 ${card.pc ? "aspect-[460/215]" : card.gift ? "aspect-[5/2]" : "aspect-video"}`}
                >
                  {card.gift ? (
                    <GiftArt gift={card.gift} large />
                  ) : (
                    <>
                      {/* a arte aparece inteira; o que sobrar nas laterais é preenchido por ela mesma desfocada */}
                      <Cover
                        src={card.image}
                        fallback={card.fallback}
                        alt=""
                        className="absolute inset-0 size-full scale-125 object-cover blur-2xl brightness-50"
                      />
                      <Cover src={card.image} fallback={card.fallback} alt="" className="absolute inset-0 size-full object-contain" />
                    </>
                  )}
                </motion.div>
                <button
                  ref={closeRef}
                  onClick={onClose}
                  aria-label="Fechar"
                  className="absolute right-3 top-3 grid size-10 place-items-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur transition hover:scale-105 hover:bg-black/70 active:scale-95 focus-visible:outline-2 focus-visible:outline-neon"
                >
                  <X className="size-5" />
                </button>
                <div className="px-5 pb-1 pt-5 sm:px-7">
                  <h2 className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl">{card.title}</h2>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <p className="text-sm text-mute">
                      {checking ? "Conferindo as outras lojas…" : rows.length > 1 ? `Comparado em ${rows.length} lojas` : "Encontrado em 1 das lojas que comparamos"}
                    </p>
                    <AnimatePresence>
                      {(scores?.metacritic || scores?.opencritic) && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ type: "spring", bounce: 0.4, duration: 0.5 }}
                          className="flex items-center gap-4"
                        >
                          {scores.metacritic && <ScoreBadge m={scores.metacritic} source="metacritic" />}
                          {scores.opencritic && <ScoreBadge m={scores.opencritic} source="opencritic" />}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-6 pt-2 sm:px-7">
                {best && (
                  <>
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
                      className="relative mt-3 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-600/20 via-fuchsia-600/10 to-transparent p-5"
                    >
                      <div className="absolute -right-10 -top-16 size-48 rounded-full bg-violet-500/30 blur-3xl" />
                      <div className="relative">
                        <div className="flex items-center gap-2 text-sm text-violet-200">
                          <StoreIcon src={best.store.icon} name={best.store.name} size={18} />
                          {rows.length > 1 ? "Mais barato agora na" : "Preço na"} <strong className="text-white">{best.store.name}</strong>
                        </div>
                        <div className="mt-1 flex items-baseline gap-3">
                          <span className="font-mono text-4xl font-bold tracking-tight text-deal">{fmt(best.price)}</span>
                          {best.savings > 0 && (
                            <span className="rounded-md bg-deal px-1.5 py-0.5 font-mono text-xs font-bold text-ink">-{best.savings}%</span>
                          )}
                        </div>
                        {best.edition && <p className="mt-1 text-sm text-violet-200">{best.edition}</p>}
                        {saving > 0.01 && rows.every((r) => !r.edition) && <p className="mt-1 text-sm text-mute">{fmt(saving)} a menos que na loja mais cara</p>}
                      </div>
                      <a
                        href={best.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:-translate-y-0.5 hover:bg-violet-100 active:translate-y-0 active:scale-[0.98]"
                      >
                        Comprar na {best.store.name} <ArrowUpRight className="size-4" />
                      </a>
                    </motion.div>

                    <ul className="mt-5 space-y-2">
                      {rows.map((r, i) => {
                        const pct = Math.max(6, (r.price / max) * 100);
                        return (
                          <motion.li
                            key={r.store.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.45, ease: EASE, delay: 0.15 + i * 0.05 }}
                            className={`group relative grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-2 sm:gap-x-4 overflow-hidden rounded-xl border px-4 py-3 sm:grid-cols-[160px_1fr_auto_auto] ${
                              i === 0 ? "border-violet-400/40 bg-violet-500/10" : "border-line bg-panel-2/60"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <StoreIcon src={r.store.icon} name={r.store.name} size={20} />
                              <div className="min-w-0">
                                <div className="truncate text-sm font-medium text-white">{r.store.name}</div>
                                {r.edition && <div className="line-clamp-2 text-[11px] leading-tight text-violet-200">{r.edition}</div>}
                                {r.note && <div className="line-clamp-2 text-[11px] leading-tight text-mute">{r.note}</div>}
                              </div>
                            </div>
                            <div className="order-last col-span-3 h-1.5 overflow-hidden rounded-full bg-white/5 sm:order-none sm:col-span-1">
                              <motion.div
                                className={`h-full rounded-full ${i === 0 ? "bg-deal" : "bg-white/20"}`}
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.9, ease: EASE, delay: 0.25 + i * 0.05 }}
                              />
                            </div>
                            <div className="text-right">
                              <div className={`font-mono text-[15px] font-bold ${i === 0 ? "text-deal" : "text-white"}`}>{fmt(r.price)}</div>
                              <div className="font-mono text-[11px] text-mute">
                                {r.savings > 0 ? (
                                  <>
                                    <span className="line-through">{fmt(r.normal)}</span> <span className="text-deal">-{r.savings}%</span>
                                  </>
                                ) : (
                                  r.price > 0 && "sem desconto"
                                )}
                              </div>
                            </div>
                            <a
                              href={r.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Ver na ${r.store.name}`}
                              className="grid size-10 place-items-center rounded-lg border border-line text-mute transition hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white active:scale-95"
                            >
                              <ArrowUpRight className="size-4" />
                            </a>
                          </motion.li>
                        );
                      })}
                    </ul>

                    <div className="mt-5 space-y-2 text-[13px] text-mute">
                      <p className="flex items-start gap-2">
                        <Info className="mt-0.5 size-4 shrink-0 text-violet-300" />
                        <span>
                          {card.gift
                            ? "Cartão digital para conta brasileira. Confira na loja a forma de pagamento e as regras de resgate antes de comprar."
                            : "Preço em reais da loja brasileira, sem precisar de assinatura."}
                          {rows.some((r) => r.edition) && " Nem todas as lojas estão com a mesma edição: veja o nome embaixo de cada uma."}
                          {rows.some((r) => r.link.includes("itad.link")) && " Parte dos preços vem do IsThereAnyDeal."}
                          {failed.length > 0 && ` Sem resposta agora: ${failed.join(", ")}.`}
                          {current?.failed && " Não deu para conferir as outras lojas agora."}
                        </span>
                      </p>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
