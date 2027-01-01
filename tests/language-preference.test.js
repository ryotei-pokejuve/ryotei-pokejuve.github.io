const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const key = "ryotei-navi-settings-v1";
const languageScript = readFileSync(resolve(__dirname, "../navi/js/languages.js"), "utf8");
const localeScript = readFileSync(resolve(__dirname, "../navi/js/locale-copy.js"), "utf8");
const storeScript = readFileSync(resolve(__dirname, "../navi/js/store.js"), "utf8");

function open(languages, saved = null, main = false){
  const window = {};
  let data = saved && JSON.stringify(saved);
  const context = vm.createContext({
    window,
    navigator: {languages, language: languages[0]},
    localStorage: {
      getItem: name => name === key ? data : null,
      setItem: (name,value) => { if(name === key)data=value; },
    },
  });
  vm.runInContext(localeScript,context);
  vm.runInContext(languageScript,context);
  if(main)vm.runInContext(storeScript,context);
  return {lang:window.RN_LANG, store:window.RN_STORE, saved:()=>JSON.parse(data)};
}

test("detects supported browser preferences with regional variants",()=>{
  for(const [preferences,expected] of [
    [["en-US"],"en"], [["ja-JP"],"ja"], [["fr-CA"],"fr"],
    [["ar-SA","fr-FR"],"fr"], [["ar-SA"],"ja"],
    [["zh-TW"],"zh-Hant"], [["zh-CN"],"zh-Hans"], [["zh-Hans-TW"],"zh-Hans"],
    [["es-MX"],"es-419"], [["es-ES"],"es"], [["pt-BR"],"pt"], [["pl-PL"],"pl"],
  ]){
    assert.equal(open(preferences).lang.current(),expected);
    assert.equal(open(preferences,null,true).store.settings.language,expected);
  }
});

test("manual language overrides detection across the home and standalone pages",()=>{
  const standalone=open(["en-US"],{theme:"binder"});
  assert.equal(standalone.lang.save("ja"),true);
  const home=open(["en-US"],standalone.saved(),true);
  assert.equal(home.lang.current(),"ja");
  assert.equal(home.store.settings.theme,"binder");
  home.store.set("language","fr");
  assert.equal(open(["en-US"],home.saved()).lang.current(),"fr");
});

test("saving theme alone does not pin the automatically detected language",()=>{
  const home=open(["en-US"],null,true);
  home.store.set("theme","binder");
  assert.deepEqual(Object.keys(home.saved()).includes("language"),false);
  assert.equal(open(["ja-JP"],home.saved(),true).lang.current(),"ja");
  home.store.set("language","en");
  home.store.set("theme","gba");
  assert.equal(open(["ja-JP"],home.saved(),true).lang.current(),"en");
});

test("uses the selected locale for the calculator and shared deck controls",()=>{
  const keys = ["初手確率","計算条件","採用枚数","表示されたリンクをコピーしてください。",
    "デッキは7〜60枚です。採用枚数と引く枚数はデッキ枚数以内で入力してください。",
    "シャッフルして初手を引く","デッキ費用見積もり"];
  const fallback = "English fallback";
  const supported = open(["en-US"]).lang.codes;
  for(const code of supported){
    const {lang} = open(["en-US"],{language:code});
    assert.equal(lang.current(),code);
    for(const key of keys){
      const result = lang.text(key,fallback);
      if(code === "ja") assert.equal(result,key);
      else if(code === "en") assert.equal(result,fallback);
      else {
        assert.notEqual(result,fallback,code + " " + key);
        assert.notEqual(result,key,code + " " + key);
      }
    }
  }
  assert.equal(open(["fr-CA"]).lang.text("初手確率",fallback),"Probabilités en main de départ");
  assert.equal(open(["zh-TW"]).lang.text("新規デッキ",fallback),"新增牌組");
  assert.equal(open(["es-MX"]).lang.text("1枚引く",fallback),"Tomar una carta");
});
