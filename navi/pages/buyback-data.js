(function(root){
  "use strict";
  const defaults = [
    {id:"rush",name:"カードラッシュ",url:"https://cardrush.media/pokemon/buying_prices"},
    {id:"hare",name:"晴れる屋2",url:"https://www.hare2buy.com/"},
    {id:"surugaya",name:"駿河屋",url:"https://www.suruga-ya.jp/kaitori/search_buy?category=50108&search_word="}
  ];
  const normalize = value => String(value || "").normalize("NFKC").toLowerCase().replace(/\s+/g,"").replace(/[ぁ-ゖ]/g,ch=>String.fromCharCode(ch.charCodeAt(0)+96));
  const numberKey = value => normalize(value).replace(/^0+(?=\d)/,"").replace(/\/0+(?=\d)/,"/");
  function validPrice(value){
    if(value == null || String(value).trim() === "") return null;
    const price = Number(value);
    return Number.isSafeInteger(price) && price >= 0 && price <= 1000000000 ? price : null;
  }
  function safeUrl(value){
    try{ const url = new URL(value); return url.protocol === "https:" ? url.href : ""; }catch{ return ""; }
  }
  function clean(data){
    const custom = Array.isArray(data?.stores) ? data.stores.filter(s => s && /^custom-[\w-]+$/.test(s.id) && typeof s.name === "string" && s.name.trim()).map(s=>({id:s.id,name:s.name.slice(0,40),url:safeUrl(s.url)})) : [];
    const stores = [...defaults.filter(s=>s.id!=="surugaya"||!custom.some(c=>c.name===s.name)).map(s=>({...s})),...custom.filter((s,i)=>custom.findIndex(t=>t.id===s.id)===i)];
    const entries = [];
    for(const row of Array.isArray(data?.entries) ? data.entries : []){
      if(!row?.id || typeof row.name !== "string" || entries.some(r=>r.id===row.id)) continue;
      const prices = {};
      for(const store of stores){
        const item = row.prices?.[store.id];
        const value = validPrice(item?.value);
        if(value !== null) prices[store.id] = {value,source:item.source === "reference" ? "reference" : "manual",date:String(item.date||"")};
      }
      entries.push({id:String(row.id),name:row.name,number:String(row.number||""),setName:String(row.setName||""),setCode:String(row.setCode||""),rarity:String(row.rarity||""),image:safeUrl(row.image),quantity:Math.min(999,Math.max(1,Math.floor(Number(row.quantity)||1))),notes:String(row.notes||"").slice(0,500),prices});
    }
    return {stores,entries};
  }
  function findSets(sets,query){
    const q=normalize(query);
    return q?sets.filter(set=>normalize(set.name).includes(q)||normalize(set.code).includes(q)):sets;
  }
  function search(cards,name,number,setIds=null){
    const q=normalize(name), n=normalize(number);
    const selected=setIds===null?null:new Set(setIds);
    if(!q&&!n&&selected===null) return [];
    const tokens=String(number||"").trim().split(/\s+/).filter(Boolean).map(normalize);
    return cards.filter(card=>(selected===null||selected.has(card.set.id))&&(!q||normalize(card.name).includes(q)) && tokens.every(token=>{
      const printed=numberKey(card.number), target=numberKey(token);
      return normalize(card.set.code)===token || printed===target || printed.split("/")[0]===target || (target.includes("/") && !printed.includes("/") && printed===target.split("/")[0]);
    })).sort((a,b)=>Number(normalize(b.name)===q)-Number(normalize(a.name)===q));
  }
  function photoCandidates(cards,text,title=""){
    const normalized=normalize(text);
    // OCR sometimes attaches the rarity letters immediately after the denominator.
    const numbers=[...new Set((String(text).normalize("NFKC").match(/\d{1,5}\s*\/\s*(?:\d{1,5}|[A-Z0-9-]+)/gi)||[]).map(numberKey))];
    const titleTokens=normalize(title).match(/[ァ-ヶー]{2,}/g)||[];
    const scored=[];
    for(const card of cards){
      const name=normalize(card.name),printed=numberKey(card.number);
      const nameMatch=name.length>=3&&normalized.includes(name);
      const numberMatch=numbers.some(n=>printed===n||(!printed.includes("/")&&printed===n.split("/")[0]));
      let prefix=0;
      for(const token of titleTokens){
        let length=0;
        while(length<token.length&&name[length]===token[length])length++;
        prefix=Math.max(prefix,length);
      }
      if(!nameMatch&&!numberMatch&&prefix<2)continue;
      const code=normalize(card.set.code);
      const score=(nameMatch?8:0)+(numberMatch?6:0)+(prefix>=2?prefix+2:0)+(code.length>=3&&normalized.includes(code)?3:0);
      scored.push([card,score]);
    }
    return scored.sort((a,b)=>b[1]-a[1]).map(([card])=>card);
  }
  function summarize(state){
    const totals=state.stores.map(store=>({store,value:0,covered:0}));
    let count=0,best=0,bestCovered=0;
    for(const row of state.entries){
      count+=row.quantity;
      const values=[];
      for(const item of totals){
        const price=validPrice(row.prices[item.store.id]?.value);
        if(price===null)continue;
        item.value+=price*row.quantity;
        item.covered+=row.quantity;
        values.push(price);
      }
      if(values.length){ best+=Math.max(...values)*row.quantity;bestCovered+=row.quantity; }
    }
    return {totals,count,best,bestCovered};
  }
  function csv(state){
    const cell=value=>{const text=String(value??"");return '"'+text.replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"';};
    const rows=[["カード名","型番","パック","レアリティ","枚数",...state.stores.map(s=>s.name+" 買取単価"),"メモ"]];
    for(const row of state.entries)rows.push([row.name,row.number,row.setName,row.rarity,row.quantity,...state.stores.map(s=>row.prices[s.id]?.value??""),row.notes]);
    return "\ufeff"+rows.map(row=>row.map(cell).join(",")).join("\r\n");
  }
  const api={clean,findSets,search,photoCandidates,summarize,csv,validPrice,safeUrl};
  if(typeof module==="object"&&module.exports)module.exports=api;else root.BUYBACK_DATA=api;
})(typeof window==="undefined"?globalThis:window);
