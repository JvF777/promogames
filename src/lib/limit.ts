// Limite de pedidos por pessoa (só roda no servidor). Cada busca consulta várias lojas: sem limite, alguém
// pedindo sem parar faria as lojas bloquearem o site para todo mundo.
const hits = new Map<string, number[]>();

/** `null` se pode seguir; senão, a resposta de "espere um pouco". */
export function tooMany(request: Request, route: string, perMinute: number): Response | null {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
  const key = `${route}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= perMinute) return Response.json({ error: "Muitas buscas seguidas. Espere um minuto." }, { status: 429, headers: { "Retry-After": "60" } });
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > 60_000) hits.delete(k);
  return null;
}
