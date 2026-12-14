// Todos os preços do site são em reais, como a loja brasileira cobra. Nada é convertido de outra moeda.

export type Store = { id: string; name: string; icon: string };

export type PriceRow = {
  store: Store;
  price: number;
  normal: number;
  savings: number;
  link: string;
  note?: string | null;
  edition?: string; // quando o preço é de outra edição ou de um pacote com o jogo
};

/** Um card da grade: oferta da página inicial ou resultado de busca. */
export type GameCard = {
  key: string;
  title: string;
  image: string;
  fallback: string;
  square?: boolean; // capa quadrada (PlayStation)
  pc?: boolean; // jogo de PC: ao abrir, confere o preço em todas as lojas
  hero?: string; // arte grande para a vitrine
  gift?: { brand: string; amount: string }; // gift card: o cartão é desenhado, sem imagem
  released?: number; // data de lançamento (ms), só na seção de lançamentos
  rows: PriceRow[]; // preços já conhecidos, do menor para o maior (sempre tem ao menos um)
};

/** Nota da crítica e a página dela. */
export type Score = { score: number; url: string };
export type Scores = { metacritic?: Score; opencritic?: Score };

/** Comparação de um jogo de PC. `failed` = lojas que não responderam agora. */
export type Comparison = { rows: PriceRow[]; failed: string[] };
