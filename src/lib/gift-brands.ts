export type GiftBrand = { id: string; label: string; match: RegExp; unit?: string; tint: string };

/** Marcas da guia de gift cards, na ordem em que aparecem. `tint` é a cor do cartão. */
export const GIFT_BRANDS: GiftBrand[] = [
  { id: "valorant", label: "Valorant", match: /valorant/i, tint: "#ff4655" },
  { id: "lol", label: "League of Legends", match: /league of legends/i, tint: "#c8a24a" },
  { id: "riot", label: "Riot Games", match: /riot gift card/i, tint: "#e5484d" },
  { id: "playstation", label: "PlayStation", match: /playstation store/i, tint: "#2f7bff" },
  { id: "xbox", label: "Xbox", match: /(gift card xbox|cart[aã]o presente xbox|xbox - cart[aã]o presente)/i, tint: "#2fae3c" },
  { id: "nintendo", label: "Nintendo eShop", match: /nintendo (eshop|- gift card)/i, tint: "#f0303f" },
  { id: "steam", label: "Steam", match: /steam (cart[aã]o|gift)|gift card steam/i, tint: "#4ea3d8" },
  { id: "roblox", label: "Roblox", match: /roblox/i, tint: "#b9bdc9" },
  { id: "fortnite", label: "Fortnite", match: /fortnite - cart/i, tint: "#9d4dff" },
  { id: "freefire", label: "Free Fire", match: /free fire/i, unit: "diamantes", tint: "#ff9d2e" },
  { id: "google", label: "Google Play", match: /google play/i, tint: "#35c88a" },
  { id: "appstore", label: "App Store", match: /app store gift/i, tint: "#2f9bff" },
  { id: "blizzard", label: "Blizzard", match: /saldo blizzard/i, tint: "#1fa2ff" },
  { id: "ea", label: "EA", match: /^ea - gift card/i, tint: "#ff5a4f" },
];

export const giftBrand = (id: string) => GIFT_BRANDS.find((b) => b.id === id);
