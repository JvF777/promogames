"use client";
import { animate, AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  BookOpen,
  Car,
  Check,
  Compass,
  Crosshair,
  Dices,
  Ghost,
  Hourglass,
  Monitor,
  RotateCcw,
  Shuffle,
  Sprout,
  Swords,
  User,
  Users,
  Wand2,
  Zap,
  Brain,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { BsNintendoSwitch } from "react-icons/bs";
import { FaPlaystation, FaXbox } from "react-icons/fa";
import type { Mood } from "@/lib/baiacu";
import { fmt } from "@/lib/format";
import { gsap, useGSAP } from "@/lib/gsap";
import { GENRES, type Answers, type Genre, type Pick } from "@/lib/next-game-quiz";
import type { GameCard as Card } from "@/lib/types";
import { Cover, StoreIcon } from "./Cover";
import { GameCard } from "./GameCard";
import { useScores } from "@/lib/scores";
import { MetaTag, ScoreBadge } from "./MetacriticBadge";

type Icon = ComponentType<{ className?: string }>;
type Option<T extends string> = {
  id: T;
  label: string;
  hint?: string;
  icon?: Icon;
  mood: Mood;
  line: string;
};
type Line = { mood: Mood; text: string };

/* ---------------- perguntas ---------------- */

const PLATFORM: Option<Answers["platform"]>[] = [
  {
    id: "pc",
    label: "PC",
    icon: Monitor,
    mood: "risada",
    line: "PC! Lá tem promoção de monte.",
  },
  {
    id: "playstation",
    label: "PlayStation",
    icon: FaPlaystation,
    mood: "uau",
    line: "PlayStation, boa escolha!",
  },
  {
    id: "xbox",
    label: "Xbox",
    icon: FaXbox,
    mood: "piscada",
    line: "Xbox, anotado.",
  },
  {
    id: "switch",
    label: "Nintendo Switch",
    icon: BsNintendoSwitch,
    mood: "risada",
    line: "Switch! Dá pra jogar em qualquer lugar.",
  },
];

const PRICE: Option<Answers["max"]>[] = [
  {
    id: "30",
    label: "Até R$ 30",
    mood: "piscada",
    line: "Até R$ 30? Deixa comigo, acho coisa boa.",
  },
  {
    id: "60",
    label: "Até R$ 60",
    mood: "risada",
    line: "R$ 60 dá pra muita coisa.",
  },
  {
    id: "100",
    label: "Até R$ 100",
    mood: "uau",
    line: "R$ 100! Agora abriu o leque.",
  },
  {
    id: "200",
    label: "Até R$ 200",
    mood: "uau",
    line: "Até R$ 200? Tá podendo!",
  },
  {
    id: "",
    label: "Tanto faz",
    mood: "uau",
    line: "Sem limite? Gostei de você.",
  },
];

const GENRE_LOOK: Record<Genre, { icon: Icon; mood: Mood; line: string }> = {
  acao: { icon: Swords, mood: "bravo", line: "Ação! Bora quebrar tudo." },
  aventura: { icon: Compass, mood: "uau", line: "Aventura, adoro explorar." },
  rpg: { icon: Wand2, mood: "piscada", line: "RPG, pra subir de nível." },
  tiro: { icon: Crosshair, mood: "bravo", line: "Tiro? Mira firme, hein." },
  estrategia: {
    icon: Brain,
    mood: "piscada",
    line: "Estratégia, gosto de quem pensa.",
  },
  corrida: { icon: Car, mood: "risada", line: "Vruuum!" },
  terror: { icon: Ghost, mood: "susto", line: "Terror?! Já tô tremendo." },
  casual: { icon: Sprout, mood: "risada", line: "Relaxar também é jogar." },
};

const MODE: Option<Answers["mode"]>[] = [
  {
    id: "solo",
    label: "Sozinho",
    hint: "No meu ritmo",
    icon: User,
    mood: "piscada",
    line: "Sozinho, no seu ritmo.",
  },
  {
    id: "amigos",
    label: "Com amigos",
    hint: "Online ou no mesmo sofá",
    icon: Users,
    mood: "risada",
    line: "Com a galera é mais divertido!",
  },
  {
    id: "tanto",
    label: "Tanto faz",
    icon: Shuffle,
    mood: "calmo",
    line: "Tanto faz, beleza.",
  },
];

const STYLE: Option<Answers["style"]>[] = [
  {
    id: "rapido",
    label: "Partidas rápidas",
    hint: "Pra jogar um pouco por vez",
    icon: Zap,
    mood: "risada",
    line: "Rapidinho, entendi.",
  },
  {
    id: "historia",
    label: "Uma boa história",
    hint: "Pra se envolver do começo ao fim",
    icon: BookOpen,
    mood: "uau",
    line: "Uma boa história, que lindo.",
  },
  {
    id: "longo",
    label: "Muitas horas",
    hint: "Mundo grande, pra jogar por meses",
    icon: Hourglass,
    mood: "uau",
    line: "Pra jogar por meses!",
  },
  {
    id: "tanto",
    label: "Tanto faz",
    icon: Shuffle,
    mood: "calmo",
    line: "Qualquer um, então.",
  },
];

const STEPS = [
  {
    title: "Onde você joga?",
    ask: {
      mood: "calmo",
      text: "Oi! Eu escolho seu próximo jogo. Onde você joga?",
    },
  },
  {
    title: "Até quanto quer gastar?",
    ask: { mood: "piscada", text: "E quanto cabe no bolso?" },
  },
  {
    title: "O que você curte jogar?",
    hint: "Pode marcar mais de um.",
    ask: { mood: "risada", text: "O que você curte? Pode marcar vários." },
  },
  {
    title: "Vai jogar com quem?",
    ask: { mood: "calmo", text: "Vai jogar sozinho ou com amigos?" },
  },
  {
    title: "Que tipo de jogo você quer agora?",
    ask: { mood: "piscada", text: "Última: que tipo de jogo você quer?" },
  },
] satisfies { title: string; hint?: string; ask: Line }[];

const POKES: Line[] = [
  { mood: "risada", text: "Ei, isso faz cócegas!" },
  { mood: "bravo", text: "Não me aperta que eu inflo!" },
  { mood: "piscada", text: "Tô de olho nas promoções." },
  { mood: "susto", text: "Psiu, responde aí!" },
];

const START: Answers = {
  platform: "pc",
  max: "",
  genres: [],
  mode: "tanto",
  style: "tanto",
};
type Phase = "quiz" | "loading" | "spin" | "result" | "empty" | "error";

const query = (a: Answers) =>
  new URLSearchParams({
    platform: a.platform,
    max: a.max,
    genres: a.genres.join(","),
    mode: a.mode,
    style: a.style,
  }).toString();

/** Sorteia entre os que mais combinam: quanto maior a nota, mais chance. */
function draw(picks: Pick[], skip: Set<string>): number {
  const pool = picks
    .slice(0, 6)
    .map((p, i) => ({ i, p }))
    .filter(({ p }) => !skip.has(p.card.key));
  const from = pool.length ? pool : picks.map((p, i) => ({ i, p }));
  const low = Math.min(...from.map(({ p }) => p.match));
  const weights = from.map(({ p }) => (p.match - low + 6) ** 2);
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let k = 0; k < from.length; k++) if ((r -= weights[k]) <= 0) return from[k].i;
  return from[0].i;
}

