(function(){
  "use strict";
  const endpoint="https://idnhamxtwxfcxflenxko.supabase.co/functions/v1/supply-search";
  let statusPromise;
  function status(){
    if(!statusPromise) statusPromise=fetch(endpoint+"?status=1",{cache:"no-store"})
      .then(response=>response.ok?response.json():{}).catch(()=>({}));
    return statusPromise;
  }
  function safeAffiliate(value,store){
    try{
      const url=new URL(value);
      const hosts={rakuten:["afl.rakuten.co.jp"],yahoo:["valuecommerce.com"],mercari:["jp.mercari.com"],surugaya:["suruga-ya.jp"],amazon:["amazon.co.jp","amzn.to","amzn.asia"]}[store];
      return url.protocol==="https:"&&!url.username&&!url.password&&hosts?.some(domain=>url.hostname===domain||url.hostname.endsWith("."+domain))?url.href:"";
    }catch{return "";}
  }
  const AMAZON_TRACKING_ID="ryoteinavi-22";
  function english(){
    if(window.RN_LANG)return window.RN_LANG.current()!=="ja";
    if(window.RN_I18N)return window.RN_I18N.english();
    try{return JSON.parse(localStorage.getItem("ryotei-navi-settings-v1"))?.language==="en";}catch{return false;}
  }
  const ui=(ja,en)=>window.RN_LANG?window.RN_LANG.text(ja,en):english()?en:ja;
  const AMAZON_DISCLOSURE="Amazonのアソシエイトとして、りょていナビは適格販売により収入を得ています。";
  const storeLabels={amazon:"Amazon",rakuten:"楽天市場",yahoo:"Yahoo!ショッピング",mercari:"メルカリ",surugaya:"駿河屋"};
  const englishStoreLabels={amazon:"Amazon",rakuten:"Rakuten",yahoo:"Yahoo! Shopping",mercari:"Mercari",surugaya:"Surugaya"};
  const shopName=store=>ui(storeLabels[store],englishStoreLabels[store]);
  const amazonDisclosure=()=>ui(AMAZON_DISCLOSURE,"As an Amazon Associate, Ryotei NAVI earns from qualifying purchases.");
  function searchUrl(store,query){
    if(store==="rakuten")return "https://search.rakuten.co.jp/search/mall/"+encodeURIComponent(query)+"/";
    if(store==="yahoo")return "https://shopping.yahoo.co.jp/search?"+new URLSearchParams({p:query});
    if(store==="mercari")return "https://jp.mercari.com/search?"+new URLSearchParams({keyword:query,status:"on_sale"});
    if(store==="amazon")return "https://www.amazon.co.jp/s?"+new URLSearchParams({k:query,tag:AMAZON_TRACKING_ID});
    return "https://www.suruga-ya.jp/search?"+new URLSearchParams({search_word:query});
  }
  // LinkSwitch is loaded only when a Yahoo search link is displayed.
  // Its documented data-nodal attribute preserves the other stores' existing links.
  let linkSwitchLoaded=false;
  const sponsoredRel="nofollow sponsored noopener noreferrer";
  function enableLinkSwitch(){
    if(linkSwitchLoaded)return;
    linkSwitchLoaded=true;
    function blockOtherLinks(root){
      if(root.matches?.("a:not([data-yahoo-search])"))root.setAttribute("data-nodal","");
      root.querySelectorAll?.("a:not([data-yahoo-search])").forEach(link=>link.setAttribute("data-nodal",""));
    }
    blockOtherLinks(document);
    const observer=new MutationObserver(records=>{
      for(const record of records){
        if(record.type==="childList")for(const node of record.addedNodes)blockOtherLinks(node);
        else if(record.target.matches("a[data-yahoo-search]")&&record.target.rel!==sponsoredRel)record.target.rel=sponsoredRel;
      }
    });
    observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["rel"]});
    window.vc_pid="892785061";
    const script=document.createElement("script");
    script.src="https://aml.valuecommerce.com/vcdal.js";script.async=true;
    document.head.append(script);
  }
  function setYahooSearchLink(anchor,query){
    const url=searchUrl("yahoo",query);
    if(anchor.dataset.yahooSearch===url)return anchor;
    // Replacing an updated search anchor lets LinkSwitch treat it as a new link.
    const next=document.createElement("a");
    next.id=anchor.id;next.className=anchor.className;next.target=anchor.target;
    next.href=url;next.rel=sponsoredRel;next.dataset.yahooSearch=url;
    next.append(...anchor.childNodes);anchor.replaceWith(next);
    enableLinkSwitch();return next;
  }
  function link(label,href,affiliate=false){
    const a=document.createElement("a");a.className="shop-link";
    a.textContent=label;a.href=href;a.target="_blank";
    a.rel=affiliate?"nofollow sponsored noopener noreferrer":"noopener noreferrer";
    return a;
  }
  function term(kind,item){
    const parts=["ポケモンカード",item.name];
    if(kind==="cards")parts.push(item.number,item.rarity,item.code);
    return parts.map(value=>String(value||"").trim()).filter(value=>value&&!["—","ー","-","未登録","未設定","なし"].includes(value)).join(" ");
  }
  function addProviderOffers(box, sponsored, query, store){
    const button=document.createElement("button");
    button.type="button";button.className="shop-link";button.textContent=ui(shopName(store)+"の商品候補","Product matches on "+shopName(store));
    sponsored.append(button);
    const panel=document.createElement("div");panel.className="shop-market-offers";panel.hidden=true;
    const message=document.createElement("p");message.className="shop-link-note";message.setAttribute("role","status");
    const list=document.createElement("ul");
    panel.append(message,list);
    const credit=document.createElement("span");credit.className="shop-market-credit";
    const source=document.createElement("a");source.href=store==="yahoo"?"https://developer.yahoo.co.jp/sitemap/":"https://developers.rakuten.com/";
    source.textContent=store==="yahoo"?"Webサービス by Yahoo! JAPAN":"Supported by Rakuten Developers";
    credit.append(source);panel.append(credit);
    box.append(panel);
    let loaded=false;
    button.addEventListener("click",async()=>{
      if(!panel.hidden){panel.hidden=true;button.setAttribute("aria-expanded","false");return;}
      panel.hidden=false;button.setAttribute("aria-expanded","true");
      if(loaded)return;
      button.disabled=true;message.textContent=ui("商品候補を検索中…","Searching for products…");
      try{
        const keyword=query.replace(/^ポケモンカード\s*/,"").slice(0,60);
        const url=endpoint+"?"+new URLSearchParams({provider:store,category:"all",q:keyword,page:"1"});
        let response=await fetch(url,{cache:"no-store"});
        if(response.status===429){await new Promise(resolve=>setTimeout(resolve,2200));response=await fetch(url,{cache:"no-store"});}
        if(!response.ok)throw new Error("search");
        const data=await response.json();
        if(!box.isConnected)return;
        const offers=Array.isArray(data.items)?data.items.filter(offer=>offer.affiliate&&safeAffiliate(offer.url,store)).slice(0,6):[];
        for(const offer of offers){
          const row=document.createElement("li");
          const product=link(offer.name,safeAffiliate(offer.url,store),true);
          const price=document.createElement("small");
          price.textContent=offer.price===null?ui("販売店で価格を確認","Check price at store"):ui(Number(offer.price).toLocaleString("ja-JP")+"円","¥"+Number(offer.price).toLocaleString("en"));
          row.append(product,price);list.append(row);
        }
        message.textContent=offers.length?ui("PR：商品候補のリンクはアフィリエイトリンクです。型番・内容・状態をご確認ください。","Ad: These are affiliate links. Check the card number, contents and condition."):ui("該当する広告商品が見つかりませんでした。販売店検索をご利用ください。","No matching affiliate products found. Try searching the store.");
        loaded=true;
      }catch{message.textContent=ui("商品候補を取得できませんでした。販売店検索をご利用ください。","Could not load product matches. Try searching the store.");}
      finally{button.disabled=false;}
    });
    button.setAttribute("aria-expanded","false");
  }
  function mount(container,kind,item,{compact=false}={}){
    if(!container||!item?.name)return;
    const query=term(kind,item);
    const box=document.createElement(compact?"details":"div");
    box.className="shop-links";
    const title=document.createElement(compact?"summary":"strong");
    title.textContent=ui("購入先を探す","Where to buy");
    box.append(title);
    const condition=document.createElement("small");condition.className="shop-link-note";condition.textContent=ui("検索条件　","Search terms: ")+query;box.append(condition);
    const actions=document.createElement("div");actions.className="shop-link-actions";
    for(const [store,label] of Object.entries(storeLabels)){
      const affiliate=store==="amazon"||store==="yahoo";
      const search=link(ui(label+"で探す ↗","Search "+shopName(store)+" ↗"),searchUrl(store,query),affiliate);
      search.dataset.shop=store;
      if(store==="yahoo")search.dataset.yahooSearch=search.href;
      actions.append(search);
    }
    const pr=document.createElement("small");pr.className="shop-link-note";pr.textContent=ui("PR：Amazon・Yahoo!ショッピングの検索リンクはアフィリエイトリンクです。","Ad: Amazon and Yahoo! Shopping search links are affiliate links.");box.append(pr,actions);
    const sponsored=document.createElement("div");sponsored.className="shop-link-actions shop-sponsored";sponsored.hidden=true;
    box.append(sponsored);
    const note=document.createElement("small");note.className="shop-link-note";note.textContent=ui("商品の型番・状態・販売価格は購入先でご確認ください。","Check the item number, condition and price at the store.");box.append(note);
    const disclosure=document.createElement("small");disclosure.className="shop-link-note";disclosure.textContent=amazonDisclosure();box.append(disclosure);
    container.replaceChildren(box);
    enableLinkSwitch();
    status().then(data=>{
      if(!box.isConnected)return;
      const noun=kind==="cards"?"シングルカード":"拡張パック";
      for(const [store,label] of Object.entries(storeLabels)){
        if(store==="amazon"||store==="mercari")continue;
        const href=safeAffiliate(data.categoryLinks?.[store]?.[kind],store);
        if(href)sponsored.append(link(ui(label+"の"+noun+"全般 ↗","Browse "+(kind==="cards"?"single cards":"booster packs")+" on "+shopName(store)+" ↗"),href,true));
      }
      for(const store of ["rakuten","yahoo"])if(data.affiliates?.[store]===true)addProviderOffers(box,sponsored,query,store);
      sponsored.hidden=!sponsored.children.length;
      if(!sponsored.hidden)pr.textContent=ui("PR：Amazon・Yahoo!ショッピングの検索リンクと販売店別の一覧・商品候補はアフィリエイトリンクです。","Ad: Amazon and Yahoo! Shopping search links, store listings and product matches are affiliate links.");
    });
  }
  function mountBuyback(container){
    if(!container)return;
    status().then(data=>{
      const href=safeAffiliate(data.categoryLinks?.surugaya?.buyback,"surugaya");
      if(!href)return;
      container.replaceChildren(link(ui("駿河屋の宅配買取（PR） ↗","Sell by mail to Surugaya (Ad) ↗"),href,true));
      container.hidden=false;
    });
  }
  window.ShopLinks={mount,mountBuyback,searchUrl,safeAffiliate,status,setYahooSearchLink,ui,shopName,english,refreshLanguage};
  function refreshLanguage(){
    const disclosureNodes=document.querySelectorAll("[data-amazon-disclosure]");
    disclosureNodes.forEach(node=>{node.textContent=amazonDisclosure();node.hidden=false;});
    const home=document.getElementById("amazon-home-link");
    if(home)home.textContent=ui("Amazonで買い物（PR） ↗","Shop on Amazon (Ad) ↗");
  }
  function init(){
    if(!window.RN_I18N)document.documentElement.lang=window.RN_LANG?.current()||(english()?"en":"ja");
    refreshLanguage();
    if(english()){
      document.querySelectorAll("[data-shop-en]").forEach(node=>{node.textContent=node.dataset.shopEn;});
      const input=document.querySelector(".supply-page #query");
      if(input)input.placeholder="e.g. Pikachu";
    }
    const homeLink=document.getElementById("amazon-home-link");
    if(homeLink)status().then(data=>{
      const href=safeAffiliate(data.categoryLinks?.amazon?.home,"amazon");
      if(href){homeLink.href=href;homeLink.hidden=false;}
    });
    document.querySelectorAll("[data-shop-kind]").forEach(container=>mount(container,container.dataset.shopKind,{name:container.dataset.shopName,number:container.dataset.shopNumber,code:container.dataset.shopCode,rarity:container.dataset.shopRarity}));
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
