const assert = require("node:assert/strict");
const test = require("node:test");
require("../navi/pages/deck-data.js");

const deck = globalThis.RYOTEI_DECK;
const A = "da2737ba-541d-4c55-8618-2719c864a25a", B = "779b88be-151c-408b-a491-89a9ef3b3b38";
const D1 = "11111111-1111-4111-8111-111111111111", D2 = "22222222-2222-4222-8222-222222222222";
const card = (id,count) => ({id,name:"リオル",set:"テスト",number:"001/100",image:"",count});

function memory(entries = {}){
  const map = new Map(Object.entries(entries));
  return {get length(){ return map.size; }, key:i => [...map.keys()][i] ?? null,
    getItem:k => map.has(k) ? map.get(k) : null, setItem:(k,v) => map.set(k,String(v)), map};
}

const library = {activeId:D1,decks:[
  {id:D1,deck:{title:"ルカリオ",cards:[card(A,4)]}},
  {id:D2,deck:{title:"空",cards:[]}},
]};

test("a backup holds every deck and its typed prices, and reads back", () => {
  const storage = memory({["ryotei-deck-cost-v1:" + D1 + ":" + A]:"300", ["ryotei-deck-cost-v1:" + D1 + ":fallback"]:"50", other:"x"});
  const backup = deck.makeBackup(library,storage,new Date("2026-12-26T00:00:00Z"));
  assert.equal(backup.decks.length,2);
  assert.deepEqual(backup.decks[0].prices,{[A]:300,fallback:50});
  const entries = deck.readBackup(JSON.stringify(backup));
  assert.deepEqual(entries.map(e => e.deck.title),["ルカリオ","空"]);
});

test("restoring adds new decks with fresh ids, keeps current decks, and skips identical ones", () => {
  const backup = deck.makeBackup({activeId:D1,decks:[...library.decks,{id:"33333333-3333-4333-8333-333333333333",deck:{title:"新",cards:[card(B,2)]}}]},
    memory({["ryotei-deck-cost-v1:33333333-3333-4333-8333-333333333333:" + B]:"900"}));
  const storage = memory();
  let n = 0;
  const makeId = () => "44444444-4444-4444-8444-44444444444" + (n++);
  const result = deck.restoreBackup(library,deck.readBackup(JSON.stringify(backup)),storage,makeId);
  assert.equal(result.added,1);
  assert.equal(result.skipped,2);
  assert.deepEqual(result.library.decks.slice(0,2),library.decks);
  assert.equal(result.library.decks[2].deck.title,"新");
  assert.equal(result.library.activeId,"44444444-4444-4444-8444-444444444440");
  assert.equal(storage.getItem("ryotei-deck-cost-v1:44444444-4444-4444-8444-444444444440:" + B),"900");
});

test("bad backup files are refused and bad prices dropped", () => {
  assert.throws(() => deck.readBackup("not json"),/読めませんでした/);
  assert.throws(() => deck.readBackup(JSON.stringify({format:"other",version:1,decks:[]})),/バックアップファイルではありません/);
  assert.throws(() => deck.readBackup(JSON.stringify({format:"ryotei-deck-backup",version:2,decks:[{}]})),/版/);
  assert.throws(() => deck.readBackup(JSON.stringify({format:"ryotei-deck-backup",version:1,decks:[{deck:{title:"x",cards:[card(A,61)]}}]})),/60/);
  const entries = deck.readBackup(JSON.stringify({format:"ryotei-deck-backup",version:1,decks:[
    {deck:{title:"x",cards:[]},prices:{[A]:-5,"../evil":100,fallback:20,[B]:{price:300,url:"https://x"}}}]}));
  assert.deepEqual(entries[0].prices,{fallback:20,[B]:{price:300,url:"https://x"}});
});
