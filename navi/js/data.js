(function(root){
  "use strict";
  let loading = null;
  const DATA_VERSION = "20261215";  // bump when data/*.json is rebuilt
  const DATA_BASE = new URL("../data/", document.currentScript.src);
  const db = {series:[], sets:[], cards:[], byId:new Map()};

  const TYPE_JA = {Grass:"草",Fire:"炎",Water:"水",Lightning:"雷",Psychic:"超",Fighting:"闘",Darkness:"悪",
    Metal:"鋼",Dragon:"竜",Colorless:"無",Fairy:"妖"};
  const CATEGORY_JA = {Pokemon:"ポケモン","Pok\u00e9mon":"ポケモン",Trainer:"トレーナーズ",Energy:"エネルギー"};

  function normalize(text){
    return String(text || "").normalize("NFKC").toLowerCase()
      .replace(/[ぁ-ゖ]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60))
      .replace(/[\s・･]/g,"");
  }

  function numberValue(card){
    const match = /\d+/.exec(card.number);
    return match ? Number(match[0]) : Infinity;
  }

  function load(){
    if(loading) return loading;
    loading = Promise.all([
      fetch(new URL("sets.json?v=" + DATA_VERSION, DATA_BASE)).then(r => { if(!r.ok) throw new Error("sets"); return r.json(); }),
      fetch(new URL("cards.json?v=" + DATA_VERSION, DATA_BASE)).then(r => { if(!r.ok) throw new Error("cards"); return r.json(); }),
    ]).then(([setData,cardData]) => {
      db.series = setData.series;
      db.sets = setData.sets.map((set,index) => Object.assign({index},set));
      db.cards = cardData.cards.map((row,order) => {
        const [id,name,setIndex,number,rarity,prefix,rest,illustrator,hp,category,types] = row;
        const card = {id,name,set:db.sets[setIndex],number,rarity,illustrator,hp,order,
          image: prefix >= 0 ? cardData.prefixes[prefix] + rest : "",
          category: CATEGORY_JA[category] || "",
          types: types ? types.split("/").map(t => TYPE_JA[t] || t).join("・") : "",
          key: normalize(name)};
        db.byId.set(id,card);
        return card;
      });
      db.sets.forEach(set => { set.cards = []; });
      db.cards.forEach(card => card.set.cards.push(card));
      return db;
    }).catch(error => { loading = null; throw error; });
    return loading;
  }

  const sorters = {
    default: (a,b) => a.order - b.order,
    name_asc: (a,b) => a.key.localeCompare(b.key,"ja") || a.order - b.order,
    name_desc: (a,b) => b.key.localeCompare(a.key,"ja") || a.order - b.order,
    number_asc: (a,b) => numberValue(a) - numberValue(b) || a.order - b.order,
    number_desc: (a,b) => numberValue(b) - numberValue(a) || a.order - b.order,
    oldest: (a,b) => (a.set.date || "9999").localeCompare(b.set.date || "9999") || a.order - b.order,
    newest: (a,b) => (b.set.date || "0000").localeCompare(a.set.date || "0000") || a.order - b.order,
  };

  function search(query){
    const text = query.mode === "card" && root.RN_POKEMON_NAMES
      ? root.RN_POKEMON_NAMES.japaneseQuery(query.text) : query.text;
    const q = normalize(text);
    let list = db.cards;
    if(query.mode === "series" && query.series) list = list.filter(c => c.set.series === query.series);
    if(query.mode === "pack" && query.pack !== "") list = db.sets[Number(query.pack)]?.cards || [];
    if(query.mode === "illustrator" && q) list = list.filter(c => normalize(c.illustrator).includes(q));
    if(query.mode === "card" && q) list = list.filter(c => c.key.includes(q));
    if(query.mode === "card" && !q) list = [];
    if(query.rarity === "__NULL__") list = list.filter(c => !c.rarity);
    else if(query.rarity) list = list.filter(c => c.rarity === query.rarity);
    return list.slice().sort(sorters[query.sort] || sorters.default);
  }

  // Pockets use the lighter scrydex sizes; the detail view keeps the large one.
  function thumb(card, cssWidth){
    const url = card.image;
    const need = cssWidth * (window.devicePixelRatio || 1);
    if(card.thumbnail && need <= 240) return card.thumbnail;
    if(!/^https:\/\/images\.scrydex\.com\/.+\/(small|medium|large)$/.test(url)) return url;
    return url.replace(/(small|medium|large)$/, need <= 245 ? "small" : need <= 365 ? "medium" : "large");
  }

  function full(card){
    return /^https:\/\/images\.scrydex\.com\//.test(card.image) ? card.image.replace(/\/(small|medium)$/, "/large") : card.image;
  }

  function rarities(){
    const counts = new Map();
    db.cards.forEach(c => { if(c.rarity) counts.set(c.rarity,(counts.get(c.rarity) || 0) + 1); });
    return [...counts].sort((a,b) => b[1]-a[1]).map(([r]) => r);
  }

  function latestSet(){
    return db.sets.filter(s => s.date).sort((a,b) => b.date.localeCompare(a.date))[0] || db.sets[db.sets.length-1];
  }

  root.RN_DATA = {db,load,search,rarities,latestSet,normalize,thumb,full};
})(window);
