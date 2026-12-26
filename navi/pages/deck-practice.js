(function(){
  "use strict";

  const t = window.RN_PAGE_TEXT;
  const ui = window.RN_LANG.text;
  const data = window.RYOTEI_DECK;
  const byId = id => document.getElementById(id);
  const tableStatus = byId("table-status");
  const undo = byId("undo");
  const historyLimit = 100;
  const tableHistory = [];
  const buttons = [...document.querySelectorAll("[data-move]")];
  const zones = {hand:t("手札"),field:t("場"),discard:t("トラッシュ"),reserve:t("サイド・取り置き"),pile:t("山札を見る")};
  let deck, deckId, table, selection, prizesDealt = false, practiceDeckName = "";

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
      practiceDeckName = deck.title.trim() || t("マイデッキ");
      prizesDealt = false;
    }, "初手を7枚引きました。");
    byId("table").hidden = false;
    byId("start").textContent = t("初手からやり直す");
  }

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
  },{capture:true});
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

  function render(id,nextDeck){
    const changed = deckId !== id || JSON.stringify(deck?.cards) !== JSON.stringify(nextDeck.cards);
    deck = nextDeck;
    deckId = id;
    const canStart = deck.cards.reduce((sum,card) => sum + card.count,0) >= 7;
    byId("start").disabled = !canStart;
    byId("practice-ready").textContent = canStart ? "" : ui(
      "デッキを選ぶか、デッキ作成で7枚以上のカードを追加してください。",
      "Select a deck or add at least 7 cards in the deck builder."
    );
    if(changed){
      tableHistory.length = 0;
      table = selection = null;
      byId("table").hidden = true;
      byId("start").textContent = t("シャッフルして初手を引く");
    }
  }

  window.RYOTEI_DECK_PRACTICE = {render};
})();
