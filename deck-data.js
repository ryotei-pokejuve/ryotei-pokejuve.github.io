(function(root){
  "use strict";

  const limit = 60;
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

  root.RYOTEI_DECK = {idPattern,limit,normalize,normalizeLibrary,restoreLibrary,serialize,deserialize,shuffle,createTable,copyTable,move};
})(typeof window === "undefined" ? globalThis : window);
