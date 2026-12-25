(function(root){
  "use strict";
  const SETTINGS_KEY = "ryotei-navi-settings-v1";
  const COLLECTION_KEY = "ryotei-navi-collection-v1";
  const defaults = {language:"ja", theme:"digital", pockets:9, anim:true, sound:false, pad:"auto", spread:true, refill:"black", fileColor:"series"};

  function read(key){
    try{ return JSON.parse(localStorage.getItem(key) || "null"); }catch{ return null; }
  }
  function write(key,value){
    try{ localStorage.setItem(key,JSON.stringify(value)); return true; }catch{ return false; }
  }

  const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const settings = Object.assign({}, defaults, reduceMotion ? {anim:false} : {}, read(SETTINGS_KEY) || {});
  if(!(root.RN_LANG?.codes || ["ja","en"]).includes(settings.language)) settings.language = defaults.language;
  if(![4,9,12].includes(settings.pockets)) settings.pockets = 9;
  if(!["binder","gba","digital"].includes(settings.theme)) settings.theme = "digital";
  if(!["black","theme"].includes(settings.refill)) settings.refill = "black";
  if(!["series","black","red","navy","green","purple","brown","white"].includes(settings.fileColor)) settings.fileColor = "series";
  // pad: "auto" = shown with the GBA theme only (older saves used true/false)
  if(settings.pad === true) settings.pad = "on";
  if(!["auto","on","off"].includes(settings.pad)) settings.pad = "auto";

  const saved = read(COLLECTION_KEY) || {};
  const collection = {
    owned: saved.owned && typeof saved.owned === "object" ? saved.owned : {},
    fav: saved.fav && typeof saved.fav === "object" ? saved.fav : {},
  };

  root.RN_STORE = {
    settings,
    set(key,value){ settings[key] = value; write(SETTINGS_KEY,settings); },
    owned: id => Math.max(0, Number(collection.owned[id]) || 0),
    setOwned(id,count){
      const value = Math.max(0, Math.min(99, Math.floor(count)));
      if(value) collection.owned[id] = value; else delete collection.owned[id];
      write(COLLECTION_KEY,collection);
      return value;
    },
    isFav: id => Boolean(collection.fav[id]),
    toggleFav(id){
      if(collection.fav[id]) delete collection.fav[id]; else collection.fav[id] = 1;
      write(COLLECTION_KEY,collection);
      return Boolean(collection.fav[id]);
    },
    favIds: () => Object.keys(collection.fav),
    ownedIds: () => Object.keys(collection.owned),
    reset(){
      collection.owned = {};
      collection.fav = {};
      write(COLLECTION_KEY,collection);
    },
  };
})(window);
