(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  const endpoint="https://idnhamxtwxfcxflenxko.supabase.co/functions/v1/supply-search";
  const categories={all:"サプライ",sleeves:"デッキシールド",cases:"デッキケース",mats:"プレイマット",binders:"カードファイル",storage:"ストレージボックス",counters:"ダメカン",other:"カード サプライ"};
  const {ui,shopName}=window.ShopLinks;
  const ready={rakuten:false,yahoo:false};
  let categoryLinks={rakuten:{},yahoo:{},mercari:{},surugaya:{},amazon:{}};
  let productLinks={rakuten:{},yahoo:{}};
  let provider="rakuten",page=1,pageCount=1,sequence=0,controller=null,configured=false,selectedProduct=null,view="catalog";
  function term(){
    return ["ポケモンカード",categories[$("category").value],$("query").value.normalize("NFKC").trim()].filter(Boolean).join(" ");
  }
  function updateLinks(){
    for(const store of ["rakuten","surugaya","amazon"]){
      const generalLink=$(store+"-all-link"),generalAffiliate=safeUrl(categoryLinks[store]?.all);
      generalLink.hidden=!generalAffiliate;
      if(generalAffiliate)generalLink.href=generalAffiliate;
      else generalLink.removeAttribute("href");
    }
    const keyword=term()||"ポケモンカード サプライ";
    for(const store of ["rakuten","yahoo","mercari","surugaya","amazon"]){
      const link=$(store+"-link");
      if(store==="yahoo"){window.ShopLinks.setYahooSearchLink(link,keyword);continue;}
      const affiliate=store==="amazon"?window.ShopLinks.searchUrl(store,keyword):store!=="mercari"&&!$("query").value.trim()&&safeUrl(categoryLinks[store]?.[$("category").value]);
      link.href=affiliate||window.ShopLinks.searchUrl(store,keyword);
      link.rel=affiliate?"nofollow sponsored noopener noreferrer":"noopener noreferrer";
      link.querySelector("span").textContent=affiliate&&store!=="amazon"?ui("カテゴリの商品を見る ↗","Browse category ↗"):ui("販売店で探す ↗","Search store ↗");
    }
  }
  function updateProductLinks(){
    if(!selectedProduct)return;
    for(const store of ["rakuten","yahoo"]){
      const url=safeUrl(productLinks[store]?.[selectedProduct.id]);
      if(!url)continue;
      const link=$("detail-"+store);
      delete link.dataset.yahooSearch;link.setAttribute("data-nodal","");
      link.href=url;link.rel="nofollow sponsored noopener noreferrer";
      link.querySelector("span").textContent=ui("この商品を見る ↗","View product ↗");
    }
  }
  function text(tag,value,cls){
    const node=document.createElement(tag);node.textContent=String(value??"");if(cls)node.className=cls;return node;
  }
  function safeUrl(value){
    try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password?url.href:"";}catch{return "";}
  }
  function isSupplyOffer(offer) {
    const name=String(offer.name||"").normalize("NFKC");
    return /スリーブ|シールド|デッキケース|カードケース|ファイル|バインダー|リフィル|プレイマット|ストレージ|ダメカン|マーカー|コイン|ローダー|カードスタンド|カードホルダー|カードボックス|収納ケース|コレクションケース|サプライ/i.test(name)
      && !/福袋|オリパ.*確定|オリパ.*入り|未開封BOX.*確定/i.test(name);
  }
  function offerRow(offer){
    const element=text("article","","offer");
    const url=safeUrl(offer.url);
    if(!url)return null;
    const image=safeUrl(offer.image);
    if(image){
      const img=document.createElement("img");img.src=image;img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";
      img.addEventListener("error",()=>img.replaceWith(text("div",ui("画像なし","No image"),"offer-placeholder")),{once:true});
      element.append(img);
    }else element.append(text("div",ui("画像なし","No image"),"offer-placeholder"));
    element.append(text("strong",offer.name,"offer-name"),text("span",offer.price===null?ui("価格は販売店で確認","Check price at store"):ui(Number(offer.price).toLocaleString("ja-JP")+"円","¥"+Number(offer.price).toLocaleString("en")),"offer-price"),text("span",offer.shop,"offer-shop"));
    const link=text("a",ui(shopName(provider)+"で見る ↗","View on "+shopName(provider)+" ↗"));
    link.href=url;link.target="_blank";link.rel=offer.affiliate?"nofollow sponsored noopener noreferrer":"noopener noreferrer";
    element.append(link);return element;
  }
  function setView(next){
    view=next;
    $("view-offers").setAttribute("aria-pressed",String(view==="offers"));
    $("view-catalog").setAttribute("aria-pressed",String(view==="catalog"));
    $("catalog-panel").hidden=view==="offers";
    $("offer-panel").hidden=view==="catalog"&&!selectedProduct;
    if(view==="offers")$("catalog-detail").hidden=true;
  }
  function updateTabs(){
    document.querySelectorAll("[data-provider]").forEach(button=>{
      button.setAttribute("aria-pressed",String(button.dataset.provider===provider));
      button.disabled=!ready[button.dataset.provider];
    });
  }
  function showCredits(){
    $("rakuten-credit").hidden=!ready.rakuten;
    $("yahoo-credit").hidden=!ready.yahoo;
  }
  function unavailable(){
    $("offer-panel").hidden=!configured||(view==="catalog"&&!selectedProduct);
    document.querySelector(".supply-tabs").hidden=!configured;
    $("status").textContent=ui("現在は販売店の検索ページから商品を確認できます。上のリンクを押してください。","Use the store search links above to find products.");
    $("offers").replaceChildren();$("offer-pr").hidden=true;$("pagination").hidden=true;$("result-info").textContent="";
  }
  async function search(){
    updateLinks();updateTabs();
    const current=++sequence;
    if(controller)controller.abort();
    $("offers").replaceChildren();$("offer-pr").hidden=true;$("pagination").hidden=true;$("result-info").textContent="";
    if(!ready[provider]){unavailable();return;}
    $("offer-panel").hidden=false;
    const requestController=new AbortController();
    controller=requestController;
    const timeout=setTimeout(()=>requestController.abort(),15000);
    $("status").textContent=ui(shopName(provider)+"の商品を検索中…","Searching "+shopName(provider)+"…");
    try{
      const category=selectedProduct?.category||$("category").value;
      const query=selectedProduct?.name||[category==="all"?"サプライ":"",$("query").value].filter(Boolean).join(" ");
      const url=endpoint+"?"+new URLSearchParams({provider,category:selectedProduct?"all":category,q:query,page:String(page)});
      let response=await fetch(url,{signal:requestController.signal,cache:"no-store"});
      if(response.status===429&&current===sequence){
        await new Promise(resolve=>setTimeout(resolve,2200));
        if(current!==sequence)return;
        response=await fetch(url,{signal:requestController.signal,cache:"no-store"});
      }
      if(current!==sequence)return;
      if(!response.ok)throw new Error("search");
      const data=await response.json();
      if(current!==sequence)return;
      const items=Array.isArray(data.items)?data.items.filter(isSupplyOffer).map(offerRow).filter(Boolean):[];
      $("offers").replaceChildren(...items);
      $("offer-pr").hidden=!items.some(item=>item.querySelector("a")?.relList.contains("sponsored"));
      $("status").textContent=items.length?"": ui("このページにサプライの商品はありません。種類や検索語を変えるか、次のページへ進んでください。","No accessories on this page. Change the category or search terms, or try the next page.");
      $("result-info").textContent=Number(data.total||items.length).toLocaleString(window.ShopLinks.english()?"en":"ja-JP")+ui("件の検索候補"," results");
      pageCount=Math.max(1,Number(data.pageCount)||1);
      $("page-count").textContent=page+" / "+pageCount;
      $("previous").disabled=page<=1;$("next").disabled=page>=pageCount;
      $("pagination").hidden=pageCount<=1;
    }catch{
      if(current===sequence)$("status").textContent=ui("商品一覧を取得できませんでした。上の販売店リンクから検索できます。","Could not load products. Use the store search links above.");
    }finally{clearTimeout(timeout);}
  }
  function changeFilters(){
    updateLinks();page=1;sequence++;
    if(controller)controller.abort();
    $("offers").replaceChildren();$("offer-pr").hidden=true;$("pagination").hidden=true;$("result-info").textContent="";
    if(ready[provider])$("status").textContent=ui("検索を押すと販売商品が表示されます。","Select Search to view products.");
    else unavailable();
  }
  $("category").addEventListener("change",changeFilters);
  $("query").addEventListener("input",changeFilters);
  $("supply-search").addEventListener("submit",event=>{
    event.preventDefault();page=1;
    if(view==="offers"||selectedProduct)search();
  });
  $("view-offers").addEventListener("click",()=>{
    if(view==="offers")return;
    if(selectedProduct)$("detail-close").click();
    setView("offers");page=1;search();
  });
  $("view-catalog").addEventListener("click",()=>{
    if(view==="catalog")return;
    setView("catalog");changeFilters();
  });
  document.addEventListener("supply-product",event=>{
    selectedProduct=event.detail;page=1;updateProductLinks();
    if(selectedProduct&&configured)search();
    else {changeFilters();setView(view);}
  });
  document.querySelectorAll("[data-provider]").forEach(button=>button.addEventListener("click",()=>{
    if(provider===button.dataset.provider)return;
    provider=button.dataset.provider;page=1;search();
  }));
  $("previous").addEventListener("click",()=>{if(page>1){page--;search();}});
  $("next").addEventListener("click",()=>{if(page<pageCount){page++;search();}});
  const preset = new URLSearchParams(location.search).get("category");
  if(Object.hasOwn(categories,preset)){
    $("category").value = preset;
    if(location.hash === "#store-search")$("store-search").open = true;
  }
  updateLinks();$("search-button").disabled=false;
  const readyController=new AbortController();
  const readyTimeout=setTimeout(()=>readyController.abort(),8000);
  fetch(endpoint+"?status=1",{signal:readyController.signal,cache:"no-store"}).then(response=>{
    if(!response.ok)throw new Error("status");
    return response.json();
  }).then(data=>{
    ready.rakuten=data.providers?.rakuten===true;
    ready.yahoo=data.providers?.yahoo===true;
    categoryLinks=data.categoryLinks||{rakuten:{},yahoo:{},mercari:{},surugaya:{},amazon:{}};updateLinks();
    productLinks=data.productLinks||{rakuten:{},yahoo:{}};updateProductLinks();
    configured=ready.rakuten||ready.yahoo;
    if(configured){
      $("supply-view").hidden=false;
      document.querySelector(".supply-tabs").hidden=false;
      if(!ready[provider])provider=ready.yahoo?"yahoo":"rakuten";
      updateTabs();showCredits();
      if(selectedProduct)search();
      else {setView("offers");search();}
    }else unavailable();
  }).catch(unavailable).finally(()=>clearTimeout(readyTimeout));
})();
