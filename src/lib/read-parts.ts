/** Lê uma resposta em partes (ver parts.ts) e chama `onPart` a cada linha que chega. */
export async function readParts<T>(url: string, onPart: (part: T & { done: boolean }) => void, signal?: AbortSignal): Promise<void> {
  const r = await fetch(url, { signal });
  if (!r.ok || !r.body) {
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    throw new Error(r.status === 429 && j?.error ? j.error : "Erro");
  }
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  let done = false;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    text += chunk.value;
    const lines = text.split("\n");
    text = lines.pop()!;
    for (const line of lines) {
      const part = JSON.parse(line) as (T & { done: boolean }) | { error: string };
      if ("error" in part) throw new Error(part.error);
      done = part.done;
      onPart(part);
    }
  }
  if (!done) throw new Error("A resposta parou no meio");
}
