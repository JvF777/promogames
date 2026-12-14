/**
 * Roda `fn` em paralelo com limite; itens que falham são descartados.
 * `onReady` recebe o começo da lista que já terminou, para mostrar aos poucos sem mudar a ordem.
 */
export async function pool<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>, onReady?: (ready: R[]) => void): Promise<{ ok: R[]; failed: number }> {
  const out: (R | undefined)[] = new Array(items.length);
  let next = 0;
  let failed = 0;
  let ready = 0;
  const settled = new Set<number>();
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        try {
          out[i] = await fn(items[i]);
        } catch {
          failed++;
        }
        settled.add(i);
        const before = ready;
        while (settled.has(ready)) ready++;
        if (onReady && ready > before) onReady(out.slice(0, ready).filter((x) => x !== undefined) as R[]);
      }
    }),
  );
  return { ok: out.filter((x) => x !== undefined) as R[], failed };
}
