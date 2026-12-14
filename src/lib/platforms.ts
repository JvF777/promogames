export type Platform = "pc" | "playstation" | "xbox" | "switch" | "giftcards";
export type ConsolePlatform = Exclude<Platform, "pc" | "giftcards">;

type Info = { label: string; headline: string; stores: string; blurb: string; suggestions: string[]; searchUrl?: (q: string) => string; storeName?: string };

export const PLATFORM_IDS: Platform[] = ["pc", "playstation", "xbox", "switch", "giftcards"];
export const isPlatform = (v: unknown): v is Platform => PLATFORM_IDS.includes(v as Platform);

export const PLATFORMS: Record<Platform, Info> = {
  pc: {
    label: "PC",
    headline: "Ofertas de PC com preço em reais",
    stores: "Steam, Epic, EA, GOG, Nuuvem e mais 3 lojas",
    blurb: "Compare Steam, Epic, EA, GOG, Nuuvem e mais 3 lojas, com o preço em reais de cada uma.",
    suggestions: ["Elden Ring", "EA Sports FC", "Cyberpunk 2077", "Hollow Knight", "Red Dead Redemption 2", "Baldur's Gate 3"],
  },
  playstation: {
    label: "PlayStation",
    headline: "Ofertas de PlayStation com preço em reais",
    stores: "PlayStation Store Brasil",
    blurb: "Jogos de PS4 e PS5 com o preço em reais da PlayStation Store brasileira.",
    suggestions: ["Gran Turismo 7", "The Last of Us", "Elden Ring", "Call of Duty", "Dragon Ball"],
    storeName: "PlayStation Store",
    searchUrl: (q) => `https://store.playstation.com/pt-br/search/${encodeURIComponent(q)}`,
  },
  xbox: {
    label: "Xbox",
    headline: "Ofertas de Xbox com preço em reais",
    stores: "Microsoft Store + Nuuvem",
    blurb: "Jogos de Xbox One e Series X|S com o preço em reais da loja oficial e da Nuuvem.",
    suggestions: ["Elden Ring", "Forza Horizon", "Halo", "Assassin's Creed", "Minecraft"],
    storeName: "loja do Xbox",
    searchUrl: (q) => `https://www.xbox.com/pt-BR/search/results/games?q=${encodeURIComponent(q)}`,
  },
  switch: {
    label: "Nintendo Switch",
    headline: "Ofertas de Nintendo Switch com preço em reais",
    stores: "Nintendo eShop + Nuuvem",
    blurb: "Jogos de Switch e Switch 2 com o preço em reais da eShop brasileira e da Nuuvem.",
    suggestions: ["Zelda", "Mario Kart", "Pokémon", "Hollow Knight", "Kirby"],
    storeName: "Nintendo eShop",
    searchUrl: (q) => `https://www.nintendo.com/pt-br/search/?q=${encodeURIComponent(q)}`,
  },
  giftcards: {
    label: "Gift cards",
    headline: "Gift cards pelo menor preço",
    stores: "Hype Games, GCM Games e Nuuvem",
    blurb: "Valorant, League of Legends, PlayStation, Xbox, Nintendo e mais, para contas brasileiras.",
    suggestions: ["Valorant", "League of Legends", "PlayStation", "Xbox", "Roblox"],
  },
};
