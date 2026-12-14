import type { Store } from "./types";

export const NUUVEM: Store = { id: "nuuvem", name: "Nuuvem", icon: "https://www.nuuvem.com/favicon-48.png" };
export const MICROSOFT: Store = { id: "xbox", name: "Microsoft Store", icon: "https://www.xbox.com/favicon.ico" };
export const STEAM: Store = { id: "steam", name: "Steam", icon: "https://store.steampowered.com/favicon.ico" };
export const GOG: Store = { id: "gog", name: "GOG", icon: "https://www.gog.com/favicon.ico" };

/**
 * Lojas lidas pela API do IsThereAnyDeal (`shop` = número da loja lá). A API marca tudo como BRL, até quem
 * cobra em dólar (Humble, Fanatical, GamesPlanet...: sempre o preço americano vezes o câmbio). Aqui só entram
 * as que cobram em real. Green Man Gaming, GameBillet e Playsum ficaram de fora a pedido: cobram em dólar.
 */
export const ITAD_STORES: { shop: number; store: Store }[] = [
  { shop: 50, store: NUUVEM },
  { shop: 16, store: { id: "epic", name: "Epic Games", icon: "https://static-assets-prod.epicgames.com/epic-store/static/favicon.ico" } },
  { shop: 52, store: { id: "ea", name: "EA", icon: "" } },
  { shop: 62, store: { id: "ubisoft", name: "Ubisoft Store", icon: "" } },
  { shop: 4, store: { id: "battlenet", name: "Battle.net", icon: "https://shop.battle.net/favicon.ico" } },
];

/** Lojas de PC. Só entra loja com preço brasileiro de verdade, sem conversão. */
export const PC_STORES = [STEAM, GOG, MICROSOFT, ...ITAD_STORES.map((s) => s.store)];

/** Lojas da guia de gift cards (além da Nuuvem). */
export const HYPE: Store = { id: "hype", name: "Hype Games", icon: "https://hype.games/favicon.ico" };
export const GCM: Store = { id: "gcm", name: "GCM Games", icon: "https://cdn.awsli.com.br/2430/2430819/favicon/29ac4d5257.png" };
