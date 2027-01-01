(function(){
  "use strict";
  const t=window.RN_PAGE_TEXT;
  const ui=window.RN_LANG.text;
  const data = window.RYOTEI_DECK;
  const market = window.MARKET;
  const byId = id => document.getElementById(id);
  const storageKey = data.storageKey;
  const picker = byId("deck-picker");
  const libraryStatus = byId("library-status");
  const name = byId("deck-name");
  const list = byId("deck-list");
  const status = byId("deck-status");
  const limit = 20;
  const emptyDeck = (title = t("マイデッキ")) => ({title,cards:[]});
  const makeId = data.makeId;
  let library, activeId, deck, pendingDelete;
  let staged = null, fileSequence = 0, searchSequence = 0, query = "", offset = 0;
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
      image:market.sanitizeImageUrl(card.image_url) || "",
      // display only (not saved in the deck file): tells printings with the same name apart
      code:String(card.set_code || ""),rarity:String(card.rarity || "")};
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
    data.linkDeckTools(document,activeId);
    if(switched){
      const url = new URL(location.href);
      if(url.searchParams.has("deck")){
        url.searchParams.set("deck",activeId);
        history.replaceState(null,"",url);
      }
    }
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
    const meta = el("small",[card.set,[card.code,card.number].filter(Boolean).join(" "),card.rarity].filter(Boolean).join(" · "));
    const usageBadge = el("small","","deck-usage-badge");
    window.RYOTEI_DECK_USAGE.badge(usageBadge,card.name);
    info.append(title,meta,usageBadge);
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
      const japaneseQuery = window.RN_POKEMON_NAMES?.japaneseQuery(query) ?? query;
      const rows = await market.searchCardsV6({query:japaneseQuery,limit,offset});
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
    addDeck(current,"読み込んだデッキを一覧に追加しました。");
  });
  byId("cancel-import").addEventListener("click",clearImport);

  // official deck codes: the server reads the public pokemon-card.com deck page (browsers may not read it directly),
  // and the cards are matched to the Japanese catalog here
  const deckCodeEndpoint = ["8793","8795"].includes(location.port) ? "/api/deck-code"
    : "https://idnhamxtwxfcxflenxko.supabase.co/functions/v1/deck-tools";
  const officialLabel = /^(.+)\((\S+) (\S+)\)$/;

  function catalogIndex(db){
    if(db.deckCodeIndex) return db.deckCodeIndex;
    const norm = window.RN_DATA.normalize;
    const num = value => norm(String(value).split("/")[0]).replace(/^0+(?=\d)/,"");
    const byPrint = new Map(), bySetName = new Map(), byName = new Map();
    const add = (map,key,card) => { if(!map.has(key)) map.set(key,[]); map.get(key).push(card); };
    for(const card of db.cards){
      const name = norm(card.name), code = norm(card.set.code);
      add(byPrint,name + "|" + code + "|" + num(card.number),card);
      add(bySetName,name + "|" + code,card);
      add(byName,name,card);
    }
    return db.deckCodeIndex = {norm,num,byPrint,bySetName,byName};
  }

  function matchOfficial(index,row){
    const named = officialLabel.exec(row.label);
    if(named){
      const [,name,code,number] = named;
      const hits = index.byPrint.get(index.norm(name) + "|" + index.norm(code) + "|" + index.num(number)) || [];
      return hits.length === 1 ? {card:hits[0]} : null;
    }
    const hits = index.bySetName.get(index.norm(row.label) + "|" + index.norm(row.folder)) || [];
    if(hits.length === 1) return {card:hits[0]};
    // trainers and energy with the same name play the same: take the newest printing we have
    const same = index.byName.get(index.norm(row.label)) || [];
    if(!same.length) return null;
    // prefer printings whose image can go into the deck picture, then the newest
    const drawable = card => /^https:\/\/(images\.scrydex\.com|img\.cardcorpus\.com|assets\.tcgdex\.net)\//.test(card.image || "");
    const pool = same.some(drawable) ? same.filter(drawable) : same;
    const newest = pool.reduce((best,card) => (card.set.date || "") > (best.set.date || "") ? card : best);
    return {card:newest,guessed:true};
  }

  byId("deck-code-form").hidden = byId("deck-code-note").hidden = false;
  byId("deck-code-form").addEventListener("submit",async event => {
    event.preventDefault();
    const code = byId("deck-code").value.trim();
    const sequence = ++fileSequence;
    staged = null;
    byId("import-preview").hidden = true;
    if(!/^[0-9A-Za-z]{6}-[0-9A-Za-z]{6}-[0-9A-Za-z]{6}$/.test(code)){
      status.textContent = t("デッキコードは「xxxxxx-xxxxxx-xxxxxx」の形で入れてください。");
      return;
    }
    status.textContent = t("公式サイトのデッキを読み込み中…");
    try{
      const [response,db] = await Promise.all([
        fetch(deckCodeEndpoint + "?" + new URLSearchParams({code}),{cache:"no-store"}),
        window.RN_DATA.load(),
      ]);
      if(sequence !== fileSequence) return;
      if(response.status === 404 || response.status === 400) throw new Error(t("このコードのデッキが見つかりませんでした。"));
      if(response.status === 429) throw new Error(t("読み込みが混み合っています。少し待ってからもう一度お試しください。"));
      if(!response.ok) throw new Error(t("公式サイトのデッキを読み込めませんでした。"));
      const result = await response.json();
      const rows = Array.isArray(result.rows) ? result.rows.filter(row =>
        row && typeof row.label === "string" && Number.isInteger(row.count) && row.count > 0 && typeof row.folder === "string") : [];
      if(!rows.length) throw new Error(t("このコードのデッキが見つかりませんでした。"));
      const index = catalogIndex(db);
      const cards = new Map(), unresolved = [];
      let guessed = 0;
      for(const row of rows){
        const found = matchOfficial(index,row);
        if(!found){ unresolved.push(row); continue; }
        const card = found.card;
        if(found.guessed) guessed++;
        const entry = cards.get(card.id) || {id:card.id,name:card.name,set:card.set.name,number:card.number,image:card.image,count:0};
        entry.count += row.count;
        cards.set(card.id,entry);
      }
      if(!cards.size) throw new Error(t("図鑑のカードと結び付けられませんでした。"));
      staged = data.normalize({title:("デッキコード " + code).slice(0,80),cards:[...cards.values()]});
      const count = staged.cards.reduce((sum,row) => sum + row.count,0);
      const notes = [staged.title + " · " + count + ui("枚"," cards")];
      if(guessed) notes.push(ui("収録パックの指定がない" + guessed + "種類は、同じ名前の新しい版を選びました。",guessed + " card(s) without a set were matched to the newest printing."));
      if(unresolved.length) notes.push(ui("図鑑で見つからなかったカード：","Not found in the catalog: ") +
        unresolved.map(row => row.label + " ×" + row.count).join("、"));
      status.textContent = "";
      byId("import-info").textContent = notes.join(" / ");
      byId("import-preview").hidden = false;
    }catch(error){
      if(sequence !== fileSequence) return;
      clearImport();
      status.textContent = error.message || t("公式サイトのデッキを読み込めませんでした。");
    }
  });
  // ----- whole-library backup -----
  let stagedBackup = null, backupSequence = 0;
  const backupNameKey = "ryotei-deck-backup-name";
  // characters that file systems refuse become "_"; an empty name falls back to the default
  function backupFileName(name){
    const clean = String(name || "").replace(/[<>:"/\\|?*\x00-\x1f]/g,"_").replace(/^[\s.]+|[\s.]+$/g,"").slice(0,40);
    return clean || "ryotei-decks";
  }
  try{ byId("backup-name").value = localStorage.getItem(backupNameKey) || ""; }catch{}
  function clearBackup(){
    stagedBackup = null;
    byId("backup-preview").hidden = true;
    byId("backup-file").value = "";
  }
  function backupNameNote(){
    byId("backup-name-note").textContent = ui("保存されるファイル：","File: ") +
      backupFileName(byId("backup-name").value) + "_" + new Date().toISOString().slice(0,10) + ".json";
  }
  byId("backup-save").addEventListener("click",() => {
    clearBackup();
    byId("backup-name-box").hidden = false;
    backupNameNote();
    byId("backup-name").focus();
    byId("backup-name").select();
  });
  byId("backup-name").addEventListener("input",backupNameNote);
  byId("backup-name-cancel").addEventListener("click",() => {
    byId("backup-name-box").hidden = true;
    byId("backup-save").focus();
  });
  byId("backup-name-box").addEventListener("submit",event => {
    event.preventDefault();
    let backup;
    try{
      const saved = localStorage.getItem(storageKey);
      backup = data.makeBackup(saved !== null ? JSON.parse(saved) : library,localStorage);
    }catch{
      libraryStatus.textContent = t("バックアップを作れませんでした。");
      return;
    }
    const name = byId("backup-name").value.trim();
    const blob = new Blob([JSON.stringify(backup,null,1)],{type:"application/json"});
    const url = URL.createObjectURL(blob);
    const anchor = el("a");
    anchor.href = url;
    anchor.download = backupFileName(name) + "_" + backup.savedAt.slice(0,10) + ".json";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url),1000);
    try{ localStorage.setItem(backupNameKey,name); }catch{}
    byId("backup-name-box").hidden = true;
    libraryStatus.textContent = ui(backup.decks.length + "個のデッキを「" + anchor.download + "」に保存しました。",
      backup.decks.length + " deck(s) were saved to " + anchor.download + ".");
  });
  byId("backup-file").addEventListener("change",async event => {
    const sequence = ++backupSequence;
    const file = event.target.files[0];
    stagedBackup = null;
    byId("backup-preview").hidden = true;
    if(!file) return;
    try{
      if(file.size > 3000000) throw new Error(t("3MB以下のバックアップファイルを選んでください。"));
      const entries = data.readBackup(await file.text());
      if(sequence !== backupSequence) return;
      const saved = localStorage.getItem(storageKey);
      const current = data.normalizeLibrary(saved !== null ? JSON.parse(saved) : library);
      const fresh = entries.filter(entry => !current.decks.some(row => data.sameDeck(row.deck,entry.deck))).length;
      if(!fresh){
        clearBackup();
        libraryStatus.textContent = t("バックアップのデッキはすべて保存済みです。");
        return;
      }
      stagedBackup = entries;
      libraryStatus.textContent = "";
      byId("backup-info").textContent = ui(fresh + "個のデッキを追加します。" + (entries.length - fresh ? "（保存済みの" + (entries.length - fresh) + "個は飛ばします）" : "") + "今のデッキはそのまま残ります。",
        fresh + " deck(s) will be added." + (entries.length - fresh ? " (" + (entries.length - fresh) + " already saved will be skipped)" : "") + " Your current decks stay as they are.");
      byId("backup-preview").hidden = false;
    }catch(error){
      if(sequence !== backupSequence) return;
      clearBackup();
      libraryStatus.textContent = error.message || t("バックアップファイルを読めませんでした。");
    }
  });
  byId("backup-apply").addEventListener("click",async () => {
    const entries = stagedBackup;
    if(!entries) return;
    cancelDelete();
    clearBackup();
    let result = null;
    const ok = await updateLibrary(next => {
      result = data.restoreBackup(next,entries,localStorage,makeId);
      next.decks = result.library.decks;
      return result.library.activeId;
    },"");
    if(ok && result && libraryStatus.textContent === ""){
      libraryStatus.textContent = ui(result.added + "個のデッキを戻しました。" + (result.skipped ? "（保存済みの" + result.skipped + "個は飛ばしました）" : ""),
        result.added + " deck(s) restored." + (result.skipped ? " (" + result.skipped + " already saved were skipped)" : ""));
    }
  });
  byId("backup-cancel").addEventListener("click",clearBackup);

  let initial;
  try{
    initial = data.readBrowserLibrary(localStorage,makeId);
  }catch{
    libraryStatus.textContent = t("保存したデッキを開けませんでした。ブラウザの保存設定も確認してください。");
    initial ||= data.restoreLibrary(null,null,makeId);
  }
  const requested = new URLSearchParams(location.search).get("deck");
  openLibrary(initial,requested || initial.activeId);
  function openLegacyPractice(){
    if(location.hash !== "#practice-title") return false;
    location.replace(byId("deck-practice-link").href);
    return true;
  }
  if(openLegacyPractice()) return;
  window.addEventListener("hashchange",openLegacyPractice);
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
