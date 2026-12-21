/** Official shopping API adapters. No credentials or long-term product data are exposed. */
export const categories = {
  all: "",
  sleeves: "デッキシールド",
  cases: "デッキケース",
  mats: "プレイマット",
  binders: "カードファイル",
  storage: "ストレージボックス",
  counters: "ダメカン",
  other: "カード サプライ",
} as const;

export type Provider = "rakuten" | "yahoo";
type Category = keyof typeof categories;
type Config = (name: string) => string | undefined;
type Fetcher = typeof fetch;

const PAGE_SIZE = 12;
const CACHE_MS = 5 * 60_000;
const ORIGIN = "https://ryotei.blog";

export function providerReady(provider: Provider, env: Config): boolean {
  const names = provider === "rakuten"
    ? ["RAKUTEN_APP_ID", "RAKUTEN_ACCESS_KEY", "RAKUTEN_AFFILIATE_ID"]
    : ["YAHOO_CLIENT_ID"];
  return names.every((name) => Boolean(env(name)?.trim()));
}

type Merchant = Provider | "mercari" | "surugaya" | "amazon";
const merchantHosts: Record<Merchant, string[]> = {
  rakuten: ["afl.rakuten.co.jp"],
  yahoo: ["valuecommerce.com"],
  mercari: ["jp.mercari.com"],
  surugaya: ["suruga-ya.jp"],
  amazon: ["amazon.co.jp", "amzn.to", "amzn.asia"],
};

function categoryLinks(provider: Merchant, env: Config): Record<string, string> {
  const name = provider.toUpperCase() + "_CATEGORY_AFFILIATE_LINKS";
  const hosts = merchantHosts[provider];
  try {
    const raw = JSON.parse(env(name) || "{}");
    const result: Record<string, string> = {};
    for (const category of [...Object.keys(categories), "cards", "packs", "buyback", "home"]) {
      const link = validUrl(raw?.[category], hosts);
      if (link) result[category] = link;
    }
    return result;
  } catch {
    return {};
  }
}

function productLinks(provider: Provider, env: Config): Record<string, string> {
  const name = provider === "rakuten" ? "RAKUTEN_PRODUCT_AFFILIATE_LINKS" : "YAHOO_PRODUCT_AFFILIATE_LINKS";
  const hosts = provider === "rakuten" ? ["afl.rakuten.co.jp"] : ["valuecommerce.com"];
  try {
    const raw = JSON.parse(env(name) || "{}");
    const result: Record<string, string> = {};
    for (const [id, value] of Object.entries(raw)) {
      if (!/^\d{4}-\d{2}-\d{2}-\d+$/.test(id)) continue;
      const link = validUrl(value, hosts);
      if (link) result[id] = link;
    }
    return result;
  } catch {
    return {};
  }
}

function mercariCardLinks(env: Config): Record<string, string> {
  try {
    const raw = JSON.parse(env("MERCARI_CARD_AFFILIATE_LINKS") || "{}");
    const result: Record<string, string> = {};
    for (const [id, value] of Object.entries(raw)) {
      if (!/^[a-zA-Z0-9:_-]{1,160}$/.test(id)) continue;
      const href = validUrl(value, ["jp.mercari.com"]);
      if (!href) continue;
      const url = new URL(href);
      if (url.hostname !== "jp.mercari.com" || url.pathname !== "/search" ||
          !/^\d+$/.test(url.searchParams.get("afid") || "") || !url.searchParams.get("keyword")) continue;
      result[id] = href;
    }
    return result;
  } catch {
    return {};
  }
}

export function searchTerm(category: Category, query: string): string {
  return ["ポケモンカード", categories[category], query.normalize("NFKC").trim()].filter(Boolean).join(" ");
}

function validUrl(value: unknown, suffixes: string[]): string {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    if (url.username || url.password || !suffixes.some((host) => url.hostname === host || url.hostname.endsWith("." + host))) return "";
    // Merchant and affiliate links are served over HTTPS.
    url.protocol = "https:";
    return url.href;
  } catch {
    return "";
  }
}

function imageUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:" || url.username || url.password) return "";
    url.protocol = "https:";
    return url.href;
  } catch {
    return "";
  }
}

interface Offer {
  id: string;
  name: string;
  price: number | null;
  image: string;
  shop: string;
  url: string;
  affiliate: boolean;
}

function numberPrice(value: unknown): number | null {
  return value !== null && value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0
    ? Number(value) : null;
}

function normalizeRakuten(payload: Record<string, unknown>) {
  const raw = Array.isArray(payload.Items) ? payload.Items : [];
  const items: Offer[] = [];
  for (const record of raw) {
    const item = record?.Item || record;
    if (!item || typeof item.itemName !== "string") continue;
    const link = validUrl(item.affiliateUrl || item.itemUrl, ["afl.rakuten.co.jp"]);
    if (!link) continue;
    const image = item.mediumImageUrls?.[0];
    items.push({
      id: String(item.itemCode || link),
      name: item.itemName,
      price: numberPrice(item.itemPrice),
      image: imageUrl(typeof image === "string" ? image : image?.imageUrl),
      shop: String(item.shopName || ""),
      url: link,
      affiliate: true,
    });
  }
  return { items, total: Number(payload.count) || items.length, pageCount: Math.min(5, Number(payload.pageCount) || 1) };
}

