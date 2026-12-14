/** Normaliza nomes de jogos para comparar lojas diferentes ("ELDEN RING™" == "Elden Ring"). */
export function norm(s: string): string {
  return String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[™®©]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(standard edition|edicao padrao|edicao standard|pc)\s*$/, "")
    .trim();
}

export function words(q: string): string[] {
  return norm(q).split(" ").filter((w) => w.length >= 2);
}
