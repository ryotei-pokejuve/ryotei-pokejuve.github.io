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
  const AMAZON_DISCLOSURE="Amazonのアソシエイトとして、りょていナビは適格販売により収入を得ています。";
  const storeLabels={rakuten:"楽天市場",yahoo:"Yahoo!ショッピング",mercari:"メルカリ",surugaya:"駿河屋",amazon:"Amazon"};
  function searchUrl(store,query){
    if(store==="rakuten")return "https://search.rakuten.co.jp/search/mall/"+encodeURIComponent(query)+"/";
    if(store==="yahoo")return "https://shopping.yahoo.co.jp/search?"+new URLSearchParams({p:query});
    if(store==="mercari")return "https://jp.mercari.com/search?"+new URLSearchParams({keyword:query,status:"on_sale"});
    if(store==="amazon")return "https://www.amazon.co.jp/s?"+new URLSearchParams({k:query});
    return "https://www.suruga-ya.jp/search?"+new URLSearchParams({search_word:query});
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
    button.type="button";button.className="shop-link";button.textContent=storeLabels[store]+"の商品候補（広告）";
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
      button.disabled=true;message.textContent="商品候補を検索中…";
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
          price.textContent=offer.price===null?"販売店で価格を確認":Number(offer.price).toLocaleString("ja-JP")+"円";
          row.append(product,price);list.append(row);
        }
        message.textContent=offers.length?"商品候補（広告） · 型番・内容・状態を確認してください。":"該当する広告商品が見つかりませんでした。販売店検索をご利用ください。";
        loaded=true;
      }catch{message.textContent="商品候補を取得できませんでした。販売店検索をご利用ください。";}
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
    title.textContent="購入先を探す";
    box.append(title);
    const condition=document.createElement("small");condition.className="shop-link-note";condition.textContent="検索条件　"+query;box.append(condition);
    const actions=document.createElement("div");actions.className="shop-link-actions";
    for(const [store,label] of Object.entries(storeLabels)){
      const search=link(label+"で探す ↗",searchUrl(store,query));
      search.dataset.shop=store;actions.append(search);
    }
    box.append(actions);
    const sponsored=document.createElement("div");sponsored.className="shop-link-actions shop-sponsored";sponsored.hidden=true;
    box.append(sponsored);
    const note=document.createElement("small");note.className="shop-link-note";note.textContent="商品の型番・状態・販売価格は購入先でご確認ください。";box.append(note);
    container.replaceChildren(box);
    status().then(data=>{
      if(!box.isConnected)return;
      const noun=kind==="cards"?"シングルカード":"拡張パック";
      const cardAffiliate=kind==="cards"&&item.id?safeAffiliate(data.cardLinks?.mercari?.[item.id],"mercari"):"";
      if(cardAffiliate){
        const exactLink=link("メルカリでこのカードを探す（広告） ↗",cardAffiliate,true);
        exactLink.dataset.shop="mercari";
        actions.querySelector('[data-shop="mercari"]').replaceWith(exactLink);
      }
      for(const [store,label] of Object.entries(storeLabels)){
        if(store==="mercari"&&cardAffiliate)continue;
        const href=safeAffiliate(data.categoryLinks?.[store]?.[kind],store);
        if(href)sponsored.append(link(label+"の"+noun+"全般（広告） ↗",href,true));
        if(href&&store==="amazon"){
          const disclosure=document.createElement("small");disclosure.className="shop-link-note";disclosure.textContent=AMAZON_DISCLOSURE;box.append(disclosure);
        }
      }
      for(const store of ["rakuten","yahoo"])if(data.affiliates?.[store]===true)addProviderOffers(box,sponsored,query,store);
      sponsored.hidden=!sponsored.children.length;
    });
  }
  function mountBuyback(container){
    if(!container)return;
    status().then(data=>{
      const href=safeAffiliate(data.categoryLinks?.surugaya?.buyback,"surugaya");
      if(!href)return;
      container.replaceChildren(link("駿河屋の宅配買取（広告） ↗",href,true));
      container.hidden=false;
    });
  }
  window.ShopLinks={mount,mountBuyback,searchUrl,safeAffiliate,status};
  function init(){
    const homeLink=document.getElementById("amazon-home-link");
    if(homeLink)status().then(data=>{
      const href=safeAffiliate(data.categoryLinks?.amazon?.home,"amazon");
      if(href){homeLink.href=href;homeLink.hidden=false;}
    });
    const disclosures=document.querySelectorAll("[data-amazon-disclosure]");
    if(disclosures.length)status().then(data=>{
      if(!Object.values(data.categoryLinks?.amazon||{}).some(value=>safeAffiliate(value,"amazon")))return;
      disclosures.forEach(node=>{node.textContent=AMAZON_DISCLOSURE;node.hidden=false;});
    });
    document.querySelectorAll("[data-shop-kind]").forEach(container=>mount(container,container.dataset.shopKind,{name:container.dataset.shopName,number:container.dataset.shopNumber,code:container.dataset.shopCode,rarity:container.dataset.shopRarity}));
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
