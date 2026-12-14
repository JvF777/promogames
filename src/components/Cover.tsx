"use client";
import { useState } from "react";
import { SiEa, SiUbisoft } from "react-icons/si";

type CoverProps = { src: string; fallback: string; alt: string; className?: string };

/** Capa do jogo: tenta a arte grande da Steam e cai para a miniatura da loja. */
export function Cover(props: CoverProps) {
  // a key recria a capa quando o jogo muda; sem ela, a janela reaberta mostrava a capa do jogo anterior
  return <CoverImage key={`${props.src}|${props.fallback}`} {...props} />;
}

function CoverImage({ src, fallback, alt, className = "" }: CoverProps) {
  const [url, setUrl] = useState(src || fallback);
  if (!url) return <div className={`skeleton ${className}`} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} loading="lazy" decoding="async" onError={() => setUrl(url !== fallback ? fallback : "")} className={className} />
  );
}

// o site dessas lojas não tem um ícone que apareça no fundo escuro
const LOGOS: Record<string, typeof SiEa> = { EA: SiEa, "Ubisoft Store": SiUbisoft };

export function StoreIcon({ src, name, size = 16 }: { src: string; name: string; size?: number }) {
  const Logo = LOGOS[name];
  if (Logo) return <Logo aria-hidden title={name} style={{ width: size, height: size }} className="shrink-0 text-white" />;
  if (!src)
    return (
      <span
        aria-hidden
        title={name}
        style={{ width: size, height: size, fontSize: size * 0.6 }}
        className="grid shrink-0 place-items-center rounded-[4px] bg-white/15 font-bold leading-none text-white"
      >
        {name[0]}
      </span>
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" title={name} width={size} height={size} className="shrink-0 rounded-[4px]" />;
}
