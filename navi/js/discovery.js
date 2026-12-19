(function(){
  "use strict";
  const input=document.querySelector("[data-catalog-filter]");
  if(!input)return;
  const items=[...document.querySelectorAll("[data-filter-item]")];
  const groups=[...document.querySelectorAll("[data-catalog-group]")];
  const normalize=value=>String(value||"").normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
  const text=items.map(item=>normalize(item.textContent+" "+(item.closest("[data-catalog-group]")?.querySelector("h2")?.textContent||"")));
  function filter(){
    const tokens=normalize(input.value).trim().split(/\s+/).filter(Boolean);
    let count=0;
    items.forEach((item,index)=>{item.hidden=!tokens.every(token=>text[index].includes(token));if(!item.hidden)count++;});
    for(const group of groups)group.hidden=!group.querySelector("[data-filter-item]:not([hidden])");
    document.querySelector("[data-catalog-count]").textContent=count.toLocaleString("ja-JP")+"件";
  }
  input.addEventListener("input",filter);
  filter();
  input.disabled=false;
})();
