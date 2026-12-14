import type { IconType } from "react-icons";
import { BsNintendoSwitch } from "react-icons/bs";
import { FaGem, FaGift, FaGooglePlay, FaPlaystation, FaSteam, FaXbox } from "react-icons/fa";
import { SiAppstore, SiBattledotnet, SiEa, SiFortnite, SiLeagueoflegends, SiRiotgames, SiRoblox, SiValorant } from "react-icons/si";
import { giftBrand } from "@/lib/gift-brands";

const ICONS: Record<string, IconType> = {
  valorant: SiValorant,
  lol: SiLeagueoflegends,
  playstation: FaPlaystation,
  xbox: FaXbox,
  nintendo: BsNintendoSwitch,
  steam: FaSteam,
  roblox: SiRoblox,
  fortnite: SiFortnite,
  freefire: FaGem,
  google: FaGooglePlay,
  riot: SiRiotgames,
  appstore: SiAppstore,
  blizzard: SiBattledotnet,
  ea: SiEa,
};

export function GiftIcon({ brand, className }: { brand: string; className?: string }) {
  const Icon = ICONS[brand] ?? FaGift;
  return <Icon className={className} aria-hidden />;
}

/** Desenho do cartão: marca, valor e a cor da marca sobre o preto do site. */
export function GiftArt({ gift, large }: { gift: { brand: string; amount: string }; large?: boolean }) {
  const b = giftBrand(gift.brand);
  const tint = b?.tint ?? "#a855f7";
  return (
    <div
      className={`relative flex size-full flex-col justify-between overflow-hidden ${large ? "p-7" : "p-4"}`}
      style={{ background: `radial-gradient(120% 140% at 100% 0%, ${tint}66, transparent 60%), linear-gradient(135deg, ${tint}26, #0d0b13 70%)` }}
    >
      <GiftIcon brand={gift.brand} className={`absolute -bottom-[12%] -right-[4%] opacity-15 ${large ? "size-56" : "size-32"}`} />
      <div className={`relative flex items-center gap-2 font-medium text-white ${large ? "text-base" : "text-[13px]"}`}>
        <GiftIcon brand={gift.brand} className={large ? "size-6" : "size-[18px]"} />
        {b?.label}
      </div>
      <div className={`relative font-display font-extrabold leading-none tracking-tight text-white ${large ? "text-5xl sm:text-6xl" : "text-3xl"}`}>{gift.amount}</div>
    </div>
  );
}
