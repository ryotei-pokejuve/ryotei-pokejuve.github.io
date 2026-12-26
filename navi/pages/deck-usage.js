(function(){
  "use strict";
  const ui = window.RN_LANG.text;
  const normalize = value => value.normalize("NFKC").trim().toLowerCase();
  const rankLabel = rank => ui(rank + "位","No. " + rank);
  const percent = new Intl.NumberFormat(document.documentElement.lang,{style:"percent",maximumFractionDigits:1});
  const decimal = new Intl.NumberFormat(document.documentElement.lang,{maximumFractionDigits:1});
  const rankTable = document.getElementById("deck-usage-ranking");
  const filter = document.getElementById("deck-usage-filter");
  const notice = document.getElementById("deck-usage-status");
  const empty = document.getElementById("deck-usage-empty");
  const dataUrl = "https://raw.githubusercontent.com/ryotei-pokejuve/ryotei-pokejuve.github.io/deck-usage-data/deck-usage.json";
  let ranked = [], byName = new Map(), deckCount = 0, deckTypes = [];

  function format(card){
    return percent.format(card.decks / deckCount);
  }

  function badge(node,name){
    node.dataset.usageName = normalize(name);
    const card = byName.get(node.dataset.usageName);
    node.hidden = !card;
    if(card) node.textContent = rankLabel(card.rank) + " · " + ui("採用率 " + format(card),format(card) + " usage");
  }

  function thumbnail(url){
    const image = document.createElement("img");
    image.className = "card-thumb";
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    if(/^https:\/\//i.test(url || "")) image.src = url;
    image.addEventListener("error",() => {image.hidden = true;},{once:true});
    return image;
  }

  async function showPrintings(panel,card){
    const catalogLink = document.createElement("a");
    catalogLink.href = "search.html?" + new URLSearchParams({q:card.name});
    catalogLink.textContent = ui("図鑑で同名カードを検索","Search for this name in the catalog");
    const list = document.createElement("ul");
    list.hidden = true;
    const message = document.createElement("p");
    message.className = "notice";
    message.setAttribute("role","status");
    list.className = "deck-printing-list";
    panel.append(message,list,catalogLink);
    message.textContent = ui("図鑑を読み込み中…","Loading the catalog…");
    try{
      const catalog = await window.RN_DATA.load();
      const name = normalize(card.name);
      const matches = catalog.cards.filter(printing => normalize(printing.name) === name);
      matches.sort((a,b) => Number(b.id === card.cardId) - Number(a.id === card.cardId)
        || (b.set?.date || "").localeCompare(a.set?.date || "") || a.order - b.order);
      list.replaceChildren(...matches.map(printing => {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = "card.html?" + new URLSearchParams({id:printing.id});
        const text = document.createElement("span");
        const set = document.createElement("strong");
        set.textContent = printing.set?.name || printing.name;
        const meta = document.createElement("small");
        meta.textContent = [printing.set?.code,printing.number,printing.rarity].filter(Boolean).join(" · ");
        text.append(set,meta);
        link.append(text);
        if(printing.image) link.append(thumbnail(window.RN_DATA.thumb(printing,90)));
        item.append(link);
        return item;
      }));
      list.hidden = !matches.length;
      message.textContent = matches.length ? "" : ui("収録違いが見つかりませんでした。","No printings found.");
    }catch{
      message.textContent = ui("収録一覧を読み込めませんでした。","Could not load printings.");
      return false;
    }
    return true;
  }

  function showDecks(panel,card){
    const label = document.createElement("label");
    label.className = "deck-type-search";
    label.textContent = ui("採用デッキをポケモン名で検索","Search deck types by Pokémon name");
    const input = document.createElement("input");
    input.type = "search";
    input.maxLength = 100;
    input.placeholder = ui("例：メタグロス メガルカリオ","e.g. Metagross Lucario");
    label.append(input);
    const results = document.createElement("p");
    results.className = "notice";
    results.setAttribute("role","status");
    const list = document.createElement("ul");
    list.className = "deck-type-list";
    const entries = [];
    for(const [typeIndex,count,recipeId] of card.usedBy){
      const type = deckTypes[typeIndex];
      if(!type || !/^\d+$/.test(recipeId)) continue;
      const item = document.createElement("li");
      const name = document.createElement("strong");
      name.textContent = ui(type.name || "その他",type.english || "Other");
      const info = document.createElement("small");
      info.textContent = ui(type.decks + "件中" + count + "件が採用",count + " of " + type.decks + " decks");
      const recipe = document.createElement("a");
      recipe.href = "https://limitlesstcg.com/decks/list/jp/" + recipeId + "?lang=jp";
      recipe.target = "_blank";
      recipe.rel = "noopener noreferrer";
      recipe.textContent = ui("レシピ例を見る","View example list");
      recipe.setAttribute("aria-label",name.textContent + " " + recipe.textContent);
      item.append(name,info,recipe);
      entries.push({item,text:window.RN_DATA.normalize((type.name || "その他") + " " + (type.english || "Other"))});
    }
    list.append(...entries.map(entry => entry.item));
    function filterDecks(){
      const keywords = input.value.normalize("NFKC").trim().split(/\s+/).map(window.RN_DATA.normalize).filter(Boolean);
      let shown = 0;
      for(const {item,text} of entries){
        item.hidden = !keywords.every(word => text.includes(word));
        if(!item.hidden) shown++;
      }
      results.textContent = shown
        ? ui(shown + "種類 / " + entries.length + "種類",shown + " of " + entries.length + " deck types")
        : ui("一致する採用デッキがありません。","No matching deck types.");
    }
    input.addEventListener("input",filterDecks);
    panel.append(label,results,list);
    filterDecks();
    return true;
  }

  function detailRow(heading,card,index){
    const row = document.createElement("tr");
    row.className = "deck-usage-detail";
    row.hidden = true;
    const cell = row.insertCell();
    cell.colSpan = 4;
    cell.id = "deck-usage-detail-" + index;
    const controls = document.createElement("div");
    controls.className = "deck-usage-controls";
    const buttons = [];
    let active;
    function add(label,render){
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-controls",cell.id);
      button.setAttribute("aria-expanded","false");
      const panel = document.createElement("div");
      let loaded = false, loading = false;
      button.addEventListener("click",async () => {
        const opening = active !== button;
        active = opening ? button : null;
        row.hidden = !opening;
        for(const control of buttons) control.setAttribute("aria-expanded",String(control === active));
        if(!opening) return;
        cell.replaceChildren(panel);
        if(loaded || loading) return;
        loading = true;
        panel.replaceChildren();
        loaded = await render(panel,card);
        loading = false;
      });
      buttons.push(button);
      controls.append(button);
    }
    if(card.usedBy?.length && deckTypes.length) add(
      ui("採用デッキを見る（" + card.decks + "件）","Decks using this card (" + card.decks + ")"),showDecks
    );
    if(card.printings === undefined || card.printings > 1){
      const count = card.printings;
      add(ui(count ? "収録違いを見る（" + count + "件）" : "収録違いを見る",
        count ? "View printings (" + count + ")" : "View printings"),showPrintings);
    }
    if(!buttons.length) return null;
    heading.append(controls);
    return row;
  }

  function showRanking(){
    const query = normalize(filter.value);
    const matches = ranked.filter(card => query ? normalize(card.name).includes(query) : card.rank <= 20);
    empty.hidden = !!matches.length;
    rankTable.hidden = !matches.length;
    rankTable.tBodies[0].replaceChildren(...matches.flatMap((card,index) => {
      const row = document.createElement("tr");
      row.insertCell().textContent = rankLabel(card.rank);
      const heading = document.createElement("th");
      heading.scope = "row";
      const name = document.createElement("a");
      name.className = "deck-usage-card";
      name.href = card.cardId ? "card.html?" + new URLSearchParams({id:card.cardId})
        : "search.html?" + new URLSearchParams({q:card.name});
      const label = document.createElement("span");
      label.textContent = card.name;
      if(card.image) name.append(thumbnail(card.image));
      name.append(label);
      heading.append(name);
      row.append(heading);
      row.insertCell().textContent = format(card);
      const average = decimal.format(card.copies / card.decks);
      row.insertCell().textContent = ui(average + "枚",average);
      const detail = detailRow(heading,card,index);
      return detail ? [row,detail] : [row];
    }));
  }

  async function read(url){
    const response = await fetch(url,{cache:"no-cache",signal:AbortSignal.timeout(4000)});
    if(!response.ok) throw new Error("Usage snapshot unavailable");
    const snapshot = await response.json();
    if(!Number.isInteger(snapshot.decks) || snapshot.decks < 1 || !snapshot.events?.length || !snapshot.cards?.length){
      throw new Error("Invalid usage snapshot");
    }
    return snapshot;
  }

  async function load(){
    if(notice) notice.textContent = ui("採用率を読み込み中…","Loading card usage…");
    try{
      const {decks,events,cards,deckTypes:types} = await (location.hostname === "ryotei.blog"
        ? read(dataUrl).catch(() => read("../data/deck-usage.json"))
        : read("../data/deck-usage.json"));
      deckCount = decks;
      deckTypes = types || [];
      let rank = 0, previousCount;
      ranked = cards.filter(card => !/^基本.*エネルギー$/.test(normalize(card.name))).map((card,index) => {
        if(card.decks !== previousCount) rank = index + 1;
        previousCount = card.decks;
        return {...card,rank};
      });
      byName = new Map(ranked.map(card => [normalize(card.name),card]));
      document.querySelectorAll("[data-usage-name]").forEach(node => badge(node,node.dataset.usageName));
      if(!rankTable) return;
      const dates = events.map(event => event.date).sort();
      const range = dates[0] === dates.at(-1) ? dates[0] : dates[0] + " – " + dates.at(-1);
      notice.textContent = range + " · " + ui(events.length + "大会・" + decks + "デッキ",events.length + " tournaments · " + decks + " decks");
      const note = document.getElementById("deck-usage-note");
      note.textContent = ui(
        "1枚以上採用したデッキの割合です。同名カードはまとめています。基本エネルギーは集計対象外です。採用デッキは大会結果に載っている主なポケモンで分類しています。",
        "Share of decks that used at least one copy. Same-name cards are grouped and Basic Energy is excluded. Deck lists are grouped by the featured Pokémon in the tournament results."
      );
      note.hidden = false;
      const columns = [ui("順位","Rank"),ui("カード","Card"),ui("採用率","Usage"),ui("平均枚数","Avg. copies")];
      rankTable.querySelectorAll("thead th").forEach((heading,index) => {heading.textContent = columns[index];});
      document.getElementById("deck-usage-filter-label").hidden = false;
      empty.textContent = ui("一致するカードがありません。","No matching cards.");
      filter.addEventListener("input",showRanking);
      showRanking();
    }catch{
      if(notice) notice.textContent = ui("採用率を読み込めませんでした。","Card usage could not be loaded.");
    }
  }

  window.RYOTEI_DECK_USAGE = {badge};
  load();
})();
