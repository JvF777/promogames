// Ao ligar o servidor, pede as listas a ele mesmo para a primeira pessoa já encontrar os preços guardados.
const LISTS = [
  "/api/deals?platform=pc",
  "/api/releases?platform=pc",
  "/api/deals?platform=xbox",
  "/api/releases?platform=xbox",
  "/api/deals?platform=switch",
  "/api/releases?platform=switch",
  "/api/deals?platform=playstation",
  "/api/deals?platform=giftcards",
  "/api/search?platform=switch&q=promogames", // não acha nada, mas guarda a lista de jogos que a busca da Nintendo usa
];

export function register() {
  const port = process.env.PORT;
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" || !port) return;
  const g = globalThis as { __warmed?: boolean };
  if (g.__warmed) return; // o dev chama de novo quando recarrega
  g.__warmed = true;
  // sem await: o servidor só começa a atender depois que esta função termina
  setTimeout(async () => {
    const start = Date.now();
    let ok = 0;
    for (const path of LISTS) {
      try {
        const r = await fetch(`http://localhost:${port}${path}`, { cache: "no-store", signal: AbortSignal.timeout(60_000) });
        await r.text();
        if (r.ok) ok++;
      } catch {
        // sem problema: essa lista carrega quando alguém abrir
      }
    }
    console.log(`Listas prontas: ${ok} de ${LISTS.length} em ${((Date.now() - start) / 1000).toFixed(1)} s`);
  }, 1000);
}
