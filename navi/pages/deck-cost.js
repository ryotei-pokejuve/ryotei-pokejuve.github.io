(function(){
  "use strict";

  const ui = window.RN_LANG.text;
  const byId = id => document.getElementById(id);
  const list = byId("deck-cost-rows");
  const total = byId("deck-cost-total");
  const bottomTotal = byId("deck-cost-bottom-total");
  const assumption = byId("deck-cost-assumption");
  const status = byId("deck-cost-status");
  const fallback = byId("deck-cost-fallback");
  const maxPrice = 1000000000;
  const yen = new Intl.NumberFormat(document.documentElement.lang,{style:"currency",currency:"JPY"});
  const pricePrefix = "ryotei-deck-cost-v1:";
  const maxQuoteAge = 24 * 60 * 60 * 1000;
  const quoteEndpoint = ["8793","8795"].includes(location.port) ? "/api/deck-sale-quote" : null;
  const SHOPS = {
    hareruya2:{label:["晴れる屋2","Hareruya 2"],button:["晴れる屋2の価格","Hareruya 2 prices"],
      check:["晴れる屋2で確認 ↗","Check Hareruya 2 ↗"],url:/^https:\/\/www\.hareruya2\.com\/products\/\d+\?variant=\d+$/,
      search:q => "https://www.hareruya2.com/search?" + new URLSearchParams({q,type:"product"})},
    cardrush:{label:["カードラッシュ","Card Rush"],button:["カードラッシュの価格","Card Rush prices"],
      check:["カードラッシュで確認 ↗","Check Card Rush ↗"],url:/^https:\/\/www\.cardrush-pokemon\.jp\/product\/\d+$/,
      search:q => "https://www.cardrush-pokemon.jp/product-list?" + new URLSearchParams({keyword:q})},
  };
  let scenario, activeId, cards = [];
  let catalog = null;

  // the catalog tells printings apart (set code, full number, rarity); deck entries may only carry the name
  function printing(card){
    const found = catalog?.byId.get(card.id);
    return {code:found?.set?.code || "", number:found?.number || card.number || "", rarity:found?.rarity || card.rarity || ""};
  }

  // search words that point at this one printing, not every card with the same name
  function shopQuery(card){
    const p = printing(card);
    return [card.name, p.code, String(p.number).split("/")[0]].filter(Boolean).join(" ");
  }

  function readStorage(key){
    try{return JSON.parse(localStorage.getItem(key));}
    catch{return null;}
  }

  function saveStorage(key,value){
    try{
      if(value === null) localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify(value));
      return true;
    }catch{return false;}
  }

  function saveInput(key,value){
    if(!saveStorage(pricePrefix + activeId + ":" + key,value)){
      status.textContent = ui("このブラウザに単価を保存できませんでした。","Unit prices could not be saved in this browser.");
    }
  }

  function element(tag,text,className){
    const node = document.createElement(tag);
    if(text) node.textContent = text;
    if(className) node.className = className;
    return node;
  }

  function validPrice(value){
    if(value == null || value === "") return null;
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 0 && number <= maxPrice ? number : null;
  }

  function validQuote(value){
    if(!value || typeof value !== "object") return false;
    const age = Date.now() - value.checkedAt;
    return Number.isFinite(age) && age >= 0 && age < maxQuoteAge
      && Number.isSafeInteger(value.price) && value.price > 0 && value.price <= maxPrice
      && SHOPS[quoteShop(value)].url.test(value.url)
      && (value.condition == null || (typeof value.condition === "string" && value.condition.length <= 20));
  }

  // quotes saved before Card Rush existed have no shop field: they came from Hareruya 2
  function quoteShop(value){
    return Object.hasOwn(SHOPS,value?.shop) ? value.shop : "hareruya2";
  }

  // quotes saved before conditions existed were Hareruya 2 condition A
  function conditionText(offer){
    return (offer.condition || "状態A") + (offer.inStock === false ? ui("（売り切れ）"," (sold out)") : "");
  }

  function formatCopies(count){
    return ui(count + "枚",count + (count === 1 ? " copy" : " copies"));
  }

  function showTotal(text){
    total.textContent = text;
    bottomTotal.textContent = text;
  }

  function updateEstimate(){
    let amount = 0, missing = 0, provisional = 0, priced = 0;
    cards.forEach((card,index) => {
      const row = list.children[index];
      const custom = scenario.prices.get(card.id);
      const unit = custom ?? scenario.fallback;
      if(unit === null) missing += card.count;
      else {
        amount += unit * card.count;
        priced += card.count;
        if(custom === undefined) provisional += card.count;
      }
      const hint = row.querySelector(".deck-cost-hint");
      const quote = scenario.quotes.get(card.id);
      if(quote){
        const link = shopLink(ui(...SHOPS[quoteShop(quote)].label) + "・" + conditionText(quote),quote.url);
        const day = new Intl.DateTimeFormat(document.documentElement.lang,{month:"numeric",day:"numeric"}).format(quote.checkedAt);
        hint.replaceChildren(link," · " + day);
      }else{
        hint.textContent = custom !== undefined
          ? ui("手入力","Manual price")
          : unit !== null ? ui("仮単価 " + yen.format(unit),"Assumed " + yen.format(unit)) : ui("単価未確認","Price unverified");
      }
      row.querySelector(".deck-cost-subtotal").textContent = unit === null ? "—" : yen.format(unit * card.count);
    });

    if(!priced){
      showTotal(ui("価格未入力 " + formatCopies(missing),"No prices entered · " + formatCopies(missing)));
      return;
    }
    const label = missing ? ui("価格を入れた分の合計","Priced subtotal") : ui("見積もり合計","Estimated total");
    const details = [label + " " + yen.format(amount)];
    if(missing) details.push(ui("未入力 " + formatCopies(missing),formatCopies(missing) + " unpriced"));
    if(provisional) details.push(ui("うち仮単価 " + formatCopies(provisional),formatCopies(provisional) + " at the assumed price"));
    showTotal(details.join(" · "));
  }

  function onPriceInput(input,apply){
    input.addEventListener("input",() => {
      const value = validPrice(input.value);
      const valid = input.validity.valid;
      input.setAttribute("aria-invalid",String(!valid));
      if(!valid) return;
      apply(value);
      updateEstimate();
    });
  }

  function shopLink(text,url){
    const link = element("a",text);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }

  function priceRow(card,showImage){
    const row = element("li","","deck-cost-row");
    const info = element("div","","deck-cost-card");
    const title = element("a",card.name);
    title.href = "card.html?" + new URLSearchParams({id:card.id});
    const p = printing(card);
    const detail = [card.set,[p.code,p.number].filter(Boolean).join(" "),p.rarity,"× " + formatCopies(card.count)].filter(Boolean).join(" · ");
    const identity = element("div");
    identity.append(title,element("small",detail));
    if(showImage){
      const image = element("img","","card-thumb");
      image.alt = "";
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";
      image.src = card.image;
      image.addEventListener("error",() => {image.hidden = true;},{once:true});
      info.append(image);
    }
    info.append(identity);
    const label = element("label",ui("1枚の価格（円）","Price per card (JPY)"));
    const input = element("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.min = "0";
    input.max = String(maxPrice);
    input.step = "1";
    input.value = scenario.prices.get(card.id) ?? "";
    input.setAttribute("aria-label",card.name + " " + detail + " " + label.textContent);
    const shops = element("div","","deck-cost-shops");
    const query = shopQuery(card);
    const message = element("small","","notice");
    message.setAttribute("role","status");
    let revision = 0;
    for(const [id,shop] of Object.entries(SHOPS)){
      if(quoteEndpoint) shops.append(quoteButton(id,shop));
      shops.append(shopLink(ui(...shop.check),shop.search(query)));
    }

    // fetch every condition the shop lists for this exact printing (sold out included) and let the user pick one
    function quoteButton(id,shop){
      const button = element("button",ui(...shop.button));
      button.type = "button";
      const picker = element("select","","deck-cost-condition");
      picker.hidden = true;
      picker.setAttribute("aria-label",card.name + " " + ui(shop.label[0] + "の状態",shop.label[1] + " condition"));
      let offers = [];
      function apply(offer){
        const quote = {shop:id,condition:offer.condition,price:offer.price,url:offer.url,inStock:offer.inStock,checkedAt:Date.now()};
        if(!validQuote(quote)) throw new Error("Invalid quote");
        scenario.prices.set(card.id,quote.price);
        scenario.quotes.set(card.id,quote);
        input.value = quote.price;
        input.removeAttribute("aria-invalid");
        saveInput(card.id,quote);
        updateEstimate();
        message.textContent = ui(shop.label[0] + "・" + conditionText(offer) + "の" + yen.format(offer.price) + "を反映しました。",
          "Applied " + yen.format(offer.price) + " (" + shop.label[1] + ", " + conditionText(offer) + ").");
      }
      picker.addEventListener("change",() => {
        const offer = offers[Number(picker.value)];
        if(offer) apply(offer);
      });
      button.addEventListener("click",async () => {
        const requestedDeck = activeId;
        const currentRevision = revision;
        button.disabled = true;
        message.textContent = ui("同じ型番・レアリティの価格を確認中…","Checking prices for this exact printing…");
        try{
          const response = await fetch(quoteEndpoint + "?" + new URLSearchParams({id:card.id,shop:id}),{cache:"no-store"});
          if(response.status === 404){
            message.textContent = ui("同じ型番・レアリティの商品が見つかりませんでした。","No listing of this exact printing was found.");
            return;
          }
          if(!response.ok) throw new Error("Store price unavailable");
          const result = await response.json();
          offers = (Array.isArray(result.offers) ? result.offers : []).filter(offer =>
            offer && typeof offer.condition === "string" && Number.isSafeInteger(offer.price) && offer.price > 0 && shop.url.test(offer.url));
          if(!offers.length) throw new Error("No offers");
          if(activeId !== requestedDeck || !row.isConnected) return;
          picker.replaceChildren(...offers.map((offer,index) => {
            const option = element("option",conditionText(offer) + " " + yen.format(offer.price));
            option.value = String(index);
            return option;
          }));
          picker.hidden = false;
          // start from the condition picked last time, else the best condition in stock, else the best listed
          const saved = scenario.quotes.get(card.id);
          let pick = saved && quoteShop(saved) === id ? offers.findIndex(offer => offer.condition === saved.condition) : -1;
          if(pick < 0) pick = offers.findIndex(offer => offer.inStock);
          if(pick < 0) pick = 0;
          picker.value = String(pick);
          if(revision !== currentRevision){
            message.textContent = ui("入力した単価を保持しました。状態を選ぶと反映します。","Your manual price was kept. Pick a condition to apply it.");
            return;
          }
          apply(offers[pick]);
        }catch{
          message.textContent = ui("価格を取得できませんでした。販売ページで確認できます。","The price could not be fetched. Check the shop listing.");
        }finally{
          button.disabled = false;
        }
      });
      const wrap = element("span","","deck-cost-quote");
      wrap.append(button,picker);
      return wrap;
    }
    identity.append(shops,message);
    input.addEventListener("input",() => {revision++;});
    onPriceInput(input,value => {
      scenario.quotes.delete(card.id);
      if(value === null) scenario.prices.delete(card.id);
      else scenario.prices.set(card.id,value);
      saveInput(card.id,value);
    });
    label.append(input,element("small","","deck-cost-hint"));
    row.append(info,label,element("strong","","deck-cost-subtotal"));
    return row;
  }

  function render(deckId,deck,force = false){
    const changedDeck = activeId !== deckId;
    const nextCards = deck.cards;
    const changedCards = JSON.stringify(nextCards) !== JSON.stringify(cards);
    if(!changedDeck && !changedCards && !force) return;
    activeId = deckId;
    cards = nextCards;
    const key = pricePrefix + deckId + ":";
    scenario = {prices:new Map(),quotes:new Map(),fallback:validPrice(readStorage(key + "fallback"))};
    for(const card of cards){
      const saved = readStorage(key + card.id);
      if(validQuote(saved)){
        scenario.prices.set(card.id,saved.price);
        scenario.quotes.set(card.id,saved);
      }else{
        const price = validPrice(saved);
        if(price !== null) scenario.prices.set(card.id,price);
      }
    }
    fallback.value = scenario.fallback ?? "";
    fallback.removeAttribute("aria-invalid");
    assumption.hidden = fallback.disabled = !cards.length;
    status.textContent = "";
    list.replaceChildren(...cards.map(card => priceRow(card,Boolean(card.image))));
    if(!catalog && window.RN_DATA){
      // once the catalog is in, redraw with set code / rarity and exact shop searches
      window.RN_DATA.load().then(() => {
        catalog = window.RN_DATA.db;
        if(activeId) render(activeId,{cards},true);
      },() => {});
    }
    if(cards.length) updateEstimate();
    else showTotal(ui("デッキ作成でカードを追加すると見積もれます。","Add cards in the deck builder to estimate the cost."));
  }

  byId("deck-cost-note").textContent = ui(
    "販売店で確認した1枚の価格を入れると、枚数分を計算します。送料は別です。",
    "Enter the shop price for one copy to estimate the cost for the quantity you need. Shipping is separate."
  );
  byId("deck-cost-fallback-label").textContent = ui("空欄のカードに使う仮の価格（円・任意）","Assumed price for blank entries (JPY, optional)");
  byId("deck-cost-fallback-note").textContent = ui(
    "100円と入れると、価格が空欄のカードだけを1枚100円で計算します。",
    "Enter ¥100 to estimate each blank entry at ¥100 per copy."
  );
  onPriceInput(fallback,value => {
    scenario.fallback = value;
    saveInput("fallback",value);
  });
  window.addEventListener("storage",event => {
    if(activeId && event.key?.startsWith(pricePrefix + activeId + ":")) render(activeId,{cards},true);
  });

  window.RYOTEI_DECK_COST = {render};
})();
