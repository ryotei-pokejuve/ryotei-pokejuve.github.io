(function(){
  "use strict";
  const t=window.RN_PAGE_TEXT;

  const root = document.querySelector(".pack-shell");
  const initial = new URLSearchParams(location.search);
  const setCode = (root.dataset.pack || initial.get("set") || "").trim().toUpperCase();
  const comparison = document.getElementById("pack-pikachu-finishes");
  if(comparison) comparison.hidden = setCode !== "SV2A";
  const market = window.MARKET;
  const corpus = window.CARD_CORPUS;
  const byId = id => document.getElementById(id);
  const form = byId("pack-filters");
  const queryInput = byId("pack-query");
  const rarityInput = byId("pack-rarity");
  const grid = byId("pack-grid");
  const status = byId("pack-status");
  const pager = byId("pack-pager");
  const retry = byId("pack-retry");
  const previous = byId("pack-prev");
  const next = byId("pack-next");
  const pageSize = 24;
  const officialProducts = "https://www.pokemon-card.com/products/index.html";
  const officialPackPages = {
    M6: "/ex/m6/#anchor-product",
    M4: "/ex/m4/#anchor-product",
    M3: "/ex/m3/#anchor-product",
    M2A: "/ex/m2a/#anchor-product",
    M2: "/ex/m2/#anchor-product",
    SV10: "/ex/sv10/#anchor-product",
    SV2A: "/ex/sv2a/#anchor-product"
  };
  const rarityOrder = ["C","U","R","RR","RRR","AR","CHR","SR","SAR","UR","HR","MUR"];
  let search;
  let makeTile;
  let currentPage = 1;

  function el(tag, value){
    const element = document.createElement(tag);
    if(value) element.textContent = value;
    return element;
  }

  function label(value){
    return (value || "").normalize("NFKC").toLowerCase().replace(/\s+/g,"");
  }

  function summaryDate(date){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return date || "";
    const [year, month, day] = date.split("-");
    return year + "年" + Number(month) + "月" + Number(day) + "日";
  }

  function packUrl(code){
    return code.toUpperCase() === "M7" ? "pack-m7.html" : "pack.html?" + new URLSearchParams({set:code});
  }

  async function loadCards(setId){
    const limit = 100;
    const cards = new Map();
    let offset = 0;
    let total;
    do{
      const rows = await market.searchCardsV6({setId, limit, offset, sort:"number_asc"});
      if(!rows.length){
        if(offset && offset < total) throw new Error("Pack cards changed during pagination");
        break;
      }
      total = Number(rows[0].total_count);
      if(!Number.isSafeInteger(total) || total < offset + rows.length){
        throw new Error("Invalid pack card count");
      }
      for(const card of rows) cards.set(card.id, card);
      offset += rows.length;
    }while(offset < total);
    if(cards.size !== offset) throw new Error("Duplicate cards during pagination");
    return [...cards.values()];
  }

  function tile(href){
    const link = el("a");
    link.href = href;
    link.className = "pack-tile";
    return link;
  }

  function createCardTile(card){
    const link = tile("card.html?" + new URLSearchParams({id:card.id}));
    const placeholder = el("span",t("画像なし"));
    placeholder.className = "image-empty";
    const image = market.sanitizeImageUrl(card.image_url);
    if(image){
      const img = el("img");
      img.className = "pack-card-image";
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", () => img.replaceWith(placeholder), {once:true});
      img.src = image;
      link.append(img);
    }else{
      link.append(placeholder);
    }
    const rarity = el("small", card.rarity || "レアリティ不明");
    rarity.className = "tile-rarity";
    link.append(el("strong", card.name), el("small", card.printedNumber), rarity);
    return link;
  }

  function createSetTile(set){
    const link = tile(packUrl(set.code));
    const release = el("small", summaryDate(set.release_date));
    link.append(el("small", set.code), el("strong", set.name), release);
    return link;
  }

  function prettyPack(pack){
    if(root.dataset.pack) return;
    byId("pack-back").hidden = false;
    byId("pack-featured").hidden = true;
    byId("pack-intro").hidden = true;
    byId("pack-name").textContent = pack.name;
    byId("pack-label").textContent = [pack.series_name,pack.code].filter(Boolean).join(" · ");
    byId("results-title").textContent = t("収録カード");
    const release = byId("pack-release");
    if(pack.release_date){
      const time = el("time", summaryDate(pack.release_date));
      time.dateTime = pack.release_date;
      release.replaceChildren(el("span","発売日 "), time);
      release.hidden = false;
    }
    document.title = pack.name + "（" + pack.code + "）収録カード一覧｜りょていのサイト";
  }

  function showOfficialProductLink(pack, source){
    const container = byId("pack-official");
    if(!container) return;
    const path = officialPackPages[setCode];
    const url = new URL(path || officialProducts, officialProducts);
    const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(pack.release_date || "");

    let text = "公式の商品一覧";
    if(path){
      text = "公式のパッケージ画像";
    }else if(date){
      const [, year, month, day] = date;
      const params = url.searchParams;
      if(["expansion","special_expansion"].includes(source?.type)) params.set("productType","expansion");
      for(const edge of ["Lower","Upper"]){
        for(const [part, value] of [["Y",year],["M",month],["D",day]]){
          params.set("date" + edge + part, String(Number(value)));
        }
      }
      text = "公式の商品一覧を発売日で探す";
    }
    const link = el("a",text);
    link.href = url.href;
    container.replaceChildren(link);
    container.hidden = false;
  }

  async function openPack(sets){
    const pack = sets.find(item => (item.code || "").toUpperCase() === setCode);
    if(!pack){
      status.textContent = t("指定されたパックが見つかりませんでした。");
      byId("pack-back").hidden = false;
      return false;
    }
    prettyPack(pack);
    window.ShopLinks?.mount(byId("pack-shop-links"),"packs",{name:pack.name,code:pack.code});
    const printed = new Map();
    const key = (number,name) => corpus.numberKey(number) + ":" + label(name);
    const fallbackTotal = root.dataset.printedTotal;
    const [cards, source] = await Promise.all([
      loadCards(pack.id), corpus.getJapaneseSet(pack.code).catch(() => null)
    ]);
    showOfficialProductLink(pack, source);
    for(const row of source?.cards || []){
      if(!row.number?.short || !row.number.printed) continue;
      printed.set(key(row.number.short, row.name), row.number.printed);
    }
    for(const card of cards){
      const number = String(card.card_number || "");
      card.printedNumber = printed.get(key(number, card.name)) ||
        (fallbackTotal && /^\d{1,3}$/.test(number) ? number.padStart(3,"0") + "/" + fallbackTotal.padStart(3,"0") : number);
    }

    const byRarity = new Set(cards.map(card => card.rarity).filter(Boolean));
    const compareRank = rarity => rarityOrder.includes(rarity) ? rarityOrder.indexOf(rarity) : rarityOrder.length;
    rarityInput.replaceChildren(new Option("すべて",""), ...[...byRarity]
      .sort((a,b) => compareRank(a) - compareRank(b) || a.localeCompare(b))
      .map(rarity => new Option(rarity,rarity)));
    byId("rarity-filter").hidden = false;
    byId("query-label").textContent = t("カード名・型番");
    queryInput.placeholder = t("カード名や番号");
    search = function(query, rarity){
      const term = label(query);
      const number = /^#?[a-z]*\d[a-z0-9]*(?:\/[a-z0-9-]+)?$/i.test(term)
        ? corpus.numberKey(term.replace(/^#/, "")) : "";
      return cards.filter(card => (!rarity || card.rarity === rarity) && (number
        ? [card.card_number,card.printedNumber].some(value => corpus.numberKey(value) === number)
        : label(card.name).includes(term) || label(card.printedNumber).includes(term)));
    };
    makeTile = createCardTile;
    return true;
  }

  function openDirectory(sets){
    const products = sets.filter(set => set.code && set.name)
      .sort((a,b) => (b.release_date || "").localeCompare(a.release_date || "") || a.name.localeCompare(b.name,"ja"));
    search = function(query){
      const term = label(query);
      return products.filter(set => label(set.name).includes(term) || label(set.code).includes(term));
    };
    makeTile = createSetTile;
    grid.classList.add("product-grid");
  }

  function refresh(page, writeUrl = false, moveFocus = false){
    const query = queryInput.value.trim();
    const rarity = rarityInput.value;
    const items = search(query, rarity);
    const totalPages = Math.ceil(items.length / pageSize);
    currentPage = Math.min(Math.max(1,page || 1),totalPages || 1);
    const start = (currentPage - 1) * pageSize;
    const visible = items.slice(start, start + pageSize);
    grid.replaceChildren(...visible.map(item => {
      const li = el("li");
      li.append(makeTile(item));
      return li;
    }));
    grid.hidden = !items.length;
    status.textContent = items.length
      ? items.length.toLocaleString("ja-JP") + (setCode ? "件のカード" : "件のパック・商品")
      : "条件に合う" + (setCode ? "カード" : "パック・商品") + "が見つかりませんでした。";
    pager.hidden = totalPages < 2;
    previous.disabled = currentPage <= 1;
    next.disabled = currentPage >= totalPages;
    byId("pack-page-number").textContent = currentPage + " / " + totalPages;
    if(writeUrl){
      const url = new URL(location.href);
      for(const [key,value] of [["q",query],["rarity",rarity],["page",currentPage > 1 ? currentPage : ""]]){
        if(value) url.searchParams.set(key,value);
        else url.searchParams.delete(key);
      }
      if(url.href !== location.href) history.pushState(null,"",url);
    }
    if(moveFocus) grid.querySelector("a")?.focus();
  }

  function syncFromLocation(){
    const params = new URLSearchParams(location.search);
    queryInput.value = (params.get("q") || "").slice(0,100);
    rarityInput.value = params.get("rarity") || "";
    refresh(Number.parseInt(params.get("page"),10));
  }

  async function start(){
    retry.hidden = true;
    status.textContent = t("読み込み中…");
    try{
      const sets = await market.listCardSets();
      if(setCode){
        if(!await openPack(sets)) return;
      }else{
        openDirectory(sets);
      }
      form.hidden = false;
      syncFromLocation();
    }catch{
      status.textContent = t("図鑑データを取得できませんでした。");
      retry.hidden = false;
    }
  }

  grid.addEventListener("keydown", event => {
    if(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const links = [...grid.querySelectorAll("a")];
    const index = links.indexOf(event.target);
    if(index < 0) return;
    const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const direction = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[event.key];
    const target = links[index + direction];
    if(target){
      event.preventDefault();
      target.focus();
    }
  });
  form.addEventListener("submit", event => { event.preventDefault(); refresh(1,true); });
  rarityInput.addEventListener("change", () => refresh(1,true));
  previous.addEventListener("click", () => refresh(currentPage - 1,true,true));
  next.addEventListener("click", () => refresh(currentPage + 1,true,true));
  window.addEventListener("popstate", () => { if(search) syncFromLocation(); });
  retry.addEventListener("click", start);
  start();
})();
