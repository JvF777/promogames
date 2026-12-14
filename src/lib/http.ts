const UA = "promogames/0.1";

async function get(url: string, init: RequestInit = {}): Promise<Response> {
  const r = await fetch(url, { ...init, headers: { "User-Agent": UA, ...(init.headers as Record<string, string>) }, signal: AbortSignal.timeout(25_000) });
  if (!r.ok) throw new Error(`${new URL(url).host} respondeu ${r.status}`);
  return r;
}

export const getJSON = async <T,>(url: string, init?: RequestInit): Promise<T> => (await get(url, init)).json() as Promise<T>;
export const fetchText = async (url: string): Promise<string> => (await get(url)).text();
