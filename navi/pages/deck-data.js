(function(root){
  "use strict";

  const limit = 60;
  const storageKey = "ryotei-deck-library-v2";
  const legacyKey = "ryotei-deck-v1";
  const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const columns = ["id","name","set","number","image","count"];
  const fileHeader = ["ryotei-deck","1"];
  const fail = message => { throw new Error(message); };

  function normalize(deck){
    if(!deck || typeof deck.title !== "string" || deck.title.length > 80 || !Array.isArray(deck.cards)){
      fail("デッキの形式を確認してください。");
    }
    let total = 0;
    const used = new Set();
    const cards = deck.cards.map(row => {
      if(!row || typeof row.id !== "string" || !idPattern.test(row.id) ||
        !Number.isInteger(row.count) || row.count < 1) fail("カードIDか枚数に誤りがあります。");
      const id = row.id.toLowerCase();
      if(used.has(id)) fail("同じカードIDが複数行にあります。");
      used.add(id);
      total += row.count;
      if(total > limit) fail("デッキは60枚まで保存できます。");
      for(const [key,max] of [["name",180],["set",250],["number",50],["image",2048]]){
        if(typeof row[key] !== "string" || row[key].length > max) fail("カード情報の形式を確認してください。");
      }
      if(!row.name.trim()) fail("カード名が空欄です。");
      let image = "";
      if(row.image){
        try{
          const url = new URL(row.image);
          if(url.protocol === "https:" && !url.username && !url.password) image = url.href;
        }catch{}
      }
      return {id,name:row.name,set:row.set,number:row.number,image,count:row.count};
    });
    return {title:deck.title,cards};
  }

  function normalizeLibrary(library){
    if(!library || !Array.isArray(library.decks) || !library.decks.length){
      fail("保存したデッキ一覧の形式を確認してください。");
    }
    const ids = new Set();
    const decks = library.decks.map(entry => {
      if(!entry || typeof entry.id !== "string" || !idPattern.test(entry.id) || ids.has(entry.id)){
        fail("保存したデッキIDに誤りがあります。");
      }
      ids.add(entry.id);
      return {id:entry.id, deck:normalize(entry.deck)};
    });
    return {activeId:ids.has(library.activeId) ? library.activeId : decks[0].id, decks};
  }

  function restoreLibrary(saved, legacy, makeId){
    if(saved !== null) return normalizeLibrary(JSON.parse(saved));
    const deck = legacy === null ? {title:"マイデッキ",cards:[]} : normalize(JSON.parse(legacy));
    const id = makeId();
    return normalizeLibrary({activeId:id,decks:[{id,deck}]});
  }

  function makeId(){
    if(root.crypto.randomUUID) return root.crypto.randomUUID();
    // randomUUID is unavailable on ordinary HTTP previews on a local network.
    const bytes = root.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes,value => value.toString(16).padStart(2,"0")).join("");
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
  }

  function readBrowserLibrary(storage,makeId){
    const saved = storage.getItem(storageKey);
    const library = restoreLibrary(saved,saved === null ? storage.getItem(legacyKey) : null,makeId);
    if(saved === null){
      try{storage.setItem(storageKey,JSON.stringify(library));}catch{}
    }
    return library;
  }

  function linkDeckTools(document,deckId){
    for(const link of document.querySelectorAll("[data-deck-link]")){
      link.href = link.getAttribute("href").split("?")[0] + "?" + new URLSearchParams({deck:deckId});
    }
  }

  function shield(value){
    return /^[\s]*[=+\-@']/.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value;
  }

  function unshield(value){
    return value.startsWith("'") && shield(value.slice(1)) === value ? value.slice(1) : value;
  }

  function serialize(deck, format){
    const delimiter = format === "csv" ? "," : "\t";
    const valid = normalize(deck);
    const rows = [[...fileHeader,valid.title], columns, ...valid.cards.map(row => columns.map(key => row[key]))];
    const body = rows.map(row => row.map(value => '"' + shield(String(value)).replaceAll('"','""') + '"').join(delimiter)).join("\r\n");
    return (format === "csv" ? "\uFEFF" : "") + body + "\r\n";
  }

  function parseTable(text, delimiter){
    const rows = [];
    let row = [], field = "", quoted = false, closed = false;
    function pushField(){
      row.push(field);
      field = "";
      closed = false;
    }
    function pushRow(){
      pushField();
      if(row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    }
    for(let i=0; i<text.length; i++){
      const char = text[i];
      if(quoted){
        if(char !== '"') field += char;
        else if(text[i+1] === '"'){field += '"'; i++;}
        else {quoted = false; closed = true;}
      }else if(char === delimiter) pushField();
      else if(char === "\n" || char === "\r"){
        if(char === "\r" && text[i+1] === "\n") i++;
        pushRow();
      }else if(closed) fail("引用符の後に不正な文字があります。");
      else if(char === '"' && !field) quoted = true;
      else if(char === '"') fail("ファイルの引用符が正しく閉じられていません。");
      else field += char;
    }
    if(quoted) fail("ファイルの引用符が正しく閉じられていません。");
    if(row.length || field || closed) pushRow();
    return rows;
  }

  function deserialize(file){
    const text = file.replace(/^\uFEFF/,"");
    const delimiter = /^"?ryotei-deck"?\t/.test(text) ? "\t" : ",";
    const [header,fields,...rows] = parseTable(text,delimiter);
    if(header?.length !== 3 || header[0] !== fileHeader[0] || header[1] !== fileHeader[1] ||
      fields?.length !== columns.length || columns.some((column,i) => column !== fields[i])){
      fail("このサイトから書き出したCSVかテキストを選んでください。");
    }
    const cards = rows.map(row => {
      if(row.length !== columns.length || !/^[1-9]\d*$/.test(row[5])) fail("カード行の列数か枚数に誤りがあります。");
      const [id,name,set,number,image,count] = row.map(unshield);
      return {id,name,set,number,image,count:Number(count)};
    });
    return normalize({title:unshield(header[2]),cards});
  }

  function shuffle(cards, random = Math.random){
    for(let i=cards.length-1; i>0; i--){
      const j = Math.floor(random() * (i+1));
      [cards[i],cards[j]] = [cards[j],cards[i]];
    }
  }

  function createTable(deck, random){
    const pile = normalize(deck).cards.flatMap(row => Array.from({length:row.count}, () => row));
    shuffle(pile,random);
    return {pile,hand:pile.splice(0,7),field:[],discard:[],reserve:[]};
  }

  function copyTable(table){
    return Object.fromEntries(Object.entries(table).map(([zone,cards]) => [zone,cards.slice()]));
  }

  function move(table, from, index, target){
    if(!Object.hasOwn(table,from) || !Number.isInteger(index) || index < 0 || index >= table[from].length){
      fail("移動するカードを選んでください。");
    }
    if(target !== "top" && target !== "bottom" && !Object.hasOwn(table,target)){
      fail("移動先を確認してください。");
    }
    const [card] = table[from].splice(index,1);
    if(target === "top") table.pile.unshift(card);
    else if(target === "bottom") table.pile.push(card);
    else table[target].push(card);
  }

  // ----- whole-library backup: every deck plus the unit prices typed on the cost page -----
  const backupFormat = "ryotei-deck-backup";
  const pricePrefix = "ryotei-deck-cost-v1:";
  const maxBackupDecks = 200;

  function deckPrices(storage,deckId){
    const prices = {};
    const prefix = pricePrefix + deckId + ":";
    for(let i = 0; i < storage.length; i++){
      const key = storage.key(i);
      if(!key || !key.startsWith(prefix)) continue;
      try{ prices[key.slice(prefix.length)] = JSON.parse(storage.getItem(key)); }catch{}
    }
    return prices;
  }

  function makeBackup(library,storage,now = new Date()){
    const valid = normalizeLibrary(library);
    return {format:backupFormat,version:1,savedAt:now.toISOString(),
      decks:valid.decks.map(entry => ({deck:entry.deck,prices:deckPrices(storage,entry.id)}))};
  }

  function validPriceKey(key){
    return key === "fallback" || idPattern.test(key);
  }

  function validPriceValue(value){
    if(Number.isSafeInteger(value)) return value >= 0 && value <= 1000000000;
    if(!value || typeof value !== "object" || Array.isArray(value)) return false;
    return JSON.stringify(value).length <= 2000 && Number.isSafeInteger(value.price) && value.price > 0 && value.price <= 1000000000;
  }

  function readBackup(text){
    let file;
    try{ file = JSON.parse(String(text).replace(/^\uFEFF/,"")); }
    catch{ fail("バックアップファイルを読めませんでした。"); }
    if(!file || file.format !== backupFormat) fail("りょていナビのバックアップファイルではありません。");
    if(file.version !== 1) fail("このバックアップファイルの版には対応していません。");
    if(!Array.isArray(file.decks) || !file.decks.length) fail("バックアップにデッキが入っていません。");
    if(file.decks.length > maxBackupDecks) fail("一度に戻せるデッキは" + maxBackupDecks + "個までです。");
    return file.decks.map(entry => {
      const deck = normalize(entry?.deck);
      const prices = {};
      const raw = entry?.prices && typeof entry.prices === "object" && !Array.isArray(entry.prices) ? entry.prices : {};
      for(const [key,value] of Object.entries(raw)){
        if(validPriceKey(key) && validPriceValue(value)) prices[key.toLowerCase()] = value;
      }
      return {deck,prices};
    });
  }

  function sameDeck(a,b){
    if(a.title !== b.title || a.cards.length !== b.cards.length) return false;
    const counts = new Map(a.cards.map(card => [card.id,card.count]));
    return b.cards.every(card => counts.get(card.id) === card.count);
  }

  // adds the backup's decks next to the saved ones (nothing is replaced); identical decks are skipped
  function restoreBackup(library,entries,storage,makeIdFn){
    const next = normalizeLibrary(library);
    let added = 0, skipped = 0, lastId = null;
    for(const entry of entries){
      if(next.decks.some(saved => sameDeck(saved.deck,entry.deck))){ skipped++; continue; }
      const id = makeIdFn();
      next.decks.push({id,deck:entry.deck});
      for(const [key,value] of Object.entries(entry.prices)){
        try{ storage.setItem(pricePrefix + id + ":" + key,JSON.stringify(value)); }catch{}
      }
      added++;
      lastId = id;
    }
    if(lastId) next.activeId = lastId;
    return {library:next,added,skipped};
  }

  root.RYOTEI_DECK = {makeBackup,readBackup,restoreBackup,sameDeck,idPattern,limit,storageKey,legacyKey,makeId,readBrowserLibrary,linkDeckTools,normalize,normalizeLibrary,restoreLibrary,serialize,deserialize,shuffle,createTable,copyTable,move};
})(typeof window === "undefined" ? globalThis : window);
