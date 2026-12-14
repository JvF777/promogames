"use client";
import { RotateCw } from "lucide-react";
import { useEffect } from "react";

// aparece no lugar da página se algo quebrar na tela, em vez de deixar tudo em branco
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/baiacu/susto.webp" alt="" className="mx-auto size-28" />
        <h1 className="mt-4 font-display text-3xl font-bold text-white">Algo deu errado aqui.</h1>
        <p className="mt-2 text-mute">Os preços não foram afetados. Tente carregar a página de novo.</p>
        <button onClick={retry} className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-violet-600 px-6 font-semibold text-white transition hover:bg-violet-500">
          <RotateCw className="size-4" /> Tentar de novo
        </button>
      </div>
    </main>
  );
}
