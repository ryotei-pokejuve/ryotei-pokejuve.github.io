import { assertEquals } from "jsr:@std/assert@1";
import { createHandler, readDeckPage } from "./service.ts";

const PAGE = `
<input type="hidden" name="deck_pke" id="deck_pke" value="43235_4_1-41451_2_1" />
<input type="hidden" name="deck_gds" id="deck_gds" value="33119_2_1-bad_x_1" />
<input type="hidden" name="deck_ene" id="deck_ene" value="37472_10_1" />
<script>
PCGDECK.searchItemName[43235]='パオジアンex(SV2P 028/071)';
PCGDECK.searchItemCardPict[43235]='/assets/images/card_images/large/SV2P/043235_P_PAOJIANEX.jpg';
PCGDECK.searchItemName[41451]='オリジンパルキアVSTAR(S10P 023/067)';
PCGDECK.searchItemName[33119]='ネストボール';
PCGDECK.searchItemCardPict[33119]='/assets/images/card_images/large/SM1M/033119_T_NESUTOBORU.jpg';
PCGDECK.searchItemName[37472]='基本水エネルギー&amp;';
</script>`;

Deno.test("reads every listed card with its count and image folder", () => {
  assertEquals(readDeckPage(PAGE), [
    { label: "パオジアンex(SV2P 028/071)", count: 4, folder: "SV2P" },
    { label: "オリジンパルキアVSTAR(S10P 023/067)", count: 2, folder: "" },
    { label: "ネストボール", count: 2, folder: "SM1M" },
    { label: "基本水エネルギー&", count: 10, folder: "" },
  ]);
});

Deno.test("rejects bad codes without calling the official site", async () => {
  let calls = 0;
  const handler = createHandler(() => { calls++; return Promise.resolve(new Response(PAGE)); });
  const response = await handler(new Request("https://x/?code=../../etc"));
  assertEquals(response.status, 400);
  assertEquals(calls, 0);
});

Deno.test("answers the site origin only, and caches a deck", async () => {
  let calls = 0;
  const urls: string[] = [];
  const handler = createHandler((url) => { calls++; urls.push(String(url)); return Promise.resolve(new Response(PAGE)); });
  const ask = (origin: string) => handler(new Request("https://x/?code=848aGD-zdI5aX-xxccDY", { headers: { Origin: origin } }));
  const first = await ask("https://ryotei.blog");
  assertEquals(first.status, 200);
  assertEquals(first.headers.get("Access-Control-Allow-Origin"), "https://ryotei.blog");
  assertEquals((await first.json()).rows.length, 4);
  const other = await ask("https://evil.example");
  assertEquals(other.headers.get("Access-Control-Allow-Origin"), null);
  assertEquals(calls, 1);
  assertEquals(urls[0], "https://www.pokemon-card.com/deck/confirm.html/deckID/848aGD-zdI5aX-xxccDY/");
});

Deno.test("a page without cards is not found; upstream errors are 502", async () => {
  const empty = createHandler(() => Promise.resolve(new Response("<html></html>")));
  assertEquals((await empty(new Request("https://x/?code=aaaaaa-bbbbbb-cccccc"))).status, 404);
  const down = createHandler(() => Promise.resolve(new Response("", { status: 503 })));
  assertEquals((await down(new Request("https://x/?code=aaaaaa-bbbbbb-cccccc"))).status, 502);
});

Deno.test("throttles calls to the official site", async () => {
  let t = 0;
  const handler = createHandler(() => Promise.resolve(new Response(PAGE)), () => t);
  let last = 0;
  for (let i = 0; i < 31; i++) {
    const code = "aaaaaa-bbbbbb-" + String(i).padStart(6, "0");
    last = (await handler(new Request("https://x/?code=" + code))).status;
  }
  assertEquals(last, 429);
  t += 61_000;
  assertEquals((await handler(new Request("https://x/?code=zzzzzz-zzzzzz-zzzzzz"))).status, 200);
});
