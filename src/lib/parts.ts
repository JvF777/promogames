// Resposta em partes (só roda no servidor): uma linha de JSON a cada loja que responde.
// A última linha tem `done: true`; se nada deu certo, vem uma linha com `error`.
export type Emit<T> = (part: T & { done: boolean }) => void;

export function inParts<T>(run: (emit: Emit<T>) => Promise<void>): Response {
  const enc = new TextEncoder();
  let gone = false; // a pessoa fechou ou trocou de busca
  const body = new ReadableStream<Uint8Array>({
    async start(c) {
      const send = (x: unknown) => {
        if (!gone) c.enqueue(enc.encode(`${JSON.stringify(x)}\n`));
      };
      try {
        await run(send);
      } catch (e) {
        send({ error: (e as Error).message });
      }
      if (!gone) c.close();
    },
    cancel() {
      gone = true;
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
}
