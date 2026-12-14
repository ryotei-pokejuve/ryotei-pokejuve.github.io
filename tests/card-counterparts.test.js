const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const script = fs.readFileSync(path.join(__dirname, "../cardcorpus.js"), "utf8");
const japaneseSetId = "japanese/pokemon-card-151";
const englishSetId = "english/scarlet-violet-151";
const image = "cea8dc3d8acc2b14b1a6a86535b4fcc3";

function fixture({failFirstRequest = false} = {}){
  const card = {
    id: "173", name: "ピカチュウ",
    number: {short: "173", printed: "173/165"},
    painting: {id: "pikachu-8grf"},
    variants: [
      {id:"non-holo", name:"Standard", picture:{front:{image}}},
      {id:"poke-ball", name:"Poké Ball pattern", picture:{front:{image, of:"non-holo"}}}
    ]
  };
  const english = {name: "Pikachu", language: "en", number: card.number, picture: {front: {image}}};
  const englishDetail = {...english, id: "173", painting: card.painting};
  const data = {
    "sets/japanese": {sets: [{code: "SV2a", id: japaneseSetId}]},
    ["sets/" + japaneseSetId]: {id: japaneseSetId, language: "ja", code: "SV2a", name: "ポケモンカード151", cards: [card]},
    "sets/english": {sets: [{id: englishSetId, name: "Scarlet & Violet 151"}]},
    "cards/english": {cards: [englishDetail, {id: "1", language: "ja"}]},
    ["sets/" + englishSetId]: {id: englishSetId, cards: [englishDetail]},
    "paintings/pikachu-8grf": {
      prints: {
        [japaneseSetId]: {
          "173": {
            ...card, language: "ja",
            links: {
              counterparts: {english: {$kind: "card", set: englishSetId, id: "173"}},
              reprints: [{set: englishSetId, id: "025"}]
            }
          }
        },
        [englishSetId]: {
          "173": {...english, links: {counterparts: {japanese: {$kind: "card", set: japaneseSetId, id: "173"}}}},
          "025": {...english, number: {printed: "025/165"}}
        }
      }
    }
  };
  const calls = [];
  const window = {};
  vm.runInNewContext(script, {
    window, AbortSignal,
    fetch: async function(url){
      const request = new URL(url).pathname.slice("/v1/".length, -".json".length);
      calls.push(request);
      if(failFirstRequest && calls.length === 1) return {ok: false, status: 503};
      if(!data[request]) return {ok: false, status: 404};
      return {ok: true, json: async () => data[request]};
    }
  });
  return {api: window.CARD_CORPUS, calls};
}

test("uses only linked counterparts and keeps the localized name, set, number and image", async () => {
  const {api, calls} = fixture();
  const variants = await api.getCounterparts("ピカチュウ", "sv2a", "１７３／１６５");
  assert.equal(variants.length, 1);
  assert.equal(variants[0].name, "Pikachu");
  assert.equal(variants[0].number, "173/165");
  assert.equal(variants[0].setName, "Scarlet & Violet 151");
  assert.equal(variants[0].image, "https://img.cardcorpus.com/s1/240/" + image + ".avif");
  assert.equal(variants[0].url, "https://pennysleeve.app/sets/" + englishSetId + "/173");
  const match = await api.findJapanesePrint("ピカチュウ", "SV2a", "173");
  assert.equal(match.card.number.printed, "173/165");
  assert.equal(calls.filter(request => request === "sets/japanese").length, 1);
});

test("rejects another card name, set or printed denominator", async () => {
  const {api, calls} = fixture();
  for(const [name, set, number] of [
    ["ライチュウ", "SV2a", "173"], ["ピカチュウ", "SV1a", "173"],
    ["ピカチュウ", "SV2a", "173/190"]
  ]){
    assert.equal((await api.getCounterparts(name, set, number)).length, 0);
  }
  assert.equal(calls.includes("paintings/pikachu-8grf"), false);
});

test("retries transient provider errors", async () => {
  const {api} = fixture({failFirstRequest: true});
  await assert.rejects(api.getCounterparts("ピカチュウ", "SV2a", "173"), /503/);
  assert.equal((await api.getCounterparts("ピカチュウ", "SV2a", "173")).length, 1);
});

test("the English catalog and details only include English prints", async () => {
  const {api, calls} = fixture();
  const catalog = await api.getEnglishCatalog();
  assert.equal(catalog.cards.length, 1);
  assert.equal(catalog.cards[0].language, "en");
  assert.equal(catalog.sets[0].id, englishSetId);
  const detail = await api.getEnglishCard(englishSetId, "173");
  assert.equal(detail.card.name, "Pikachu");
  assert.equal(await api.getEnglishCard(englishSetId, "174"), null);
  assert.equal(await api.getEnglishCard(japaneseSetId, "173"), null);
  assert.equal(calls.includes("sets/" + japaneseSetId), false);
});

test("an English detail only links back to its explicit Japanese counterpart", async () => {
  const {api} = fixture();
  const {card} = await api.getEnglishCard(englishSetId, "173");
  const counterpart = await api.getJapaneseCounterpart(englishSetId, card);
  assert.equal(counterpart.name, "ピカチュウ");
  assert.equal(counterpart.number, "173/165");
  assert.equal(counterpart.setCode, "SV2a");
  assert.equal(await api.getJapaneseCounterpart(englishSetId, {...card, id: "025"}), null);
});

test("compares variants of the same Japanese number without mislabeling borrowed images", async () => {
  const {api} = fixture();
  const variants = await api.getJapaneseVariants("ピカチュウ", "SV2a", "173/165");
  assert.equal(variants.length, 2);
  assert.equal(variants[0].name, "通常版（ノンホロ）");
  assert.equal(variants[0].image, "https://img.cardcorpus.com/s1/480/" + image + ".avif");
  assert.equal(variants[1].name, "モンスターボール柄ミラー");
  assert.equal(variants[1].image, "");
  assert.equal((await api.getJapaneseVariants("ピカチュウ", "SV2a", "025/165")).length, 0);
});
