const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function open(){
  const window = {};
  const document = {currentScript:{src:"https://ryotei.blog/navi/js/data.js"}};
  const context = vm.createContext({window,document,URL});
  for(const name of ["pokemon-name-data","pokemon-name-search","data"]){
    vm.runInContext(readFileSync(resolve(__dirname,"../navi/js",name+".js"),"utf8"),context);
  }
  return window;
}

test("maps known species names in multiple languages without changing other searches",() => {
  const {japaneseQuery} = open().RN_POKEMON_NAMES;
  for(const [query,expected] of [
    ["Pikachu","ピカチュウ"], ["ＰＩＫＡＣＨＵ","ピカチュウ"], ["Dracaufeu","リザードン"],
    ["Dracaufeu ex","リザードンex"], ["Glurak VMAX","リザードンVMAX"],
    ["皮卡丘","ピカチュウ"], ["피카츄","ピカチュウ"], ["พิคาชู","ピカチュウ"],
    ["Flabebe","フラベベ"], ["Mewtwo","ミュウツー"], ["ピカチュウ","ピカチュウ"],
    ["173/165","173/165"], ["Boss's Orders","Boss's Orders"], ["Pika","Pika"], ["",""]
  ]) assert.equal(japaneseQuery(query),expected,query);
});

test("the Japanese binder returns the Japanese prints and applies the rarity filter",() => {
  const {RN_DATA:data} = open();
  data.db.cards = [
    {id:"a",key:data.normalize("ピカチュウ"),rarity:"C",order:0},
    {id:"b",key:data.normalize("ピカチュウex"),rarity:"RR",order:1},
    {id:"c",key:data.normalize("リザードンex"),rarity:"RR",order:2}
  ];
  for(const [text,rarity,expected] of [["Pikachu","",["a","b"]],["Pikachu","RR",["b"]],["Dracaufeu ex","",["c"]]]){
    const rows = data.search({mode:"card",text,rarity});
    assert.deepEqual(Array.from(rows,card=>card.id),expected);
  }
});
