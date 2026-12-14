(function(){
  "use strict";
  const data = window.RYOTEI_DECK;
  const market = window.MARKET;
  const byId = id => document.getElementById(id);
  const storageKey = "ryotei-deck-v1";
  const name = byId("deck-name");
  const list = byId("deck-list");
  const status = byId("deck-status");
  const tableStatus = byId("table-status");
  const undo = byId("undo");
  const historyLimit = 100;
  const tableHistory = [];
  const buttons = [...document.querySelectorAll("[data-move]")];
  const zones = {hand:"手札", field:"場", discard:"トラッシュ", reserve:"サイド・取り置き", pile:"山札を見る"};
  const limit = 20;
  let deck = {title:"マイデッキ",cards:[]};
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

  const total = () => deck.cards.reduce((sum,row) => sum + row.count,0);

  function save(message){
    try{
      localStorage.setItem(storageKey, JSON.stringify(deck));
      if(message) status.textContent = message;
    }catch{
      status.textContent = "このブラウザへの保存に失敗しました。ファイルに保存してください。";
    }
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

  function change(card, step, retainFocus = false){
    if(step > 0 && total() + step > data.limit){
      status.textContent = "デッキは60枚までです。";
      return;
    }
    const index = deck.cards.findIndex(row => row.id === card.id);
    if(index === -1){
      if(step > 0) deck.cards.push({...card,count:step});
    }else{
      deck.cards[index].count += step;
      if(deck.cards[index].count <= 0) deck.cards.splice(index,1);
    }
    save(card.name + "の枚数を変更しました。");
    renderDeck(retainFocus ? card.id : null,step);
  }

  function renderDeck(focusId,step){
    const count = total();
    byId("deck-count").textContent = count + " / " + data.limit + "枚";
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
      note.textContent = "カード名を入れてください。";
      return;
    }
    note.textContent = "検索中…";
    try{
      const rows = await market.searchCardsV6({query,limit,offset});
      if(seq !== searchSequence) return;
      results.replaceChildren(...rows.map(row=>{
        const card = cardInfo(row);
        return cardRow(card,button("追加",() => {change(card,1);},card.name+"をデッキに追加"));
      }));
      const count = Number(rows[0]?.total_count || 0);
      note.textContent = count ? count + "件 · " + (offset+1) + "〜" + (offset+rows.length) + "件目" : "一致するカードがありません。";
      pager.hidden = count <= limit;
      byId("search-prev").disabled = offset <= 0;
      byId("search-next").disabled = offset + rows.length >= count;
    }catch{
      if(seq === searchSequence) note.textContent = "検索できませんでした。もう一度お試しください。";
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
    for(const [zone,label] of Object.entries(zones)){
      const rows = table[zone];
      byId(zone+"-title").textContent = label + "（" + rows.length + "枚）";
      byId("zone-"+zone).replaceChildren(...rows.map((card,index) => {
        const li = el("li");
        const action = button(card.name,() => {
          selection = {zone,index};
          tableStatus.textContent = card.name + "を選択中";
          paintTable();
          byId("zone-"+zone).children[index].firstElementChild.focus();
        },card.name + (zone === "pile" ? "　山札の上から" + (index+1) + "枚目" : ""));
        action.setAttribute("aria-pressed",String(selection?.zone === zone && selection.index === index));
        action.prepend(thumb(card));
        li.append(action);
        return li;
      }));
    }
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
    const previous = table && {table:data.copyTable(table), prizesDealt};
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
      prizesDealt = false;
    }, "初手を7枚引きました。");
    byId("table").hidden = false;
    byId("start").textContent = "初手からやり直す";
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

  name.addEventListener("input",() => {deck.title = name.value; save();});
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
      byId("import-info").textContent = (staged.title || "マイデッキ") + " · " + count + "枚";
      byId("import-preview").hidden = false;
    }catch(error){
      if(sequence !== fileSequence) return;
      clearImport();
      status.textContent = error.message || "デッキを読み込めませんでした。";
    }
  });
  byId("apply-import").addEventListener("click",() => {
    if(!staged) return;
    deck = staged;
    name.value = deck.title;
    clearImport();
    save("デッキを復元しました。");
    if(table) tableStatus.textContent = "読み込んだデッキで試すには初手からやり直してください。";
    renderDeck();
  });
  byId("cancel-import").addEventListener("click",clearImport);
  byId("start").addEventListener("click",start);
  undo.addEventListener("click",() => {
    const previous = tableHistory.pop();
    if(!previous) return;
    table = previous.table;
    prizesDealt = previous.prizesDealt;
    selection = null;
    tableStatus.textContent = "1手前に戻しました。";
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
    action.addEventListener("click",() => {
      if(!selection) return;
      const target = action.dataset.move;
      const card = table[selection.zone][selection.index];
      updateTable(() => data.move(table,selection.zone,selection.index,target), card.name + "を移動しました。");
    });
  }

  try{
    const saved = localStorage.getItem(storageKey);
    if(saved) deck = data.normalize(JSON.parse(saved));
  }catch{
    status.textContent = "前回のデッキを開けませんでした。";
  }
  name.value = deck.title;
  renderDeck();

  const url = new URL(location.href);
  const pending = url.searchParams.get("add");
  if(pending && data.idPattern.test(pending)){
    url.searchParams.delete("add");
    history.replaceState(null,"",url);
    Promise.resolve().then(() => market.getCard(pending)).then(row => {
      if(!row) throw new Error("Card not found");
      change({...cardInfo({...row,id:pending.toLowerCase()})},1);
    }).catch(() => {status.textContent = "カードを追加できませんでした。検索からもう一度お試しください。";});
  }
})();
