export const MOODS = ["calmo", "uau", "bravo", "piscada", "susto", "risada"] as const;
export type Mood = (typeof MOODS)[number];

/** Qualquer parte do site pode pedir uma reação do mascote. */
export const baiacu = (mood: Mood) => dispatchEvent(new CustomEvent<Mood>("baiacu", { detail: mood }));
