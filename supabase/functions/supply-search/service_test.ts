import { createHandler } from "./service.ts";

const ORIGIN = "https://ryotei.blog";
const request = (params: string, origin = ORIGIN) => new Request("https://example.invalid/supply-search?" + params, { headers: { origin } });
function assert(value: unknown, message = "assertion failed"): asserts value {
  if (!value) throw new Error(message);
}

Deno.test("unconfigured providers never contact upstream and reject other origins", async () => {
  let calls = 0;
  const handler = createHandler(() => undefined, (() => { calls++; throw new Error("unexpected"); }) as typeof fetch);
  const status = await handler(request("status=1"));
  assert((await status.json()).providers.rakuten === false);
  assert((await handler(request("status=1", "https://unrelated.test"))).status === 403);
  assert((await handler(request("provider=yahoo&category=sleeves"))).status === 503);
  assert((await handler(request("provider=yahoo&category=invalid"))).status === 400);
  assert(calls === 0);
});

Deno.test("Rakuten receives credentials only on server, returns affiliate offers and caches", async () => {
  const env = { RAKUTEN_APP_ID: "example-app", RAKUTEN_ACCESS_KEY: "server-secret", RAKUTEN_AFFILIATE_ID: "example-affiliate" };
  let calls = 0;
  const fake = (async (input, init) => {
    calls++;
    const url = new URL(String(input));
    assert(url.hostname === "openapi.rakuten.co.jp");
    assert(url.searchParams.get("keyword") === "ポケモンカード デッキシールド ピカチュウ");
    assert(url.searchParams.get("affiliateId") === "example-affiliate");
    assert(new Headers(init?.headers).get("accessKey") === "server-secret");
    assert(!url.href.includes("server-secret"));
    return Response.json({ count: 30, pageCount: 2, Items: [{ itemName: "ピカチュウ", itemCode: "shop:1", itemPrice: 800, affiliateUrl: "https://hb.afl.rakuten.co.jp/hgc/abc", mediumImageUrls: [{ imageUrl: "https://example.com/card.jpg" }], shopName: "Shop" }] });
  }) as typeof fetch;
  const handler = createHandler((name) => env[name as keyof typeof env], fake, () => 1000);
  const query = "provider=rakuten&category=sleeves&q=" + encodeURIComponent("ピカチュウ");
  const response = await handler(request(query));
  const result = await response.json();
  assert(response.status === 200 && result.items[0].affiliate === true && result.items[0].price === 800);
  assert(!JSON.stringify(result).includes("server-secret"));
  await handler(request(query));
  assert(calls === 1);
  assert((await handler(request("provider=rakuten&category=mats"))).status === 429);
});

