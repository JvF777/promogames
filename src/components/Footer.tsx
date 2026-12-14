import { Logo } from "./Header";

export function Footer() {
  return (
    <footer className="halo relative z-10 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-12 text-[13px] text-mute sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Logo className="h-20" />
        <p className="max-w-xl sm:text-right">
          Todos os preços são em reais, sem conversão de dólar. Epic, EA, Nuuvem e outras lojas de PC, e gift cards da Nuuvem: dados do{" "}
          <a href="https://isthereanydeal.com" target="_blank" rel="noopener noreferrer" className="text-neon underline-offset-4 hover:underline">
            IsThereAnyDeal
          </a>
          . Confira o valor final na loja antes de comprar. Site independente, sem vínculo com as lojas.
        </p>
      </div>
    </footer>
  );
}
