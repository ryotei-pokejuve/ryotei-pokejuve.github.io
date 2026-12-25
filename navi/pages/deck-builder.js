(function(){
  "use strict";
  const t=window.RN_PAGE_TEXT;
  const ui=window.RN_LANG.text;
  const data = window.RYOTEI_DECK;
  const market = window.MARKET;
  const byId = id => document.getElementById(id);
  const storageKey = "ryotei-deck-library-v2";
  const legacyKey = "ryotei-deck-v1";
  const picker = byId("deck-picker");
  const libraryStatus = byId("library-status");
  const name = byId("deck-name");
  const list = byId("deck-list");
  const status = byId("deck-status");
  const tableStatus = byId("table-status");
  const undo = byId("undo");
  const historyLimit = 100;
  const tableHistory = [];
  const buttons = [...document.querySelectorAll("[data-move]")];
  const zones = {hand:t("手札"), field:t("場"), discard:t("トラッシュ"), reserve:t("サイド・取り置き"), pile:t("山札を見る")};
  const limit = 20;
  const emptyDeck = (title = t("マイデッキ")) => ({title,cards:[]});
  const makeId = () => crypto.randomUUID();
  let library, activeId, deck, pendingDelete;
  let practiceDeckName = "";
  let staged = null, fileSequence = 0, searchSequence = 0, query = "", offset = 0;
  let table, selection, prizesDealt = false;

  function el(tag,text,className){
    const node = document.createElement(tag);
    if(text) node.textContent = text;
    if(className) node.className = className;
    return node;
  }

  function button(label, click, ariaLabel){
    const action = el("button",label);
    action.type = "button";
    if(ariaLabel) action.setAttribute("aria-label",ariaLabel);
    action.addEventListener("click",click);
    return action;
  }

  function cardInfo(card){
    return {id:card.id,name:String(card.name || ""),set:String(card.set_name || ""),number:String(card.card_number || ""),
      image:market.sanitizeImageUrl(card.image_url) || ""};
  }

  function thumb(row, className){
    const fallback = el("span","",className);
    if(!row.image) return fallback;
    const img = el("img","",className);
    img.alt = "";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => img.replaceWith(fallback), {once:true});
    img.src = row.image;
    return img;
  }

  const total = (current = deck) => current.cards.reduce((sum,row) => sum + row.count,0);
  const displayName = current => current.title.trim() || "名前なしのデッキ";
  const findEntry = (current,id) => current.decks.find(entry => entry.id === id);

  function openLibrary(next, nextId, focusId, step){
    const switched = activeId !== nextId;
    library = next;
    const entry = findEntry(next,nextId) || findEntry(next,next.activeId);
    activeId = entry.id;
    deck = entry.deck;
    if(switched || document.activeElement !== name) name.value = deck.title;
    picker.replaceChildren(...next.decks.map(item => new Option(
      displayName(item.deck) + " · " + total(item.deck) + "枚",item.id
    )));
    picker.value = activeId;
    renderDeck(focusId,step);
  }

  function requireEntry(current,id){
    const entry = findEntry(current,id);
    if(!entry) throw new Error("このデッキは別のタブで削除されました。");
    return entry;
  }

  function updateLibrary(change, message, output = libraryStatus, focusId, step){
    function commit(){
      let next = data.normalizeLibrary(library);
      let canSave = true;
      try{
        const saved = localStorage.getItem(storageKey);
        if(saved !== null) next = data.normalizeLibrary(JSON.parse(saved));
      }catch{
        canSave = false;
      }
      let nextId;
      try{
        nextId = change(next) || activeId;
      }catch(error){
        output.textContent = error.message;
        return false;
      }
      next.activeId = findEntry(next,nextId)?.id || next.decks[0].id;
      try{
        if(!canSave) throw new Error("Invalid local storage");
        localStorage.setItem(storageKey,JSON.stringify(next));
        output.textContent = message;
      }catch{
        output.textContent = t("このブラウザに保存できませんでした。必要なデッキをファイルに保存してください。");
      }
      openLibrary(next,next.activeId,focusId,step);
      return true;
    }
    return navigator.locks ? navigator.locks.request(storageKey,commit) : Promise.resolve().then(commit);
  }

  function addDeck(current, message){
    const id = makeId();
    return updateLibrary(next => {next.decks.push({id,deck:data.normalize(current)});return id;},message);
  }

  function cancelDelete(){
    pendingDelete = null;
    byId("delete-preview").hidden = true;
  }

  function cardRow(card, controls){
    const row = el("li","","card-row");
    const info = el("div");
    const title = el("a",card.name);
    title.href = "card.html?" + new URLSearchParams({id:card.id});
    const meta = el("small",[card.set,card.number].filter(Boolean).join(" · "));
    info.append(title,meta);
    row.append(thumb(card,"card-thumb"),info,controls);
    return row;
  }

  function change(card, step, retainFocus = false, targetId = activeId){
    return updateLibrary(next => {
      const current = requireEntry(next,targetId).deck;
      if(step > 0 && total(current) + step > data.limit) throw new Error("デッキは60枚までです。");
      const index = current.cards.findIndex(row => row.id === card.id);
      if(index === -1){
        if(step > 0) current.cards.push({...card,count:step});
      }else{
        current.cards[index].count += step;
        if(current.cards[index].count <= 0) current.cards.splice(index,1);
      }
    }, card.name + "の枚数を変更しました。",status,retainFocus ? card.id : null,step);
  }

  function renderDeck(focusId,step){
    const count = total();
    byId("deck-count").textContent = count + " / " + data.limit + ui("枚"," cards");
    byId("deck-empty").hidden = count > 0;
    byId("start").disabled = count < 7;
    byId("export-csv").disabled = count === 0;
    byId("export-txt").disabled = count === 0;
    let focus;
    list.replaceChildren(...deck.cards.map(card => {
      const controls = el("div","","quantity");
      const minus = button("−", () => change(card,-1,true),card.name+"を1枚減らす");
      const plus = button("＋", () => change(card,1,true),card.name+"を1枚増やす");
      plus.disabled = count >= data.limit;
      const quantity = el("input");
      quantity.type = "number";
      quantity.min = "0";
      quantity.max = String(card.count + data.limit - count);
      quantity.step = "1";
      quantity.value = String(card.count);
      quantity.setAttribute("aria-label",card.name + "の枚数");
      quantity.addEventListener("change",() => {
        const value = quantity.valueAsNumber;
        if(!Number.isInteger(value) || value < 0 || value > Number(quantity.max)){
          status.textContent = "0から" + quantity.max + "の間で枚数を入力してください。";
          quantity.value = String(card.count);
          return;
        }
        if(value !== card.count) change(card,value - card.count);
      });
      controls.append(minus,quantity,plus);
      if(card.id === focusId) focus = step > 0 && !plus.disabled ? plus : minus;
      return cardRow(card,controls);
    }));
    if(focusId && focus) focus.focus();
  }

  async function runSearch(){
    const seq = ++searchSequence;
    const note = byId("search-status");
    const results = byId("search-results");
    const pager = byId("search-pages");
    results.replaceChildren();
    pager.hidden = true;
    if(!query){
      note.textContent = t("カード名を入れてください。");
      return;
    }
    note.textContent = t("検索中…");
    try{
      const rows = await market.searchCardsV6({query,limit,offset});
      if(seq !== searchSequence) return;
      results.replaceChildren(...rows.map(row=>{
        const card = cardInfo(row);
        return cardRow(card,button(t("追加"),() => {change(card,1);},card.name+"をデッキに追加"));
      }));
      const count = Number(rows[0]?.total_count || 0);
      note.textContent = count ? count + "件 · " + (offset+1) + "〜" + (offset+rows.length) + "件目" : t("一致するカードがありません。");
      pager.hidden = count <= limit;
      byId("search-prev").disabled = offset <= 0;
      byId("search-next").disabled = offset + rows.length >= count;
    }catch{
      if(seq === searchSequence) note.textContent = t("検索できませんでした。もう一度お試しください。");
    }
  }

  function saveFile(format){
    const blob = new Blob([data.serialize(deck,format)], {type:format === "csv" ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const anchor = el("a");
    anchor.href = url;
    anchor.download = (deck.title.replace(/[<>:"/\\|?*\x00-\x1f]/g,"_").trim() || "マイデッキ") + "." + format;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }

  function clearImport(){
    staged = null;
    byId("import-preview").hidden = true;
    byId("deck-file").value = "";
  }

  function paintTable(){
    byId("practice-deck").textContent = ui("練習中のデッキ ","Practice deck: ") + practiceDeckName;
    byId("practice-deck").hidden = false;
    for(const [zone,label] of Object.entries(zones)){
      const rows = table[zone];
      byId(zone+"-title").textContent = label + ui("（" + rows.length + "枚）"," (" + rows.length + ")");
      const zoneList = byId("zone-"+zone);
      const scrollLeft = zoneList.scrollLeft;
      const scrollTop = zoneList.scrollTop;
      zoneList.replaceChildren(...rows.map((card,index) => {
        const li = el("li");
        const action = button(card.name,event => {
          selection = {zone,index};
          tableStatus.textContent = card.name + "を選択中";
          paintTable();
          const target = event.detail === 0
            ? buttons.find(control => !control.disabled)
            : zoneList.children[index].firstElementChild;
          target?.focus({preventScroll:true});
        },card.name + (zone === "pile" ? "　山札の上から" + (index+1) + "枚目" : ""));
        action.setAttribute("aria-pressed",String(selection?.zone === zone && selection.index === index));
        action.prepend(thumb(card));
        li.append(action);
        return li;
      }));
      zoneList.scrollLeft = scrollLeft;
      zoneList.scrollTop = scrollTop;
    }
    byId("move-actions").hidden = !selection;
    buttons.forEach(action => {
      action.disabled = !selection || selection.zone === action.dataset.move;
    });
    byId("draw").disabled = !table.pile.length;
    byId("shuffle").disabled = table.pile.length < 2;
    byId("place-prizes").disabled = table.pile.length < 6 || prizesDealt || table.reserve.length > 0;
    byId("take-prize").disabled = !table.reserve.length;
    undo.disabled = tableHistory.length === 0;
  }

  function updateTable(change, message){
    const previous = table && {table:data.copyTable(table), prizesDealt, practiceDeckName};
    change();
    if(previous){
      tableHistory.push(previous);
      if(tableHistory.length > historyLimit) tableHistory.shift();
    }
    selection = null;
    tableStatus.textContent = message;
    paintTable();
  }

  function start(){
    updateTable(() => {
      table = data.createTable(deck);
      practiceDeckName = displayName(deck);
      prizesDealt = false;
    }, "初手を7枚引きました。");
    byId("table").hidden = false;
    byId("start").textContent = t("初手からやり直す");
  }

  byId("card-search").addEventListener("submit",event => {
    event.preventDefault();
    query = byId("query").value.trim();
    offset = 0;
    runSearch();
  });
  byId("card-search").hidden = false;
  byId("search-prev").addEventListener("click",() => {offset -= limit; runSearch();});
  byId("search-next").addEventListener("click",() => {offset += limit; runSearch();});

  name.addEventListener("input",() => {
    const id = activeId;
    const title = name.value;
    updateLibrary(next => {requireEntry(next,id).deck.title = title;},"");
  });
  picker.addEventListener("change",() => {
    const id = picker.value;
    cancelDelete();
    status.textContent = "";
    updateLibrary(next => requireEntry(next,id).id,"デッキを切り替えました。");
  });
  byId("new-deck").addEventListener("click",() => {
    cancelDelete();
    addDeck(emptyDeck("新しいデッキ"),"空のデッキを作成しました。").then(ok => {if(ok) name.focus();});
  });
  byId("copy-deck").addEventListener("click",() => {
    cancelDelete();
    const id = activeId;
    updateLibrary(next => {
      const original = requireEntry(next,id).deck;
      const copy = {id:makeId(),deck:data.normalize({...original,title:displayName(original).slice(0,70)+" のコピー"})};
      next.decks.push(copy);
      return copy.id;
    },"デッキを複製しました。");
  });
  byId("delete-deck").addEventListener("click",() => {
    pendingDelete = activeId;
    byId("delete-info").textContent = "「" + displayName(deck) + "」をこのブラウザから削除しますか？";
    byId("delete-preview").hidden = false;
    byId("cancel-delete").focus();
  });
  byId("cancel-delete").addEventListener("click",() => {
    cancelDelete();
    byId("delete-deck").focus();
  });
  byId("confirm-delete").addEventListener("click",() => {
    const id = pendingDelete;
    if(!id) return;
    cancelDelete();
    updateLibrary(next => {
      requireEntry(next,id);
      next.decks = next.decks.filter(entry => entry.id !== id);
      if(!next.decks.length) next.decks.push({id:makeId(),deck:emptyDeck()});
    },"デッキを削除しました。");
  });
  byId("export-csv").addEventListener("click",() => saveFile("csv"));
  byId("export-txt").addEventListener("click",() => saveFile("txt"));
  byId("deck-file").addEventListener("change",async event => {
    const sequence = ++fileSequence;
    const file = event.target.files[0];
    staged = null;
    byId("import-preview").hidden = true;
    if(!file) return;
    try{
      if(file.size > 300000) throw new Error("300KB以下のデッキファイルを選んでください。");
      const text = await file.text();
      if(sequence !== fileSequence) return;
      staged = data.deserialize(text);
      const count = staged.cards.reduce((sum,row) => sum + row.count,0);
      status.textContent = "";
      byId("import-info").textContent = (staged.title || t("マイデッキ")) + " · " + count + ui("枚"," cards");
      byId("import-preview").hidden = false;
    }catch(error){
      if(sequence !== fileSequence) return;
      clearImport();
      status.textContent = error.message || t("デッキを読み込めませんでした。");
    }
  });
  byId("apply-import").addEventListener("click",() => {
    if(!staged) return;
    const current = staged;
    cancelDelete();
    clearImport();
    addDeck(current,"ファイルのデッキを一覧に追加しました。");
  });
  byId("cancel-import").addEventListener("click",clearImport);
  function clearSelection(){
    if(!selection) return;
    const {zone,index} = selection;
    selection = null;
    tableStatus.textContent = t("カードの選択を解除しました。");
    paintTable();
    byId("zone-"+zone).children[index]?.firstElementChild.focus({preventScroll:true});
  }

  byId("clear-selection").addEventListener("click",clearSelection);
  byId("table").addEventListener("keydown", event => {
    if(event.key === "Escape" && selection){
      event.preventDefault();
      clearSelection();
    }
  });
  byId("start").addEventListener("click",start);
  undo.addEventListener("click",() => {
    const previous = tableHistory.pop();
    if(!previous) return;
    table = previous.table;
    prizesDealt = previous.prizesDealt;
    practiceDeckName = previous.practiceDeckName;
    selection = null;
    tableStatus.textContent = t("1手前に戻しました。");
    paintTable();
  });
  byId("draw").addEventListener("click",() => {
    updateTable(() => table.hand.push(table.pile.shift()), "山札から1枚引きました。");
  });
  byId("shuffle").addEventListener("click",() => {
    updateTable(() => data.shuffle(table.pile), "山札をシャッフルしました。");
  });
  byId("place-prizes").addEventListener("click",() => {
    updateTable(() => {
      table.reserve.push(...table.pile.splice(0,6));
      prizesDealt = true;
    }, "山札の上から6枚をサイドに置きました。");
  });
  byId("take-prize").addEventListener("click",() => {
    updateTable(() => table.hand.push(table.reserve.shift()), "サイドを1枚手札に加えました。");
  });
  for(const action of buttons){
    action.addEventListener("click",event => {
      if(!selection) return;
      const {zone,index} = selection;
      const target = action.dataset.move;
      const card = table[zone][index];
      updateTable(() => data.move(table,zone,index,target), card.name + "を移動しました。");
      if(event.detail === 0){
        const items = byId("zone-"+zone).children;
        const next = items[Math.min(index,items.length-1)]?.firstElementChild || undo;
        next.focus();
      }
    });
  }

  let initial;
  try{
    const saved = localStorage.getItem(storageKey);
    initial = data.restoreLibrary(saved, saved === null ? localStorage.getItem(legacyKey) : null, makeId);
    if(saved === null) localStorage.setItem(storageKey,JSON.stringify(initial));
  }catch{
    libraryStatus.textContent = t("保存したデッキを開けませんでした。ブラウザの保存設定も確認してください。");
    initial ||= data.restoreLibrary(null,null,makeId);
  }
  openLibrary(initial,initial.activeId);
  byId("deck-library").hidden = false;
  window.addEventListener("storage",event => {
    if(event.key !== storageKey || !event.newValue) return;
    try{
      openLibrary(data.normalizeLibrary(JSON.parse(event.newValue)),activeId);
    }catch{
      libraryStatus.textContent = t("別のタブで保存したデッキ一覧を開けませんでした。");
    }
  });

  const url = new URL(location.href);
  const pending = url.searchParams.get("add");
  if(pending && data.idPattern.test(pending)){
    url.searchParams.delete("add");
    history.replaceState(null,"",url);
    const targetId = activeId;
    Promise.resolve().then(() => market.getCard(pending)).then(row => {
      if(!row) throw new Error("Card not found");
      return change(cardInfo({...row,id:pending.toLowerCase()}),1,false,targetId);
    }).catch(() => {status.textContent = t("カードを追加できませんでした。検索からもう一度お試しください。");});
  }
})();
