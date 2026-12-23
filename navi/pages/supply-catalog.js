(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  const PAGE_SIZE=12;
  const {ui}=window.ShopLinks;
  const englishLabels={sleeves:"Sleeves",cases:"Deck boxes",mats:"Playmats",binders:"Binders and pages",storage:"Storage",counters:"Damage counters",other:"Other"};
  const labels={sleeves:"スリーブ",cases:"デッキケース",mats:"プレイマット",binders:"ファイル・リフィル",storage:"ストレージ",counters:"ダメカン",other:"その他"};
  let products=[],page=1,selected=null,previousButton=null;
  let loaded=false;
  const normalize=value=>String(value||"").normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
  function matches(item,category,query){
    const name=normalize([item.name,labels[item.category],...item.tags].join(" "));
    return (category==="all"||item.category===category)&&normalize(query).trim().split(/\s+/).every(word=>name.includes(word));
  }
  function linkFor(store,name){
    return window.ShopLinks.searchUrl(store,"ポケモンカード "+name);
  }
  function showDetail(item,button){
    selected=item;previousButton=button;
    $("detail-title").textContent=item.name;
    $("detail-meta").textContent=ui("発売日 ","Release date: ")+item.date.replaceAll("-","/")+(item.msrp===null?"":ui("　希望小売価格 "+item.msrp.toLocaleString("ja-JP")+"円（税込）"," · MSRP ¥"+item.msrp.toLocaleString("en")+" (tax included)"));
    $("detail-source").href=item.source;
    for(const store of ["rakuten","yahoo","mercari","surugaya","amazon"]){
      const link=$("detail-"+store);
      if(store==="yahoo"){
        window.ShopLinks.setYahooSearchLink(link,"ポケモンカード "+item.name).querySelector("span").textContent=ui("この商品を探す ↗","Search for this product ↗");
        continue;
      }
      link.href=linkFor(store,item.name);
      const affiliate=store==="amazon";
      link.rel=affiliate?"nofollow sponsored noopener noreferrer":"noopener noreferrer";
      link.querySelector("span").textContent=ui("この商品を探す ↗","Search for this product ↗");
    }
    $("catalog-detail").hidden=false;
    $("catalog-detail").scrollIntoView({block:"start",behavior:"smooth"});
    document.dispatchEvent(new CustomEvent("supply-product",{detail:item}));
  }
  function closeDetail(restoreFocus=false){
    if(!selected)return;
    selected=null;$("catalog-detail").hidden=true;
    document.dispatchEvent(new CustomEvent("supply-product",{detail:null}));
    if(restoreFocus&&previousButton){previousButton.focus();previousButton.scrollIntoView({block:"center",behavior:"smooth"});}
  }
  function render(){
    if(!loaded)return;
    const filtered=products.filter(item=>matches(item,$("category").value,$("query").value));
    const count=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
    page=Math.min(page,count);
    $("catalog-count").textContent=filtered.length+" / "+products.length+ui("件"," items");
    $("catalog-grid").replaceChildren();
    if(!filtered.length){
      const p=document.createElement("p");p.className="catalog-empty";p.textContent=ui("該当する登録商品がありません。販売店検索も利用できます。","No registered products match. You can also search stores.");$("catalog-grid").append(p);
    }
    const visible=filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
    for(const item of visible){
      const button=document.createElement("button");button.type="button";button.className="supply-pocket";button.dataset.category=item.category;
      const visual=document.createElement("span");visual.className="supply-product-symbol";visual.setAttribute("aria-hidden","true");
      const kind=document.createElement("span");kind.className="supply-kind";kind.textContent=ui(labels[item.category],englishLabels[item.category]);
      const title=document.createElement("strong");title.textContent=item.name;
      const date=document.createElement("small");date.textContent=item.date;
      button.append(visual,kind,title,date);button.addEventListener("click",()=>showDetail(item,button));$("catalog-grid").append(button);
    }
    $("catalog-pagination").hidden=count<=1;
    $("catalog-page").textContent=page+" / "+count;
    $("catalog-prev").disabled=page===1;$("catalog-next").disabled=page===count;
  }
  function filter(){closeDetail();page=1;render();}
  $("query").addEventListener("input",filter);
  $("category").addEventListener("change",filter);
  $("catalog-prev").addEventListener("click",()=>{closeDetail();page--;render();});
  $("catalog-next").addEventListener("click",()=>{closeDetail();page++;render();});
  $("detail-close").addEventListener("click",()=>closeDetail(true));
  fetch("supply-catalog.json?v=1").then(r=>{if(!r.ok)throw new Error("catalog");return r.json();}).then(data=>{if(!Array.isArray(data))throw new Error("catalog");products=data;loaded=true;render();}).catch(()=>{$("catalog-count").textContent=ui("図鑑を読み込めませんでした。販売店検索をご利用ください。","Could not load the catalog. Try searching stores.");});
})();
