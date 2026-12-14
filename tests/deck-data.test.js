const assert = require("node:assert/strict");
const test = require("node:test");
require("../deck-data.js");

const deck = globalThis.RYOTEI_DECK;
const example = {
  title: '=-テスト "デッキ",日本語',
  cards: [
    {id:"da2737ba-541d-4c55-8618-2719c864a25a",name:"ピカチュウ",set:'151, テスト "収録"',number:"025/165",image:"",count:4},
    {id:"779b88be-151c-408b-a491-89a9ef3b3b38",name:"ピカチュウ",set:"別の収録",number:"173/165",image:"https://img.example/card.png",count:12},
  ]
};

test("CSV and text save exact IDs, counts, order and multilingual text", () => {
  for(const format of ["csv","txt"]){
    const output = deck.serialize(example,format);
    assert.deepEqual(deck.deserialize(output),example);
    assert.match(output,/'=-テスト/);
  }
  assert.equal(deck.serialize(example,"csv").charCodeAt(0),0xfeff);
});

test("Invalid imports reject truncated rows, unsupported versions, duplicate IDs and oversized decks", () => {
  const file = deck.serialize(example,"csv");
  assert.throws(() => deck.deserialize(file.slice(0,-5)));
  assert.throws(() => deck.deserialize(file.replace('"1"','"2"')));
  assert.throws(() => deck.normalize({...example,cards:[example.cards[0],example.cards[0]]}),/複数行/);
  assert.throws(() => deck.normalize({...example,cards:[{...example.cards[0],count:61}]}),/60/);
});

test("Opening hands, movement and shuffle preserve the number of individual copies", () => {
  const table = deck.createTable(example,() => .3);
  assert.equal(table.hand.length,7);
  assert.equal(table.pile.length,9);
  const wanted = table.hand[0];
  deck.move(table,"hand",0,"field");
  deck.move(table,"field",0,"top");
  const count = Object.values(table).reduce((sum,zone) => sum+zone.length,0);
  assert.equal(count,16);
  assert.equal(table.pile[0],wanted);
  assert.throws(() => deck.move(table,"pile",0,"invalid"));
  assert.equal(table.pile[0],wanted);
  assert.deepEqual(example.cards.map(row=>row.count),[4,12]);
});

test("Table snapshots preserve zone membership and exact order across moves and shuffles", () => {
  const table = deck.createTable(example,() => .3);
  const original = JSON.stringify(table);
  const before = deck.copyTable(table);
  deck.move(table,"hand",0,"field");
  deck.move(table,"pile",0,"hand");
  deck.shuffle(table.pile,() => .71);
  assert.notEqual(JSON.stringify(table),original);
  assert.equal(JSON.stringify(before),original);
  assert.notEqual(before.hand,table.hand);
  assert.notEqual(before.pile,table.pile);
});

test("Migrates the existing browser deck into a collection without changing its cards", () => {
  const id = "c72c8cbc-0816-4b9b-a8ac-4dec0010abc1";
  const library = deck.restoreLibrary(null,JSON.stringify(example),() => id);
  assert.deepEqual(library,{activeId:id,decks:[{id,deck:example}]});
  assert.deepEqual(deck.restoreLibrary(JSON.stringify(library),'broken legacy',() => null),library);
});

test("Deck collection validation keeps independent copies and rejects duplicate deck IDs", () => {
  const id1 = "c72c8cbc-0816-4b9b-a8ac-4dec0010abc1";
  const id2 = "c72c8cbc-0816-4b9b-a8ac-4dec0010abc2";
  const collection = deck.normalizeLibrary({activeId:id2,decks:[{id:id1,deck:example},{id:id2,deck:example}]});
  collection.decks[1].deck.cards[0].count = 1;
  assert.equal(collection.decks[0].deck.cards[0].count,4);
  assert.throws(() => deck.normalizeLibrary({activeId:id1,decks:[{id:id1,deck:example},{id:id1,deck:example}]}),/デッキID/);
});
