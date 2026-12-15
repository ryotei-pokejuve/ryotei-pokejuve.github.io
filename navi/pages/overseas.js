(function(){
  "use strict";

  const corpus = window.CARD_CORPUS;
  const search = window.OVERSEAS_SEARCH;
  const params = new URLSearchParams(location.search);
  const setId = params.get("set") || "";
  const cardId = params.get("id");
  const byId = id => document.getElementById(id);
  const heading = byId("heading");
  const status = byId("status");
  const retry = byId("retry");
  const pageSize = 24;

  function node(tag, text, lang){
    const element = document.createElement(tag);
    if(text) element.textContent = text;
    if(lang) element.lang = lang;
    return element;
  }

  function setStatus(message){
    status.textContent = message;
    status.hidden = !message;
  }

  function image(card, width, lazy){
    const placeholder = node("span", "画像なし");
    placeholder.className = "image-empty";
    const src = corpus.imageUrl(card.picture?.front?.image, width);
    if(!src) return placeholder;

    const img = node("img");
    img.className = "card-image";
    img.alt = lazy ? "" : card.name;
    img.loading = lazy ? "lazy" : "eager";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => img.replaceWith(placeholder), {once:true});
    img.src = src;
    return img;
  }

  function printedNumber(card){
    return card.number?.printed || card.number?.short || "";
  }

  function nameKey(name){
    return (name || "").normalize("NFKD").replace(/\p{M}/gu, "")
      .replace(/[’‘]/g, "'").trim().toLowerCase();
  }

  function listUrl(id){
    return id ? "overseas.html?" + new URLSearchParams({set:id}) : "overseas.html";
  }

  async function renderList(){
    const [catalog, japanese] = await Promise.all([
      corpus.getEnglishCatalog(), corpus.getJapaneseSearchData()
    ]);
    const index = search.buildIndex(japanese);
    const packs = new Map(catalog.sets.map(set => [set.id, index.packInfo(set)]));
    const rarities = new Map([...new Set(catalog.cards.map(search.rarityId))]
      .map(id => [id, search.rarityLabel(id)])
      .sort((a, b) => a[1].localeCompare(b[1], "ja")));
    const form = byId("filters");
    const field = name => form.elements.namedItem(name);
    const selectedSet = packs.has(setId) ? setId : "";
    const name = (params.get("name") || "").slice(0, 100);
    const pack = (params.get("pack") || "").slice(0, 100);
    const rarity = params.get("rarity") || "";
    const number = (params.get("number") || "").slice(0, 40);
    const matchesName = index.matchName(name);
    const wantedPack = search.compactKey(pack);
    const wantedNumber = corpus.numberKey(number);
    const qualifiedPacks = new Set([...packs].filter(([, info]) => info.search.includes(wantedPack))
      .map(([id]) => id));

    field("set").replaceChildren(new Option("すべて", ""));
    for(const set of [...catalog.sets].reverse()){
      field("set").add(new Option(packs.get(set.id).label, set.id));
    }
    field("rarity").replaceChildren(new Option("すべて", ""));
    for(const [id, label] of rarities){
      field("rarity").add(new Option(label, id));
    }

    field("set").value = selectedSet;
    field("name").value = name;
    field("pack").value = pack;
    field("rarity").value = rarities.has(rarity) ? rarity : "";
    field("number").value = number;
    form.hidden = false;

    const note = byId("search-note");
    if(japanese.partial) note.textContent = "日本語の検索用データを一部取得できませんでした。英語名や型番でも検索できます。";
    note.hidden = false;

    const results = catalog.cards.filter(card =>
      (!selectedSet || card.set === selectedSet) &&
      (!wantedPack || qualifiedPacks.has(card.set)) &&
      (!rarities.has(rarity) || search.rarityId(card) === rarity) &&
      matchesName(card) &&
      (!wantedNumber || corpus.numberKey(printedNumber(card)) === wantedNumber ||
        corpus.numberKey(card.number?.short) === wantedNumber)
    );
    const setRanks = new Map(catalog.sets.map((set, index) => [set.id, index]));
    results.sort((a, b) => (setRanks.get(b.set) ?? -1) - (setRanks.get(a.set) ?? -1));

    const grid = byId("results");
    const pager = byId("pager");
    const previous = byId("previous");
    const next = byId("next");
    const totalPages = Math.ceil(results.length / pageSize);

    function currentPage(){
      return Math.min(Math.max(1, Number.parseInt(new URLSearchParams(location.search).get("page"), 10) || 1), totalPages || 1);
    }

    function showPage(){
      const page = currentPage();
      const tiles = results.slice((page - 1) * pageSize, page * pageSize).map(card => {
        const item = node("li");
        const link = node("a");
        link.className = "card-tile";
        link.href = corpus.englishCardUrl(card.set, card.id);
        const japaneseName = index.cardLabel(card);
        const packLabel = packs.get(card.set)?.label;
        const numberAndRarity = [printedNumber(card), search.rarityLabel(search.rarityId(card))].filter(Boolean);
        link.append(image(card, 240, true));
        if(japaneseName) link.append(node("strong", japaneseName, "ja"), node("small", card.name, "en"));
        else link.append(node("strong", card.name, "en"));
        link.append(node("small", numberAndRarity.join(" · ")), node("small", packLabel));
        item.append(link);
        return item;
      });
      grid.replaceChildren(...tiles);
      grid.hidden = tiles.length === 0;
      pager.hidden = totalPages < 2;
      previous.disabled = page <= 1;
      next.disabled = page >= totalPages;
      byId("page-number").textContent = page + " / " + totalPages;
      setStatus(results.length ? results.length.toLocaleString("ja-JP") + "件" : "該当する英語版カードが見つかりませんでした。");
    }

    function turnPage(offset){
      const page = currentPage() + offset;
      const url = new URL(location.href);
      url.searchParams.set("page", page);
      history.pushState(null, "", url);
      showPage();
      heading.scrollIntoView();
    }

    showPage();
    previous.addEventListener("click", () => turnPage(-1));
    next.addEventListener("click", () => turnPage(1));
    window.addEventListener("popstate", showPage);
  }

  async function findLocalJapaneseCard(print){
    if(!print.setCode || !window.MARKET) return null;
    const market = window.MARKET;
    const sets = await market.listCardSets();
    const exactSets = sets.filter(set => nameKey(set.code) === nameKey(print.setCode));
    const matchingSets = exactSets.filter(set => nameKey(set.name) === nameKey(print.setName));
    const candidateSets = matchingSets.length ? matchingSets : exactSets;
    if(candidateSets.length !== 1) return null;

    const candidates = await market.searchCardsV6({query:print.name, setId:candidateSets[0].id, limit:100});
    const full = corpus.numberKey(print.number);
    const short = corpus.numberKey(print.shortNumber);
    const matches = candidates.filter(card => {
      const number = corpus.numberKey(card.card_number);
      return nameKey(card.name) === nameKey(print.name) && number &&
        (number === full || (!number.includes("/") && number === short));
    });
    return matches.length === 1 ? matches[0] : null;
  }

  async function renderJapanese(set, card){
    const target = byId("japanese");
    try{
      const print = await corpus.getJapaneseCounterpart(set.id, card);
      if(!print){
        target.textContent = "対応する日本語版の情報はまだありません。";
        return;
      }
      const local = await findLocalJapaneseCard(print).catch(() => null);
      const link = node("a", [print.name, print.number].filter(Boolean).join(" "));
      link.href = local ? "card.html?" + new URLSearchParams({id:local.id}) : print.url;
      target.replaceChildren(link);
      if(print.setName || !local){
        target.append(node("div", [print.setName, !local && "PennySleeve"].filter(Boolean).join(" · ")));
      }
    }catch{
      target.textContent = "対応する日本語版を取得できませんでした。";
    }
  }

  async function renderDetail(){
    const back = byId("back");
    back.hidden = false;
    const result = await corpus.getEnglishCard(setId, cardId);
    if(!result){
      setStatus("該当する英語版カードが見つかりませんでした。");
      return;
    }

    const {card, set} = result;
    back.href = listUrl(set.id);
    back.textContent = "収録セットのカード一覧";
    heading.lang = "en";
    heading.textContent = card.name;
    document.title = card.name + "（英語版）｜りょていのサイト";
    byId("detail-image").replaceChildren(image(card, 480, false));

    const facts = byId("facts");
    const setLink = node("a", set.name, "en");
    setLink.href = listUrl(set.id);
    const date = card.released?.date || set.released?.date;
    const rows = [
      ["言語", node("span", "英語")], ["型番", node("span", printedNumber(card))],
      ["収録セット", setLink], ["セット記号", node("span", set.code)],
      ["レアリティ", node("span", search.rarityLabel(search.rarityId(card)))], ["発売日", node("span", date?.replaceAll("-", "/"))]
    ];
    for(const [label, value] of rows){
      if(!value.textContent) continue;
      const row = node("div");
      const description = node("dd");
      description.append(value);
      row.append(node("dt", label), description);
      facts.append(row);
    }

    byId("detail").hidden = false;
    setStatus("");
    await renderJapanese(set, card);
  }

  async function start(){
    retry.hidden = true;
    setStatus("読み込み中…");
    try{
      await (cardId === null ? renderList() : renderDetail());
    }catch{
      setStatus("英語版カードデータを取得できませんでした。");
      retry.hidden = false;
    }
  }

  retry.addEventListener("click", start);
  start();
})();
