/**
 * Official deck code reader for ryotei.blog, read-only.
 * GET ?code=xxxxxx-xxxxxx-xxxxxx → {code, rows:[{label, count, folder}]} read from the public
 * pokemon-card.com deck page. The browser matches the rows to its own card catalog.
 * No credentials, no database. Results are cached briefly and upstream calls are throttled per worker.
 */

type Fetcher = typeof fetch;
export type DeckRow = { label: string; count: number; folder: string };

const USER_AGENT = "RyoteiNaviDeckCode/1.0";
const ORIGINS = ["https://ryotei.blog", "https://www.ryotei.blog"];
const CACHE_MS = 30 * 60_000;
const UPSTREAM_PER_MINUTE = 30;
const DECK_PAGE = "https://www.pokemon-card.com/deck/confirm.html/deckID/";
export const DECK_CODE = /^[0-9A-Za-z]{6}-[0-9A-Za-z]{6}-[0-9A-Za-z]{6}$/;
const DECK_FIELDS = ["deck_pke", "deck_gds", "deck_tool", "deck_tech", "deck_sup", "deck_sta", "deck_ene", "deck_ajs"];

function unescapeHtml(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (whole, code: string) => {
    const lower = code.toLowerCase();
    if (lower.startsWith("#x")) return String.fromCodePoint(parseInt(lower.slice(2), 16));
    if (lower.startsWith("#")) return String.fromCodePoint(parseInt(lower.slice(1), 10));
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[lower] ?? whole;
  });
}

export function readDeckPage(page: string): DeckRow[] {
  const fields = new Map<string, string>();
  for (const [, name, value] of page.matchAll(/name="(deck_[a-z]+)" id="deck_[a-z]+" value="([^"]*)"/g)) fields.set(name, value);
  const names = new Map<string, string>();
  for (const [, pid, label] of page.matchAll(/PCGDECK\.searchItemName\[(\d+)\]='([^']*)'/g)) names.set(pid, label);
  const picts = new Map<string, string>();
  for (const [, pid, path] of page.matchAll(/PCGDECK\.searchItemCardPict\[(\d+)\]='([^']*)'/g)) picts.set(pid, path);
  const rows: DeckRow[] = [];
  for (const field of DECK_FIELDS) {
    for (const part of (fields.get(field) ?? "").split("-").filter(Boolean)) {
      const [pid, count] = part.split("_");
      if (!/^\d+$/.test(pid ?? "") || !/^\d{1,2}$/.test(count ?? "") || count === "0") continue;
      const label = unescapeHtml(names.get(pid) ?? "").trim().slice(0, 120);
      if (!label) continue;
      const folder = /\/card_images\/large\/([0-9A-Za-z_-]{1,20})\//.exec(picts.get(pid) ?? "")?.[1] ?? "";
      rows.push({ label, count: Number(count), folder });
    }
  }
  return rows;
}

class UpstreamError extends Error {
  constructor(readonly status: number) { super("upstream " + status); }
}

export function createHandler(fetcher: Fetcher = fetch, now = Date.now) {
  const cache = new Map<string, { expires: number; value: unknown }>();
  const calls: number[] = [];

  async function get(url: string): Promise<string> {
    const t = now();
    while (calls.length && calls[0] < t - 60_000) calls.shift();
    if (calls.length >= UPSTREAM_PER_MINUTE) throw new UpstreamError(429);
    calls.push(t);
    const response = await fetcher(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "ja" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new UpstreamError(response.status);
    return (await response.text()).slice(0, 2_000_000);
  }

  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get("Origin") ?? "";
    const headers: Record<string, string> = {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "content-type",
      "Vary": "Origin",
    };
    if (ORIGINS.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "GET") return json({ error: "method" }, 405);

    const code = new URL(request.url).searchParams.get("code")?.trim() ?? "";
    if (!DECK_CODE.test(code)) return json({ error: "input" }, 400);
    const cached = cache.get(code);
    if (cached && cached.expires > now()) return cached.value ? json(cached.value) : json({ error: "not_found" }, 404);
    try {
      const rows = readDeckPage(await get(DECK_PAGE + code + "/"));
      const value = rows.length ? { code, rows } : null;
      if (cache.size >= 500) cache.delete(cache.keys().next().value!);
      cache.set(code, { value, expires: now() + CACHE_MS });
      return value ? json(value) : json({ error: "not_found" }, 404);
    } catch (error) {
      if (error instanceof UpstreamError && error.status === 429) return json({ error: "busy" }, 429);
      return json({ error: "upstream" }, 502);
    }
  };
}
