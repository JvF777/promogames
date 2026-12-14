// Lê os jogos de uma página de catálogo da Nuuvem.
const DRM: Record<string, string> = {
  steam: "Steam", microsoft: "Xbox", nintendoeshop: "Nintendo", playstation: "PlayStation", epic: "Epic",
  gog: "GOG", ubisoft: "Ubisoft", ea: "EA app", rockstar: "Rockstar", battlenet: "Battle.net",
};

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const attr = (html: string, name: string) => {
  const m = html.match(new RegExp(`${name}="([^"]*)"`));
  return m ? decode(m[1]) : null;
};

export type RawNuuvem = { name: string; url: string; price: number; normal: number; drm: string | null; image: string | null };

export function parseNuuvem(html: string): RawNuuvem[] {
  const out: RawNuuvem[] = [];
  let i = 0;
  while ((i = html.indexOf('data-component="product-card"', i)) !== -1) {
    const artStart = html.lastIndexOf("<article", i);
    const anchor = html.slice(html.lastIndexOf("<a ", artStart), artStart);
    const end = html.indexOf("</article>", i);
    const card = html.slice(artStart, end);
    i = end;
    let info: { name?: string; url?: string; price?: number; image_url?: string } = {};
    try {
      info = JSON.parse(attr(anchor, "data-default-tracker-product-tracking-data-param") || "{}");
    } catch {}
    const prices = [...card.matchAll(/data-price="([^"]*)"/g)]
      .map((m) => {
        try {
          return JSON.parse(decode(m[1])).v / 100;
        } catch {
          return 0;
        }
      })
      .filter((v) => v > 0);
    const name = attr(anchor, "title") || info.name;
    const url = attr(anchor, "href") || info.url;
    if (!name || !url || !prices.length) continue; // sem preço = indisponível
    const price = Math.min(...prices);
    const drmKey = card.match(/drm-activation--([a-z0-9]+)/)?.[1];
    out.push({
      name,
      url,
      price,
      normal: Math.max(price, info.price || 0),
      drm: (drmKey && (DRM[drmKey] || drmKey)) || null,
      image: info.image_url || null,
    });
  }
  return out;
}
