const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../overseas-search.js"), "utf8"), {window});
const {buildIndex, compactKey, rarityId, rarityLabel} = window.OVERSEAS_SEARCH;

const index = buildIndex({
  cards: [
    {name:"ピカチュウ", englishName:"Pikachu"},
    {name:"ボスの指令", englishName:"Boss's Orders"},
    {name:"メガリザードンXex", englishName:"Mega Charizard X ex"}
  ],
  species: [
    {names:{en:"Pikachu", ja:"ピカチュウ"}},
    {names:{en:"Mew", ja:"ミュウ"}},
    {names:{en:"Mr. Mime", ja:"バリヤード"}}
  ],
  sets: [
    {id:"japanese/the-glory-of-team-rocket", name:"ロケット団の栄光", code:"SV10"},
    {id:"japanese/hot-wind-arena", name:"熱風のアリーナ", code:"SV9a"}
  ],
  setLinks: {
    "english/destined-rivals": ["japanese/the-glory-of-team-rocket","japanese/hot-wind-arena"]
  }
});

test("matches Japanese, kana variants, and translated Pokémon names in an English-only print", () => {
  assert.equal(index.cardLabel({name:"Pikachu"}), "ピカチュウ");
  assert.equal(index.matchName("ぴかちゅう")({name:"Flying Pikachu VMAX"}), true);
  assert.equal(index.matchName("ぼすの指令")({name:"Boss’s Orders"}), true);
  assert.equal(index.matchName("メガリザードン Ｘｅｘ")({name:"Mega Charizard X ex"}), true);
  assert.equal(index.matchName("バリヤード")({name:"Mr. Mime ex"}), true);
  assert.equal(index.matchName("みゅう")({name:"Mew ex"}), true);
  assert.equal(index.matchName("みゅう")({name:"Mewtwo ex"}), false);
  assert.equal(index.matchName("ほすの指令")({name:"Boss's Orders"}), false);
  assert.equal(index.matchName("pikachu")({name:"Flying Pikachu VMAX"}), true);
});

test("matches all related source packs without dropping the English name", () => {
  const pack = index.packInfo({
    id:"english/destined-rivals", name:"Destined Rivals", code:"DRI", type:"expansion",
    era:{id:"english/scarlet-violet"}
  });
  for(const query of ["ロケット団の栄光","熱風のアリーナ","SV９a","Destined Rivals","拡張パック"]){
    assert.equal(pack.search.includes(compactKey(query)), true, query);
  }
  assert.match(pack.label, /ロケット団の栄光 \/ Destined Rivals/);
});

test("distinguishes English rarity IDs, Japanese labels and cards without a known rarity", () => {
  assert.equal(rarityId({rarity:"Illustration Rare"}),"Illustration Rare");
  assert.match(rarityLabel("Illustration Rare"),/AR/);
  assert.match(rarityLabel("Special Illustration Rare"),/SAR/);
  assert.equal(rarityId({rarity:null}),"unmarked");
  assert.equal(rarityId({}),"unknown");
});
