const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../navi/pages/buyback-data.js");
test("compares known buy prices by quantity and keeps zero separate from missing",()=>{
  const data=M.clean({stores:[{id:"custom-local",name:"Local"}],entries:[
    {id:"a",name:"Pikachu",quantity:2,prices:{rush:{value:100},hare:{value:0},"custom-local":{value:150}}},
    {id:"b",name:"Mew",quantity:3,prices:{rush:{value:200},hare:{value:""} }}
  ]});
  const result=M.summarize(data);
  assert.equal(result.count,5);
  assert.equal(result.best,900);
  assert.deepEqual(result.totals.map(t=>[t.value,t.covered]),[[800,5],[0,2],[0,0],[300,2]]);
  assert.match(M.csv(data),/Local 買取単価/);
});
test("matches names with card numbers and returns OCR candidates without auto-selection",()=>{
  const cards=[
    {name:"ピカチュウ",number:"173",set:{code:"SV2a"}},
    {name:"ピカチュウ",number:"025",set:{code:"SV2a"}},
    {name:"ミュウ",number:"173",set:{code:"S1"}}
  ];
  assert.deepEqual(M.search(cards,"ぴかちゅう","SV2a 173/165"),[cards[0]]);
  assert.equal(M.photoCandidates(cards,"ピカチュウ SV2a 173/165")[0],cards[0]);
});
test("pack search lists all cards in a selected set and combines other filters",()=>{
  const a={id:"sv2a",name:"ポケモンカード151",code:"SV2a"};
  const b={id:"s1",name:"ソード",code:"S1"};
  const cards=[{name:"ピカチュウ",number:"173",set:a},{name:"ミュウ",number:"151",set:a},{name:"ピカチュウ",number:"173",set:b}];
  assert.deepEqual(M.findSets([a,b],"151"),[a]);
  assert.deepEqual(M.findSets([a,b],"ｓｖ２ａ"),[a]);
  assert.deepEqual(M.search(cards,"","",["sv2a"]),cards.slice(0,2));
  assert.deepEqual(M.search(cards,"ピカチュウ","173",["sv2a"]),[cards[0]]);
  assert.deepEqual(M.search(cards,"","",[]),[]);
  assert.deepEqual(M.search(cards,"",""),[]);
});
test("preserves an existing custom Surugaya store and prices",()=>{
  const data=M.clean({stores:[{id:"custom-suruga",name:"駿河屋",url:"https://www.suruga-ya.jp/kaitori/"}],
    entries:[{id:"a",name:"Pikachu",quantity:1,prices:{"custom-suruga":{value:500}}}]});
  assert.equal(data.stores.filter(s=>s.name==="駿河屋").length,1);
  assert.equal(data.entries[0].prices["custom-suruga"].value,500);
});