/* ---------------- aba ---------------- */

export function NextGame({ onOpen }: { onOpen: (c: Card) => void }) {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [a, setA] = useState<Answers>(START);
  const [phase, setPhase] = useState<Phase>("quiz");
  const [picks, setPicks] = useState<Pick[]>([]);
  const [total, setTotal] = useState(0);
  const [winner, setWinner] = useState(0);
  const [spins, setSpins] = useState(0);
  const [error, setError] = useState("");
  const seen = useRef(new Set<string>());
  const title = useRef<HTMLHeadingElement>(null);

  // o que o baiacu diz e faz
  const [line, setLine] = useState<Line>(STEPS[0].ask);
  const [hop, setHop] = useState(0);
  const [puff, setPuff] = useState(false);
  const askLater = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = (l: Line, jump = true) => {
    clearTimeout(askLater.current);
    setLine(l);
    if (jump) setHop((n) => n + 1);
  };
  useEffect(() => () => clearTimeout(askLater.current), []);

  const goTo = (n: number, wait = 1300) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
    clearTimeout(askLater.current);
    askLater.current = setTimeout(() => setLine(STEPS[n].ask), wait);
  };
  // o título da pergunta nova recebe o foco de quem navega pelo teclado
  useEffect(() => {
    if (phase === "quiz" && document.activeElement?.closest("[data-quiz]")) title.current?.focus({ preventScroll: true });
  }, [step, phase]);

  const choose = <T extends string>(o: Option<T>, set: (v: T) => Answers, then: (next: Answers) => void) => {
    const next = set(o.id);
    setA(next);
    say({ mood: o.mood, text: o.line });
    setTimeout(() => then(next), 420);
  };

  const run = async (ans: Answers, again = false) => {
    setPhase("loading");
    setPuff(true);
    say({
      mood: "susto",
      text: again ? "Mais uma rodada!" : "Procurando nas promoções…",
    });
    try {
      const r = await fetch(`/api/next?${query(ans)}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "As lojas não responderam agora.");
      const list = j.picks as Pick[];
      setPicks(list);
      setTotal(j.total);
      if (!list.length) {
        setPuff(false);
        setPhase("empty");
        return say({
          mood: "susto",
          text: "Nenhuma promoção combinou com tudo isso.",
        });
      }
      seen.current = new Set();
      spin(list);
    } catch (e) {
      setPuff(false);
      setError((e as Error).message === "Failed to fetch" ? "Sem conexão com o site agora." : (e as Error).message);
      setPhase("error");
      say({ mood: "susto", text: "Ih, as lojas não responderam." });
    }
  };

  const spin = (list = picks) => {
    const w = draw(list, seen.current);
    seen.current.add(list[w].card.key);
    setWinner(w);
    setSpins((n) => n + 1);
    setPuff(true);
    setPhase("spin");
    say({ mood: "susto", text: "Rodando a roleta…" });
  };

  const landed = () => {
    setPuff(false);
    setPhase("result");
    say({
      mood: "uau",
      text: `Esse é a sua cara! Combina ${picks[winner].match}% com você.`,
    });
  };

  const restart = () => {
    setPhase("quiz");
    setA(START);
    setPicks([]);
    setDir(-1);
    setStep(0);
    say(STEPS[0].ask);
  };

  const loosen = (patch: Partial<Answers>) => {
    const next = { ...a, ...patch };
    setA(next);
    run(next);
  };

  const warm = (p: Answers["platform"]) => fetch(`/api/next?platform=${p}`).catch(() => {}); // já vai lendo as lojas enquanto a pessoa responde

  const poke = (n: number) => {
    const p = POKES[n % POKES.length];
    say(p);
    if (phase === "quiz") askLater.current = setTimeout(() => setLine(STEPS[step].ask), 2200);
  };

  const won = picks[winner];

  return (
    <section className="mx-auto max-w-6xl px-5 pb-24 pt-28 sm:px-8 sm:pt-32">
      <div className="halo mb-8 max-w-2xl sm:mb-12">
        <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-6xl">Qual vai ser seu próximo jogo?</h1>
        <p className="mt-3 text-base text-mute sm:text-lg">Responda 5 perguntas e o baiacu gira a roleta entre as promoções que combinam com você.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr] lg:gap-10">
        <Host line={line} hop={hop} puff={puff} onPoke={poke} />

        <div
          data-quiz
          className="relative overflow-hidden sm:min-h-[420px] rounded-3xl border border-line bg-panel/90 p-5 shadow-[0_40px_120px_-60px_rgba(168,85,247,0.6)] backdrop-blur sm:p-8"
        >
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            {phase === "quiz" && (
              <motion.div
                key={`q${step}`}
                custom={dir}
                variants={slide}
                initial="in"
                animate="on"
                exit="out"
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <Progress step={step} />
                <h2 ref={title} tabIndex={-1} className="mt-6 font-display text-2xl font-bold tracking-tight text-white outline-none sm:text-3xl">
                  {STEPS[step].title}
                </h2>
                {"hint" in STEPS[step] && <p className="mt-1 text-sm text-mute">{STEPS[step].hint}</p>}

                <div className="mt-6">
                  {step === 0 && (
                    <Choices
                      cols="grid-cols-2"
                      options={PLATFORM}
                      pick={(o) => {
                        warm(o.id);
                        choose(
                          o,
                          (v) => ({ ...a, platform: v }),
                          () => goTo(1),
                        );
                      }}
                    />
                  )}
                  {step === 1 && (
                    <Choices
                      cols="grid-cols-2 sm:grid-cols-3"
                      options={PRICE}
                      pick={(o) =>
                        choose(
                          o,
                          (v) => ({ ...a, max: v }),
                          () => goTo(2),
                        )
                      }
                    />
                  )}
                  {step === 2 && (
                    <>
                      <div className="grid auto-rows-fr grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {GENRES.map((g) => {
                          const look = GENRE_LOOK[g.id];
                          const on = a.genres.includes(g.id);
                          return (
                            <Tile
                              key={g.id}
                              stack
                              on={on}
                              icon={look.icon}
                              label={g.label}
                              onClick={() => {
                                setA({
                                  ...a,
                                  genres: on ? a.genres.filter((x) => x !== g.id) : [...a.genres, g.id],
                                });
                                if (!on) say({ mood: look.mood, text: look.line });
                              }}
                            />
                          );
                        })}
                      </div>
                      <div className="mt-6 flex justify-end">
                        <motion.button
                          type="button"
                          layout
                          onClick={() => {
                            if (!a.genres.length)
                              say({
                                mood: "uau",
                                text: "De tudo um pouco, gostei.",
                              });
                            goTo(3, a.genres.length ? 300 : 1300);
                          }}
                          whileTap={{ scale: 0.97 }}
                          className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-ink transition hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon"
                        >
                          {a.genres.length ? `Continuar com ${a.genres.length}` : "Qualquer gênero"}
                        </motion.button>
                      </div>
                    </>
                  )}
                  {step === 3 && (
                    <Choices
                      cols="grid-cols-1 sm:grid-cols-3"
                      options={MODE}
                      pick={(o) =>
                        choose(
                          o,
                          (v) => ({ ...a, mode: v }),
                          () => goTo(4),
                        )
                      }
                    />
                  )}
                  {step === 4 && <Choices cols="grid-cols-1 sm:grid-cols-2" options={STYLE} pick={(o) => choose(o, (v) => ({ ...a, style: v }), run)} />}
                </div>

                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => goTo(step - 1, 0)}
                    className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm text-mute transition hover:text-white focus-visible:outline-2 focus-visible:outline-neon"
                  >
                    <ArrowLeft className="size-4" /> Voltar
                  </button>
                )}
              </motion.div>
            )}

            {(phase === "loading" || phase === "spin") && (
              <motion.div
                key="roleta"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                <p className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl" aria-live="polite">
                  {phase === "loading" ? "Procurando nas promoções…" : "Rodando a roleta…"}
                </p>
                <p className="mt-1 text-sm text-mute">
                  {phase === "loading"
                    ? "Lendo as lojas e vendo o que combina com você."
                    : `${total} jogo${total === 1 ? "" : "s"} em promoção combinam com você. A roleta sorteia entre os melhores.`}
                </p>
                <div className="mt-8">{phase === "spin" ? <Reel key={spins} picks={picks} winner={winner} onDone={landed} /> : <ReelWaiting />}</div>
              </motion.div>
            )}

            {phase === "result" && won && (
              <motion.div key={`r${spins}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                <Result pick={won} onOpen={onOpen} />
                <div className="mt-7 flex flex-wrap gap-3">
                  {picks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => spin()}
                      className="inline-flex h-12 items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-violet-500/20 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-neon"
                    >
                      <Dices className="size-4" /> Girar de novo
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={restart}
                    className="inline-flex h-12 items-center gap-2 rounded-xl px-4 text-sm text-mute transition hover:text-white focus-visible:outline-2 focus-visible:outline-neon"
                  >
                    <RotateCcw className="size-4" /> Refazer perguntas
                  </button>
                </div>
              </motion.div>
            )}

            {(phase === "empty" || phase === "error") && (
              <motion.div key={phase} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {phase === "empty" ? "Nenhuma promoção combinou com tudo isso" : "Não deu para girar a roleta"}
                </p>
                <p className="mt-2 text-mute">{phase === "empty" ? "Afrouxe uma das respostas e eu procuro de novo." : error}</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  {phase === "error" && <Pill onClick={() => run(a)}>Tentar de novo</Pill>}
                  {phase === "empty" && a.max && <Pill onClick={() => loosen({ max: "" })}>Qualquer preço</Pill>}
                  {phase === "empty" && a.genres.length > 0 && <Pill onClick={() => loosen({ genres: [] })}>Qualquer gênero</Pill>}
                  {phase === "empty" && (a.mode !== "tanto" || a.style !== "tanto") && (
                    <Pill onClick={() => loosen({ mode: "tanto", style: "tanto" })}>Qualquer estilo</Pill>
                  )}
                  <button type="button" onClick={restart} className="inline-flex h-11 items-center gap-2 px-3 text-sm text-mute hover:text-white">
                    <RotateCcw className="size-4" /> Refazer perguntas
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {phase === "result" && picks.length > 1 && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="mt-14"
        >
          <h2 className="halo font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Também combinam com você</h2>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {picks
              .filter((_, i) => i !== winner)
              .slice(0, 4)
              .map((p) => (
                <div key={p.card.key} className="grid">
                  <GameCard card={p.card} onOpen={onOpen} />
                </div>
              ))}
          </div>
        </motion.div>
      )}
    </section>
  );
}