function normalizeYahoo(payload: Record<string, unknown>) {
  const raw = Array.isArray(payload.hits) ? payload.hits : [];
  const items: Offer[] = [];
  for (const row of raw) {
    if (!row || typeof row.name !== "string") continue;
    const link = validUrl(row.url, ["valuecommerce.com", "shopping.yahoo.co.jp", "store.shopping.yahoo.co.jp"]);
    if (!link) continue;
    const affiliate = new URL(link).hostname.endsWith(".valuecommerce.com");
    items.push({
      id: String(row.code || link),
      name: row.name,
      price: numberPrice(row.price),
      image: imageUrl(row.image?.medium || row.image?.small),
      shop: String(row.seller?.name || ""),
      url: link,
      affiliate,
    });
  }
  const total = Number(payload.totalResultsAvailable) || items.length;
  return { items, total, pageCount: Math.min(5, Math.max(1, Math.ceil(total / PAGE_SIZE))) };
}

function vcId(value: string): string {
  // Copying the ValueCommerce identifier from their instructions may yield an encoded URL.
  try {
    return /^https?%3a/i.test(value) ? decodeURIComponent(value) : value;
  } catch {
    return value;
  }
}

class UpstreamError extends Error {
  constructor(readonly status: number) {
    super("upstream");
  }
}

async function requestOffers(provider: Provider, keyword: string, page: number, env: Config, fetcher: Fetcher) {
  let url: URL;
  const headers = new Headers({ "Accept": "application/json" });
  if (provider === "rakuten") {
    url = new URL("https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260701");
    url.search = new URLSearchParams({
      applicationId: env("RAKUTEN_APP_ID")!,
      affiliateId: env("RAKUTEN_AFFILIATE_ID")!,
      keyword, hits: String(PAGE_SIZE), page: String(page), format: "json", formatVersion: "2",
      availability: "1",
    }).toString();
    headers.set("accessKey", env("RAKUTEN_ACCESS_KEY")!);
  } else {
    url = new URL("https://shopping.yahooapis.jp/ShoppingWebService/V3/itemSearch");
    url.search = new URLSearchParams({
      appid: env("YAHOO_CLIENT_ID")!.trim(),
      query: keyword, results: String(PAGE_SIZE), start: String((page - 1) * PAGE_SIZE + 1), image_size: "300",
    }).toString();
    const affiliateId = env("YAHOO_VC_AFFILIATE_ID")?.trim();
    if (affiliateId) {
      url.searchParams.set("affiliate_type", "vc");
      url.searchParams.set("affiliate_id", vcId(affiliateId));
    }
  }
  const response = await fetcher(url, { headers, signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new UpstreamError(response.status);
  const body = await response.json();
  return provider === "rakuten" ? normalizeRakuten(body) : normalizeYahoo(body);
}

export function createHandler(env: Config, fetcher: Fetcher = fetch, now = Date.now) {
  // Short-lived, bounded cache and per-worker throttling reduce calls to each API.
  // Product offers are never written to permanent storage.
  const cache = new Map<string, { expires: number; value: unknown }>();
  const pending = new Map<string, Promise<unknown>>();
  const lastCall = new Map<Provider, number>();
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get("origin");
    const headers = new Headers({
      "Access-Control-Allow-Origin": ORIGIN,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "content-type",
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    });
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });
    if (origin !== ORIGIN) return json({ error: "forbidden" }, 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "GET") return json({ error: "method" }, 405);
    const params = new URL(request.url).searchParams;
    if (params.get("status") === "1") {
      return json({ providers: { rakuten: providerReady("rakuten", env), yahoo: providerReady("yahoo", env) },
        affiliates: { rakuten: providerReady("rakuten", env), yahoo: providerReady("yahoo", env) && Boolean(env("YAHOO_VC_AFFILIATE_ID")?.trim()) },
        categoryLinks: { rakuten: categoryLinks("rakuten", env), yahoo: categoryLinks("yahoo", env), mercari: categoryLinks("mercari", env), surugaya: categoryLinks("surugaya", env), amazon: categoryLinks("amazon", env) },
        productLinks: { rakuten: productLinks("rakuten", env), yahoo: productLinks("yahoo", env) },
        cardLinks: { mercari: mercariCardLinks(env) } });
    }
    const provider = params.get("provider");
    const category = params.get("category");
    const query = (params.get("q") || "").trim();
    const page = Number(params.get("page") || "1");
    if ((provider !== "rakuten" && provider !== "yahoo") || !category ||
        !Object.hasOwn(categories, category) || query.length > 60 || !Number.isInteger(page) || page < 1 || page > 5) {
      return json({ error: "invalid" }, 400);
    }
    if (!providerReady(provider, env)) return json({ error: "not_configured" }, 503);
    const term = searchTerm(category as Category, query);
    const key = JSON.stringify([provider, term, page]);
    const cached = cache.get(key);
    if (cached && cached.expires > now()) return json(cached.value);
    const inflight = pending.get(key);
    try {
      if (inflight) return json(await inflight);
      if (lastCall.has(provider) && now() - lastCall.get(provider)! < 2100) return json({ error: "rate_limit" }, 429);
      lastCall.set(provider, now());
      const work = requestOffers(provider, term, page, env, fetcher)
        .then((result) => ({ ...result, fetchedAt: new Date(now()).toISOString() }));
      pending.set(key, work);
      const result = await work;
      if (cache.size >= 100) cache.delete(cache.keys().next().value!);
      cache.set(key, { value: result, expires: now() + CACHE_MS });
      return json(result);
    } catch (error) {
      if (error instanceof UpstreamError) return json({ error: "upstream", upstreamStatus: error.status }, 502);
      return json({ error: "upstream" }, 502);
    } finally {
      if (!inflight) pending.delete(key);
    }
  };
}
