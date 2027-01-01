(function(root){
  "use strict";

  function combinationsOf(n,k){
    if(k < 0 || k > n) return 0;
    const terms = Math.min(k,n-k);
    let result = 1;
    for(let i=1;i<=terms;i++) result = result * (n-terms+i) / i;
    return result;
  }

  function odds(total,copies,drawn){
    if(![total,copies,drawn].every(Number.isInteger) || total < 7 || total > 60
      || copies < 0 || copies > total || drawn < 1 || drawn > total) return null;
    const none = (size) => {
      let probability = 1;
      for(let i=0;i<size && probability;i++) probability *= Math.max(0,total-copies-i) / (total-i);
      return probability;
    };
    const miss = none(drawn);
    const anyPrize = 1 - none(6);
    const allPrized = copies ? combinationsOf(6,copies) / combinationsOf(total,copies) : null;
    return {hit:1-miss,miss,anyPrize,allPrized};
  }

  if(typeof module !== "undefined") module.exports = {odds};
  if(!root.document) return;

  const data = root.RYOTEI_DECK;
  const ui = root.RN_LANG.text;
  const byId = id => document.getElementById(id);
  const form = byId("odds-form");
  const total = byId("odds-total"), copies = byId("odds-copies"), drawn = byId("odds-drawn");
  const deckPicker = byId("odds-deck"), cardPicker = byId("odds-card");
  const share = byId("odds-share"), shareField = byId("odds-link-field"), shareLink = byId("odds-link");
  const shareStatus = byId("odds-share-status");
  const url = new URL(location.href);
  const locale = root.RN_LANG.current();
  const percent = new Intl.NumberFormat(locale,{style:"percent",minimumFractionDigits:2,maximumFractionDigits:2});
  const integer = new Intl.NumberFormat(locale);
  let entries = [], settings = null;

  function format(value){
    if(value === null) return "—";
    if(value > 0 && value < 0.00005) return "<" + percent.format(0.0001);
    if(value < 1 && value > 0.99995) return ">" + percent.format(0.9999);
    return percent.format(value);
  }

  function comparisonRow(count,current,totalCount,drawCount){
    const values = odds(totalCount,count,drawCount);
    const row = document.createElement("tr");
    if(count === current) row.dataset.current = "";
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = integer.format(count);
    row.append(heading);
    for(const value of [values.hit,values.anyPrize]){
      const cell = row.insertCell();
      cell.textContent = format(value);
      const meter = document.createElement("meter");
      meter.min = 0;
      meter.max = 1;
      meter.value = value;
      meter.setAttribute("aria-hidden","true");
      cell.append(meter);
    }
    return row;
  }

  function render(){
    copies.max = total.value || "60";
    drawn.max = total.value || "60";
    const values = [total.valueAsNumber,copies.valueAsNumber,drawn.valueAsNumber];
    const result = odds(...values);
    settings = result ? values : null;
    for(const [key,value] of Object.entries({
      hit:result?.hit,miss:result?.miss,prize:result?.anyPrize,"all-prized":result?.allPrized
    })){
      byId("odds-"+key).textContent = format(value ?? null);
    }
    byId("odds-message").textContent = result ? "" : ui(
      "デッキは7〜60枚です。採用枚数と引く枚数はデッキ枚数以内で入力してください。",
      "Enter a 7–60 card deck. Copies and cards drawn must fit within the deck size."
    );
    byId("odds-comparison").hidden = !result;
    share.disabled = !result;
    shareField.hidden = true;
    shareStatus.textContent = "";
    if(!result) return;
    const [totalCount,current,drawCount] = values;
    const list = [...new Set([1,2,3,4,current])].sort((a,b) => a-b);
    byId("odds-compare-rows").replaceChildren(...list.map(count => comparisonRow(count,current,totalCount,drawCount)));
  }

  function selectDeck(){
    const entry = entries.find(item => item.id === deckPicker.value);
    cardPicker.replaceChildren(new Option(ui("カードを選ぶ","Choose a card"),""));
    cardPicker.disabled = !entry;
    for(const link of document.querySelectorAll("[data-odds-deck-link]")){
      const target = new URL(link.href);
      if(entry) target.searchParams.set("deck",entry.id);
      else target.searchParams.delete("deck");
      link.href = target.href;
    }
    if(!entry) return;
    total.value = entry.deck.cards.reduce((sum,card) => sum + card.count,0);
    copies.value = 0;
    if(drawn.valueAsNumber > total.valueAsNumber) drawn.value = total.value;
    for(const card of entry.deck.cards){
      cardPicker.add(new Option([card.name,card.set,card.number,"×" + integer.format(card.count)].filter(Boolean).join(" · "),card.id));
    }
    render();
  }

  try{
    const saved = localStorage.getItem(data.storageKey);
    const legacy = saved === null ? localStorage.getItem(data.legacyKey) : null;
    if(saved !== null || legacy !== null){
      const library = data.restoreLibrary(saved,legacy,data.makeId);
      entries = library.decks.filter(({deck}) => deck.cards.reduce((sum,card) => sum + card.count,0) >= 7);
    }
  }catch{}
  if(entries.length){
    byId("odds-library").hidden = false;
    deckPicker.replaceChildren(new Option(ui("枚数を手入力","Enter counts manually"),""));
    for(const entry of entries) deckPicker.add(new Option(entry.deck.title || ui("マイデッキ","My deck"),entry.id));
    deckPicker.value = entries.some(entry => entry.id === url.searchParams.get("deck")) ? url.searchParams.get("deck") : "";
    selectDeck();
    deckPicker.addEventListener("change",selectDeck);
    cardPicker.addEventListener("change",() => {
      const card = entries.find(entry => entry.id === deckPicker.value)?.deck.cards.find(item => item.id === cardPicker.value);
      copies.value = card?.count ?? 0;
      render();
    });
  }
  for(const input of [total,copies,drawn]){
    const value = url.searchParams.get(input.id.slice(5));
    if(value !== null && /^\d{1,2}$/.test(value)) input.value = value;
  }
  form.addEventListener("input",render);
  form.addEventListener("submit",event => event.preventDefault());
  share.addEventListener("click",async () => {
    if(!settings) return;
    const [total,copies,drawn] = settings;
    const target = new URL(location.pathname,location.origin);
    target.search = new URLSearchParams({total,copies,drawn}).toString();
    try{
      await navigator.clipboard.writeText(target.href);
      shareStatus.textContent = ui("リンクをコピーしました。","Link copied.");
    }catch{
      shareLink.value = target.href;
      shareStatus.textContent = ui("表示されたリンクをコピーしてください。","Copy the link shown below.");
      shareField.hidden = false;
      shareLink.select();
    }
  });
  render();
})(typeof window === "undefined" ? globalThis : window);
