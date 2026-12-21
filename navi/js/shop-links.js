(function(){
  "use strict";
  const endpoint="https://idnhamxtwxfcxflenxko.supabase.co/functions/v1/supply-search?status=1";
  let statusPromise;
  function status(){
    if(!statusPromise) statusPromise=fetch(endpoint,{cache:"no-store"})
      .then(response=>response.ok?response.json():{}).catch(()=>({}));
    return statusPromise;
  }
  function safeAffiliate(value,store){
    try{
      const url=new URL(value);
      const domain=store==="rakuten"?"afl.rakuten.co.jp":"valuecommerce.com";
      return url.protocol==="https:"&&!url.username&&!url.password&&(url.hostname===domain||url.hostname.endsWith("."+domain))?url.href:"";
    }catch{return "";}
  }
  function link(label,href,affiliate=false){
    const a=document.createElement("a");a.className="shop-link";
    a.textContent=label;a.href=href;a.target="_blank";
    a.rel=affiliate?"nofollow sponsored noopener noreferrer":"noopener noreferrer";
    return a;
  }
  function term(kind,item){
    const parts=["ポケモンカード",item.name];
    if(kind==="cards")parts.push(item.number,item.code);
    return parts.map(value=>String(value||"").trim()).filter(Boolean).join(" ");
  }
  function mount(container,kind,item,{compact=false}={}){
    if(!container||!item?.name)return;
    const query=term(kind,item);
    const box=document.createElement(compact?"details":"div");
    box.className="shop-links";
    const title=document.createElement(compact?"summary":"strong");
    title.textContent="購入先を探す";
    box.append(title);
    const actions=document.createElement("div");actions.className="shop-link-actions";
    actions.append(link("楽天市場で探す ↗","https://search.rakuten.co.jp/search/mall/"+encodeURIComponent(query)+"/"),
      link("Yahoo!ショッピングで探す ↗","https://shopping.yahoo.co.jp/search?"+new URLSearchParams({p:query})));
    box.append(actions);
    const sponsored=document.createElement("div");sponsored.className="shop-link-actions shop-sponsored";sponsored.hidden=true;
    box.append(sponsored);
    const note=document.createElement("small");note.className="shop-link-note";note.textContent="商品の型番・状態・販売価格は購入先でご確認ください。";box.append(note);
    container.replaceChildren(box);
    status().then(data=>{
      if(!box.isConnected)return;
      const noun=kind==="cards"?"シングルカード":"拡張パック";
      for(const store of ["rakuten","yahoo"]){
        const href=safeAffiliate(data.categoryLinks?.[store]?.[kind],store);
        if(href)sponsored.append(link((store==="rakuten"?"楽天市場":"Yahoo!ショッピング")+"の"+noun+"一覧（広告） ↗",href,true));
      }
      sponsored.hidden=!sponsored.children.length;
    });
  }
  window.ShopLinks={mount};
  function init(){
    document.querySelectorAll("[data-shop-kind]").forEach(container=>mount(container,container.dataset.shopKind,{name:container.dataset.shopName,number:container.dataset.shopNumber,code:container.dataset.shopCode}));
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