const slide = {
  in: (d: number) => ({ opacity: 0, x: 40 * d }),
  on: { opacity: 1, x: 0 },
  out: (d: number) => ({ opacity: 0, x: -40 * d }),
};

function Progress({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-1 gap-1.5" aria-hidden>
        {STEPS.map((_, i) => (
          <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <motion.span
              className="block h-full rounded-full bg-deal"
              initial={false}
              animate={{ scaleX: i <= step ? 1 : 0 }}
              style={{ originX: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            />
          </span>
        ))}
      </div>
      <span className="text-xs tabular-nums text-mute">
        Pergunta {step + 1} de {STEPS.length}
      </span>
    </div>
  );
}

function Choices<T extends string>({ options, pick, cols }: { options: Option<T>[]; pick: (o: Option<T>) => void; cols: string }) {
  const [picked, setPicked] = useState<T | null>(null);
  return (
    <div className={`grid auto-rows-fr gap-2.5 ${cols}`}>
      {options.map((o) => (
        <Tile
          key={o.id}
          stack={cols.startsWith("grid-cols-2")}
          on={picked === o.id}
          icon={o.icon}
          label={o.label}
          hint={o.hint}
          onClick={() => {
            if (picked !== null) return; // um toque só: a próxima pergunta já está vindo
            setPicked(o.id);
            pick(o);
          }}
        />
      ))}
    </div>
  );
}

function Tile({ on, icon: I, label, hint, stack, onClick }: { on: boolean; icon?: Icon; label: string; hint?: string; stack?: boolean; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.96 }}
      animate={on ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={{ duration: 0.3 }}
      className={`group relative flex min-h-16 cursor-pointer gap-3 rounded-2xl border px-4 py-3.5 text-left ${stack ? "flex-col items-start sm:flex-row sm:items-center" : "items-center"} transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon ${
        on ? "border-violet-400/60 bg-violet-500/20 text-white" : "border-line bg-panel-2/70 text-white/90 hover:border-violet-400/30 hover:bg-violet-500/10"
      }`}
    >
      {I && (
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${on ? "bg-violet-400/30 text-white" : "bg-white/5 text-violet-300 group-hover:text-white"}`}
        >
          <I className="size-5" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block font-semibold leading-tight">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-snug text-mute">{hint}</span>}
      </span>
      <AnimatePresence>
        {on && (
          <motion.span
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0 }}
            transition={{ type: "spring", bounce: 0.5, duration: 0.4 }}
            className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-deal text-ink"
          >
            <Check className="size-3.5" strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

function Pill({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-11 items-center rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 text-sm font-semibold text-white transition hover:bg-violet-500/20 focus-visible:outline-2 focus-visible:outline-neon"
    >
      {children}
    </button>
  );
}

/* ---------------- roleta ---------------- */

const SLOTS = 42;
const WIN = 35; // posição do sorteado na fita

/** Fita de capas que corre e freia no sorteado, como uma roleta de caixa. */
function Reel({ picks, winner, onDone }: { picks: Pick[]; winner: number; onDone: () => void }) {
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // a fita: os que mais combinam aparecem mais vezes, sem repetir vizinho
  const items = useMemo(() => {
    const top = picks.slice(0, 12);
    const bag = top.flatMap((p, i) => Array(Math.max(1, Math.round(p.match / 12) - (i > 5 ? 3 : 0))).fill(p) as Pick[]);
    const out: Pick[] = [];
    for (let i = 0; i < SLOTS; i++) {
      if (i === WIN) {
        out.push(picks[winner]);
        continue;
      }
      let p = bag[Math.floor(Math.random() * bag.length)];
      for (let t = 0; t < 6 && top.length > 1 && (p === out[i - 1] || (i === WIN - 1 && p === picks[winner])); t++)
        p = bag[Math.floor(Math.random() * bag.length)];
      out.push(p);
    }
    return out;
  }, [picks, winner]);

  useGSAP(
    () => {
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const el = track.current!;
      const first = el.children[0] as HTMLElement;
      const step = (el.children[1] as HTMLElement).offsetLeft - first.offsetLeft;
      const half = first.offsetWidth / 2;
      const mid = view.current!.clientWidth / 2;
      // para num ponto qualquer do card sorteado, para cada giro parecer diferente
      const end = -(first.offsetLeft + WIN * step + half - mid + gsap.utils.random(-half * 0.7, half * 0.7));
      let last = -1;
      const tl = gsap.timeline({ onComplete: () => done.current() });
      tl.fromTo(
        el,
        { x: 0 },
        {
          x: end,
          duration: still ? 0 : 5.4,
          ease: "power4.out",
          onUpdate: () => {
            const at = Math.floor((mid - Number(gsap.getProperty(el, "x")) - first.offsetLeft) / step);
            if (at === last) return;
            last = at;
            gsap.fromTo(
              marker.current,
              { scaleY: 1.25 },
              {
                scaleY: 1,
                duration: 0.18,
                ease: "power2.out",
                overwrite: true,
              },
            );
          },
        },
      );
      const cards = gsap.utils.toArray<HTMLElement>("[data-slot]", el);
      const win = cards[WIN];
      tl.to(
        cards.filter((c) => c !== win),
        { opacity: 0.25, duration: 0.4 },
        ">-0.1",
      )
        .to(win.firstElementChild, { scale: 1.08, duration: 0.6, ease: "back.out(3)" }, "<")
        .to(
          win.firstElementChild,
          {
            boxShadow: "0 0 0 3px #b8f536, 0 20px 60px -10px rgba(184,245,54,0.55)",
            duration: 0.4,
          },
          "<",
        )
        .to({}, { duration: still ? 0.4 : 1.1 });
    },
    { scope: view, dependencies: [items] },
  );

  return (
    <div ref={view} className="relative -mx-5 overflow-hidden py-6 sm:-mx-8 [mask-image:linear-gradient(to_right,transparent,#000_14%,#000_86%,transparent)]">
      <div ref={track} className="flex w-max gap-3 will-change-transform">
        {items.map((p, i) => (
          <div key={i} data-slot className="w-40 shrink-0 sm:w-48">
            <div className="relative overflow-hidden rounded-xl border border-white/10 bg-panel-2">
              <div className={`relative ${p.card.pc ? "aspect-[460/215]" : "aspect-video"}`}>
                {p.card.square && (
                  <Cover
                    src={p.card.image}
                    fallback={p.card.fallback}
                    alt=""
                    className="absolute inset-0 size-full scale-125 object-cover blur-xl brightness-50"
                  />
                )}
                <Cover
                  src={p.card.image}
                  fallback={p.card.fallback}
                  alt=""
                  className={`absolute inset-0 size-full ${p.card.square ? "object-contain" : "object-cover"}`}
                />
              </div>
              <p className="flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-white/90">
                <span className="truncate">{p.card.title}</span>
                <MetaTag card={p.card} variant="mini" className="ml-auto" />
              </p>
            </div>
          </div>
        ))}
      </div>
      <div
        ref={marker}
        aria-hidden
        className="pointer-events-none absolute inset-y-2 left-1/2 w-1 -translate-x-1/2 rounded-full bg-deal shadow-[0_0_18px_rgba(184,245,54,0.8)]"
      >
        <span className="absolute -top-1 left-1/2 -translate-x-1/2 border-x-[7px] border-t-[9px] border-x-transparent border-t-deal" />
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 border-x-[7px] border-b-[9px] border-x-transparent border-b-deal" />
      </div>
    </div>
  );
}

/** Enquanto as lojas respondem, a fita já corre com capas vazias. */
function ReelWaiting() {
  return (
    <div className="relative -mx-5 overflow-hidden py-6 sm:-mx-8 [mask-image:linear-gradient(to_right,transparent,#000_14%,#000_86%,transparent)]">
      <motion.div className="flex w-max gap-3" animate={{ x: [0, -612] }} transition={{ duration: 0.9, ease: "linear", repeat: Infinity }}>
        {Array.from({ length: 16 }).map((_, i) => (
          <div key={i} className="w-40 shrink-0 sm:w-48">
            <div className="skeleton aspect-video rounded-xl" />
          </div>
        ))}
      </motion.div>
      <div aria-hidden className="absolute inset-y-2 left-1/2 w-1 -translate-x-1/2 rounded-full bg-deal/60" />
    </div>
  );
}

/* ---------------- resultado ---------------- */

function Result({ pick, onOpen }: { pick: Pick; onOpen: (c: Card) => void }) {
  const { card, match, why } = pick;
  const scores = useScores(card);
  const metacritic = scores?.metacritic ?? pick.metacritic;
  const best = card.rows[0];
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const c = animate(0, match, {
      duration: 1.2,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => c.stop();
  }, [match]);
  const R = 34;
  const C = 2 * Math.PI * R;

  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] sm:items-center">
      <motion.button
        type="button"
        onClick={() => onOpen(card)}
        initial={{ opacity: 0, scale: 0.85, rotate: -2 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ type: "spring", bounce: 0.35, duration: 0.8 }}
        whileHover={{ y: -3 }}
        className="relative overflow-hidden rounded-2xl border border-deal/40 bg-panel-2 shadow-[0_30px_80px_-30px_rgba(184,245,54,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon"
        aria-label={`Ver preços de ${card.title}`}
      >
        <div className={`relative ${card.pc ? "aspect-[460/215]" : "aspect-video"}`}>
          {card.square && (
            <Cover src={card.image} fallback={card.fallback} alt="" className="absolute inset-0 size-full scale-125 object-cover blur-xl brightness-50" />
          )}
          <Cover src={card.image} fallback={card.fallback} alt="" className={`absolute inset-0 size-full ${card.square ? "object-contain" : "object-cover"}`} />
        </div>
        <span className="absolute left-3 top-3 rounded-lg bg-deal px-2 py-1 text-xs font-bold text-ink">-{best.savings}%</span>
        <MetaTag card={card} variant="cover" big className="absolute right-3 top-3" />
      </motion.button>

      <div>
        <div className="flex items-center gap-4">
          <div className="relative size-20 shrink-0">
            <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden>
              <circle cx="40" cy="40" r={R} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="7" />
              <motion.circle
                cx="40"
                cy="40"
                r={R}
                fill="none"
                stroke="#b8f536"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={C}
                initial={{ strokeDashoffset: C }}
                animate={{ strokeDashoffset: C * (1 - match / 100) }}
                transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
            <span className="absolute inset-0 grid place-items-center font-display text-xl font-bold tabular-nums text-white">{shown}%</span>
          </div>
          <div className="min-w-0">
            <p className="text-sm text-mute">Seu próximo jogo</p>
            <h2 className="font-display text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">{card.title}</h2>
          </div>
        </div>

        <ul className="mt-5 flex flex-wrap gap-2">
          {why.filter((w) => !metacritic || !w.endsWith("no Metacritic")).map((w, i) => (
            <motion.li
              key={w}
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                delay: 0.35 + i * 0.08,
                type: "spring",
                bounce: 0.4,
                duration: 0.5,
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/5 px-3 py-1.5 text-xs text-white/90"
            >
              <Check className="size-3.5 text-deal" strokeWidth={3} /> {w}
            </motion.li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
          <p className="flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-deal">{fmt(best.price)}</span>
            {best.normal > best.price && <span className="text-sm text-mute line-through">{fmt(best.normal)}</span>}
          </p>
          <span className="inline-flex items-center gap-1.5 text-sm text-mute">
            <StoreIcon src={best.store.icon} name={best.store.name} /> {best.store.name}
          </span>
        </div>
        {(metacritic || scores?.opencritic) && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.4 }}
            className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            {metacritic && <ScoreBadge m={metacritic} source="metacritic" />}
            {scores?.opencritic && <ScoreBadge m={scores.opencritic} source="opencritic" />}
          </motion.div>
        )}
        <button
          type="button"
          onClick={() => onOpen(card)}
          className="mt-5 inline-flex h-12 items-center rounded-xl bg-white px-6 text-sm font-semibold text-ink transition hover:-translate-y-0.5 hover:bg-violet-100 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon"
        >
          Ver preços nas lojas
        </button>
      </div>
    </div>
  );
}

/* ---------------- baiacu apresentador ---------------- */

const FACES: Mood[] = ["calmo", "uau", "bravo", "piscada", "susto", "risada"];

/** O baiacu desta aba: fala cada pergunta, reage às respostas, olha para o mouse e infla enquanto a roleta gira. */
function Host({ line, hop, puff, onPoke }: { line: Line; hop: number; puff: boolean; onPoke: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const turn = useRef<HTMLDivElement>(null); // olha para o lado do mouse
  const tilt = useRef<HTMLButtonElement>(null); // inclina e pula
  const body = useRef<HTMLDivElement>(null); // infla
  const pokes = useRef(0);
  const [face, setFace] = useState<Mood | null>(null);

  const { contextSafe } = useGSAP(
    () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.to("[data-float]", {
        y: -12,
        duration: 1.9,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
      });
      const rot = gsap.quickTo(tilt.current, "rotation", {
        duration: 0.7,
        ease: "power3",
      });
      const nudge = gsap.quickTo(tilt.current, "x", {
        duration: 0.9,
        ease: "power3",
      });
      let right = true;
      const onMove = (e: PointerEvent) => {
        const r = tilt.current!.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        // vira de frente para o mouse quando ele passa bem para o outro lado
        if (dx < -r.width * 0.7 && right) right = false;
        else if (dx > r.width * 0.2 && !right) right = true;
        gsap.to(turn.current, {
          scaleX: right ? 1 : -1,
          duration: 0.35,
          ease: "power2.inOut",
          overwrite: true,
        });
        rot(gsap.utils.clamp(-12, 12, dy / 22));
        nudge(gsap.utils.clamp(-10, 10, dx / 50));
      };
      addEventListener("pointermove", onMove, { passive: true });
      return () => removeEventListener("pointermove", onMove);
    },
    { scope: box },
  );

  const bubbles = contextSafe((n: number) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !box.current) return;
    const fish = body.current!.getBoundingClientRect();
    const origin = box.current.getBoundingClientRect();
    const facing = Number(gsap.getProperty(turn.current, "scaleX")) || 1;
    for (let i = 0; i < n; i++) {
      const b = document.createElement("span");
      const t = gsap.utils.random(7, 15);
      b.style.cssText = `position:absolute;left:0;top:0;width:${t}px;height:${t}px;border-radius:50%;border:2px solid #c4b5fd;background:rgb(196 181 253 / .18);pointer-events:none`;
      box.current.append(b);
      const x = fish.left - origin.left + fish.width * (facing > 0 ? 0.78 : 0.22);
      gsap.fromTo(
        b,
        {
          x: x - t / 2,
          y: fish.top - origin.top + fish.height * 0.45,
          opacity: 0.9,
          scale: 0.4,
        },
        {
          x: `+=${gsap.utils.random(-30, 30)}`,
          y: `-=${gsap.utils.random(70, 140)}`,
          opacity: 0,
          scale: 1.3,
          duration: gsap.utils.random(1.2, 2),
          delay: i * 0.12,
          ease: "sine.out",
          onComplete: () => b.remove(),
        },
      );
    }
  });

  const jump = contextSafe(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap
      .timeline()
      .to(tilt.current, {
        y: -22,
        duration: 0.22,
        ease: "power2.out",
        overwrite: "auto",
      })
      .to(tilt.current, { y: 0, duration: 0.6, ease: "bounce.out" });
  });

  useEffect(() => {
    if (!hop) return;
    jump();
    bubbles(3);
  }, [hop, jump, bubbles]);

  // inflado enquanto a roleta gira; ao parar, murcha com um balanço
  const inflate = contextSafe((on: boolean) => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.killTweensOf(body.current);
    if (on) {
      gsap.to(body.current, {
        scale: 1.28,
        duration: still ? 0 : 0.5,
        ease: "back.out(3)",
      });
      if (!still)
        gsap.to(body.current, {
          rotation: 4,
          duration: 0.12,
          yoyo: true,
          repeat: -1,
          ease: "sine.inOut",
          delay: 0.5,
        });
    } else {
      gsap.to(body.current, {
        scale: 1,
        rotation: 0,
        duration: still ? 0 : 1.1,
        ease: "elastic.out(1, 0.35)",
      });
      bubbles(8);
    }
  });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    inflate(puff);
  }, [puff, inflate]);

  const shown = face ?? line.mood;

  return (
    <div ref={box} className="relative flex items-center gap-4 lg:sticky lg:top-28 lg:flex-col-reverse lg:items-start lg:gap-2" aria-hidden>
      <div data-float className="w-28 shrink-0 sm:w-36 lg:w-64">
        <div ref={turn}>
          <button
            ref={tilt}
            type="button"
            tabIndex={-1}
            onClick={() => {
              const n = pokes.current++;
              setFace(FACES[(n + 1) % FACES.length]);
              setTimeout(() => setFace(null), 1400);
              onPoke(n);
              bubbles(5);
              // um apertão faz o baiacu inflar por um instante
              if (!puff && !matchMedia("(prefers-reduced-motion: reduce)").matches)
                gsap
                  .timeline()
                  .to(body.current, {
                    scale: 1.22,
                    duration: 0.18,
                    ease: "power2.out",
                  })
                  .to(body.current, {
                    scale: 1,
                    duration: 0.9,
                    ease: "elastic.out(1, 0.3)",
                  });
            }}
            className="block w-full cursor-pointer"
          >
            <div ref={body} className="relative aspect-[424/332] w-full">
              {FACES.map((m) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={m}
                  src={`/baiacu/${m}.webp`}
                  alt=""
                  className={`absolute inset-0 size-full object-contain transition-opacity duration-150 ${m === shown ? "opacity-100" : "opacity-0"}`}
                />
              ))}
            </div>
          </button>
        </div>
      </div>

      <div className="relative min-h-[3.25rem] flex-1 lg:min-h-[5.5rem] lg:w-full">
        <AnimatePresence mode="wait">
          <motion.p
            key={line.text}
            initial={{ opacity: 0, scale: 0.85, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -4 }}
            transition={{ type: "spring", bounce: 0.35, duration: 0.4 }}
            className="relative w-fit max-w-full origin-bottom-left rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-sm font-semibold leading-snug text-ink shadow-xl shadow-black/50 sm:text-base"
          >
            {line.text.split(" ").map((w, i) => (
              <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.04 * i }}>
                {w}{" "}
              </motion.span>
            ))}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
