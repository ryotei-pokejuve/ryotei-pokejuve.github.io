const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const key = "ryotei-navi-settings-v1";
const languageScript = readFileSync(resolve(__dirname, "../navi/js/languages.js"), "utf8");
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
  vm.runInContext(languageScript,context);
  if(main)vm.runInContext(storeScript,context);
  return {lang:window.RN_LANG, store:window.RN_STORE, saved:()=>JSON.parse(data)};
}

test("detects supported browser preferences with regional variants",()=>{
  for(const [preferences,expected] of [
    [["en-US"],"en"], [["ja-JP"],"ja"], [["fr-CA"],"fr"],
    [["ar-SA","fr-FR"],"fr"], [["ar-SA"],"ja"],
    [["zh-TW"],"zh-Hant"], [["zh-CN"],"zh-Hans"], [["zh-Hans-TW"],"zh-Hans"],
    [["es-MX"],"es-419"], [["es-ES"],"es"],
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