Deno.test("Yahoo requests ValueCommerce affiliate links and normalizes listing data", async () => {
  const env = { YAHOO_CLIENT_ID: "example-client", YAHOO_VC_AFFILIATE_ID: encodeURIComponent("https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=1&pid=2&vc_url=") };
  const fake = (async (input) => {
    const url = new URL(String(input));
    assert(url.hostname === "shopping.yahooapis.jp");
    assert(url.searchParams.get("affiliate_type") === "vc");
    assert(url.searchParams.get("affiliate_id")?.startsWith("https://ck.jp.ap.valuecommerce.com/"));
    assert(url.searchParams.get("start") === "13");
    return Response.json({ totalResultsAvailable: 35, hits: [{ name: "デッキケース", code: "store:item", price: 500, seller: { name: "Store" }, image: { medium: "https://example.com/item.jpg" }, url: "https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=1&pid=2" }] });
  }) as typeof fetch;
  const handler = createHandler((name) => env[name as keyof typeof env], fake);
  const response = await handler(request("provider=yahoo&category=cases&page=2"));
  const data = await response.json();
  assert(response.status === 200 && data.items[0].affiliate === true && data.pageCount === 3);
});
Deno.test("product affiliate links work without API keys and reject unrelated domains", async () => {
  const id = "2026-12-11-1";
  const good = "https://hb.afl.rakuten.co.jp/example";
  const handler = createHandler((name) => name === "RAKUTEN_PRODUCT_AFFILIATE_LINKS"
    ? JSON.stringify({ [id]: good, "2026-12-11-2": "https://example.com", invalid: good })
    : undefined);
  const data = await (await handler(request("status=1"))).json();
  assert(data.providers.rakuten === false);
  assert(data.productLinks.rakuten[id] === good);
  assert(Object.keys(data.productLinks.rakuten).length === 1);
  assert((await handler(request("provider=rakuten&category=all&q=test"))).status === 503);
});
Deno.test("Yahoo product images are available before affiliate approval", async () => {
  const fake = (async (input) => {
    const url = new URL(String(input));
    assert(url.searchParams.get("appid") === "example-client");
    assert(!url.searchParams.has("affiliate_type") && !url.searchParams.has("affiliate_id"));
    return Response.json({totalResultsAvailable:1,hits:[{name:"商品",code:"store:item",price:800,
      image:{medium:"https://example.com/item.jpg"},url:"https://store.shopping.yahoo.co.jp/example/item.html"}]});
  }) as typeof fetch;
  const handler=createHandler(name=>name==="YAHOO_CLIENT_ID"?"example-client":undefined,fake);
  const status=await (await handler(request("status=1"))).json();
  assert(status.providers.yahoo===true);
  const result=await (await handler(request("provider=yahoo&category=sleeves"))).json();
  assert(result.items[0].image==="https://example.com/item.jpg"&&result.items[0].affiliate===false);
});
Deno.test("card and pack affiliate category links do not become supply search categories", async () => {
  const links = { all:"https://hb.afl.rakuten.co.jp/supplies", cards:"https://hb.afl.rakuten.co.jp/cards", packs:"https://hb.afl.rakuten.co.jp/packs", invalid:"https://hb.afl.rakuten.co.jp/no" };
  const handler = createHandler(name=>name==="RAKUTEN_CATEGORY_AFFILIATE_LINKS"?JSON.stringify(links):undefined);
  const data=await (await handler(request("status=1"))).json();
  assert(data.categoryLinks.rakuten.all===links.all&&data.categoryLinks.rakuten.cards===links.cards&&data.categoryLinks.rakuten.packs===links.packs);
  assert(!data.categoryLinks.rakuten.invalid);
  assert((await handler(request("provider=rakuten&category=cards"))).status===400);
});
Deno.test("Mercari and Surugaya links are only accepted on their own domains", async () => {
  const env: Record<string,string> = {
    MERCARI_CATEGORY_AFFILIATE_LINKS: JSON.stringify({cards:"https://jp.mercari.com/search?keyword=card&afid=123",packs:"https://example.com"}),
    SURUGAYA_CATEGORY_AFFILIATE_LINKS: JSON.stringify({buyback:"https://affiliate.suruga-ya.jp/example",all:"https://example.com"}),
  };
  const data=await (await createHandler(name=>env[name])(request("status=1"))).json();
  assert(data.categoryLinks.mercari.cards.includes("afid=123"));
  assert(!data.categoryLinks.mercari.packs);
  assert(data.categoryLinks.surugaya.buyback.includes("affiliate.suruga-ya.jp"));
  assert(!data.categoryLinks.surugaya.all);
});
Deno.test("the pending affiliate ID does not enable public affiliate links", async () => {
  const env: Record<string,string> = { YAHOO_CLIENT_ID:"example", YAHOO_VC_AFFILIATE_ID_PENDING:"https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=1&pid=2&vc_url=" };
  const handler=createHandler(name=>env[name],(async input=>{
    const url=new URL(String(input));
    assert(!url.searchParams.has("affiliate_id"));
    return Response.json({hits:[]});
  }) as typeof fetch);
  const status=await (await handler(request("status=1"))).json();
  assert(status.providers.yahoo===true&&status.affiliates.yahoo===false);
  assert((await handler(request("provider=yahoo&category=all&q=test"))).status===200);
});
Deno.test("card-specific Mercari ads accept only exact generated search links", async () => {
  const id="779b88be-151c-408b-a491-89a9ef3b3b38";
  const exact="https://jp.mercari.com/search?afid=123&keyword=Pikachu+AR";
  const handler=createHandler(name=>name==="MERCARI_CARD_AFFILIATE_LINKS"
    ? JSON.stringify({[id]:exact,invalid:"https://example.com/search?afid=123&keyword=test",untracked:"https://jp.mercari.com/search?keyword=test"}) : undefined);
  const data=await (await handler(request("status=1"))).json();
  assert(data.cardLinks.mercari[id]===exact);
  assert(Object.keys(data.cardLinks.mercari).length===1);
});
Deno.test("Amazon affiliate URLs only come from allowed Amazon hosts", async () => {
  const handler=createHandler(name=>name==="AMAZON_CATEGORY_AFFILIATE_LINKS"
    ?JSON.stringify({all:"https://www.amazon.co.jp/s?k=cards&tag=example-22",packs:"https://amzn.to/example",cards:"https://example.com"}) : undefined);
  const data=await (await handler(request("status=1"))).json();
  assert(data.categoryLinks.amazon.all.includes("tag=example-22"));
  assert(data.categoryLinks.amazon.packs==="https://amzn.to/example");
  assert(!data.categoryLinks.amazon.cards);
});
