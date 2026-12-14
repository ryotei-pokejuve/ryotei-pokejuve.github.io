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
    painting: {id: "pikachu-8grf"}
  };
  const english = {name: "Pikachu", language: "en", number: card.number, picture: {front: {image}}};
  const data = {
    "sets/japanese": {sets: [{code: "SV2a", id: japaneseSetId}]},
    ["sets/" + japaneseSetId]: {id: japaneseSetId, language: "ja", cards: [card]},
    "sets/english": {sets: [{id: englishSetId, name: "Scarlet & Violet 151"}]},
    "paintings/pikachu-8grf": {
      prints: {
        [japaneseSetId]: {
          "173": {
            links: {
              counterparts: {english: {$kind: "card", set: englishSetId, id: "173"}},
              reprints: [{set: englishSetId, id: "025"}]
            }
          }
        },
        [englishSetId]: {"173": english, "025": {...english, number: {printed: "025/165"}}}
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
