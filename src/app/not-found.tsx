export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/baiacu/bravo.webp" alt="" className="mx-auto size-28" />
        <h1 className="mt-4 font-display text-3xl font-bold text-white">Página não encontrada.</h1>
        <p className="mt-2 text-mute">O endereço pode ter mudado. As promoções continuam na página inicial.</p>
        <a href="/" className="mt-6 inline-flex h-12 items-center rounded-xl bg-violet-600 px-6 font-semibold text-white transition hover:bg-violet-500">
          Ver promoções
        </a>
      </div>
    </main>
  );
}
