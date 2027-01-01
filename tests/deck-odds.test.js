"use strict";

const assert = require("node:assert/strict");
const {test} = require("node:test");
const {odds} = require("../navi/pages/deck-odds.js");

function closeTo(actual,expected){
  assert.ok(Math.abs(actual-expected) < 1e-12,`Expected ${actual} to be close to ${expected}`);
}

test("calculates opening hand, first draw and prize odds without replacement",() => {
  const hand = odds(60,4,7);
  closeTo(hand.hit,0.3994996257446656);
  closeTo(hand.miss,0.6005003742553344);
  closeTo(hand.anyPrize,0.3514595958042388);
  closeTo(hand.allPrized,0.0000307607124180996);
  closeTo(odds(60,4,8).hit,0.4448204087073323);
  closeTo(odds(60,1,7).allPrized,0.1);
});

test("handles boundary counts and rejects invalid calculator settings",() => {
  assert.deepEqual(odds(60,0,7),{hit:0,miss:1,anyPrize:0,allPrized:null});
  assert.deepEqual(odds(7,7,7),{hit:1,miss:0,anyPrize:1,allPrized:0});
  assert.equal(odds(60,1,60).hit,1);
  for(const input of [[6,1,1],[61,1,1],[7,8,1],[7,-1,1],[7,1,8],[7,1,0],[7,1.5,2],[7,NaN,1]]){
    assert.equal(odds(...input),null);
  }
});
