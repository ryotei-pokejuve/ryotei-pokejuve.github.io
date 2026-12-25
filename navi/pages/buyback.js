(function(){
  "use strict";
  const t=window.RN_PAGE_TEXT;
  const ui=window.RN_LANG.text;
  const $=id=>document.getElementById(id), M=window.BUYBACK_DATA, D=window.RN_DATA;
  const KEY="ryotei-buyback-memo-v1";
  window.ShopLinks?.mountBuyback($("buyback-affiliate"));
  let state;
  try{state=M.clean(JSON.parse(localStorage.getItem(KEY)||"null"));}catch{state=M.clean(null);}
  const money=value=>window.RN_LANG.current()==="ja"?Number(value).toLocaleString("ja-JP")+"円":"¥"+Number(value).toLocaleString(window.RN_LANG.current());
  const pending=new Set();
  let matches=[],shown=0,searchSequence=0,ocrLoading=null,scanning=false;
  let packSets=[];
  let addedThisSession=0;
  let photoURLs=[];
  const node=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  function button(text,fn,cls){
    const el=node("button",text,cls);
    el.type="button";
    el.addEventListener("click",fn);
    return el;
  }
  function save(){
    try{
      localStorage.setItem(KEY,JSON.stringify(state));
      $("save-status").textContent=t("このブラウザに保存済み");
    }catch{$("save-status").textContent=t("保存できませんでした。CSVで保存してください。");}
  }
  function thumbnail(card){
    const url=M.safeUrl(card.image);
    const el=node(url?"img":"div",url?undefined:t("画像なし"),"memo-thumb");
    if(url){el.src=url;el.alt="";el.loading="lazy";el.addEventListener("error",()=>el.replaceWith(node("div",t("画像なし"),"memo-thumb")),{once:true});}
    return el;
  }
  function label(text,input){
    const el=node("label");
    el.append(node("span",text),input);
    return el;
  }
  function summary(){
    const totals=M.summarize(state);
    $("card-count").textContent=state.entries.length+"種 / "+totals.count+"枚";
    const complete=totals.totals.filter(t=>totals.count&&t.covered===totals.count);
    const highest=complete.length?Math.max(...complete.map(t=>t.value)):null;
    $("totals").replaceChildren(...totals.totals.map(item=>{
      const tile=node("div",undefined,"total-tile");
      if(highest!==null&&item.covered===totals.count&&item.value===highest)tile.classList.add("best");
      tile.append(node("span",item.store.name),node("strong",item.covered?money(item.value):"―"),node("small",item.covered+"/"+totals.count+"枚 確認済み"));
      return tile;
    }));
    $("best-total").textContent=totals.bestCovered?money(totals.best):"―";
    $("best-coverage").textContent=totals.bestCovered+"/"+totals.count+"枚";
  }
  function buyURL(store,row){
    if(store.id==="rush"){
      const url=new URL(store.url);
      url.searchParams.set("name",row.name);
      if(row.number)url.searchParams.set("model_number",row.number);
      return url.href;
    }
    if(store.id==="hare"){
      return "https://www.hare2buy.com/product-list?keyword="+encodeURIComponent([row.name,row.setCode,row.number.split("/")[0]].filter(Boolean).join(" "));
    }
    if(store.id==="surugaya"){
      const url=new URL(store.url);
      url.searchParams.set("search_word",["ポケモンカード",row.name,row.number,row.setCode].filter(Boolean).join(" "));
      return url.href;
    }
    return store.url;
  }
  function resolveRushNumber(link,row){
    if(!row.setCode||!/^\d{1,5}[A-Za-z]?$/.test(row.number)||!window.CARD_CORPUS)return;
    let lookup;
    function resolve(){
      if(!lookup)lookup=CARD_CORPUS.findJapanesePrint(row.name,row.setCode,row.number).then(match=>{
        const printed=match?.card.number?.printed;
        if(printed){const url=new URL(link.href);url.searchParams.set("model_number",printed);link.href=url.href;}
      }).catch(()=>{});
      return lookup;
    }
    link.addEventListener("pointerenter",resolve,{once:true});
    link.addEventListener("focus",resolve,{once:true});
    link.addEventListener("click",event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      const tab=window.open("","_blank");
      if(tab)tab.opener=null;
      resolve().then(()=>{if(tab&&!tab.closed)tab.location.replace(link.href);else if(!tab)location.assign(link.href);});
    });
  }
  function priceHint(row,store){
    const quote=row.prices[store.id];
    if(!quote)return t("未確認");
    if(quote.source==="reference")return quote.date?"登録価格 · "+quote.date:"登録価格";
    return "手入力";
  }
  function markBest(row,article){
    const known=Object.values(row.prices).map(quote=>quote.value);
    const best=known.length?Math.max(...known):null;
    for(const field of article.querySelectorAll(".price-field")){
      const value=row.prices[field.querySelector("input").dataset.store]?.value;
      field.classList.toggle("best-price",best!==null&&value===best);
    }
  }
  function updateReferenceCells(row){
    const article=[...$("cards").children].find(el=>el.dataset.cardId===row.id);
    if(!article)return;
    for(const store of state.stores){
      const input=[...article.querySelectorAll("input[data-store]")].find(el=>el.dataset.store===store.id);
      if(input&&document.activeElement!==input)input.value=row.prices[store.id]?.value??"";
      const hint=[...article.querySelectorAll("[data-hint]")].find(el=>el.dataset.hint===store.id);
      if(hint)hint.textContent=priceHint(row,store);
    }
    markBest(row,article);
  }
  async function fillReference(row){
    if(pending.has(row.id)||!window.MARKET)return;
    pending.add(row.id);
    try{
      const quotes=await MARKET.getCardMarketPrices(row.id);
      const current=state.entries.find(r=>r.id===row.id);
      if(!current)return;
      for(const store of state.stores){
        if(current.prices[store.id])continue;
        const quote=quotes.find(q=>q.source_name===store.name&&q.price_type==="buy");
        const value=M.validPrice(quote?.price);
        if(value!==null)current.prices[store.id]={value,source:"reference",date:quote.observed_at?.slice(0,10)||""};
      }
      save();updateReferenceCells(current);summary();
    }catch{/* An unavailable reference price leaves the user's memo intact. */}
    finally{pending.delete(row.id);}
  }
  function cardRow(row){
    const article=node("article",undefined,"memo-card");article.dataset.cardId=row.id;
    const head=node("div",undefined,"memo-card-head");
    const info=node("div");
    const name=node("a",row.name);name.href="card.html?v=market-6&id="+encodeURIComponent(row.id);
    info.append(name,node("small",[row.setCode,row.number,row.rarity,row.setName].filter(Boolean).join(" · ")));
    const qty=node("input");qty.type="number";qty.min="1";qty.max="999";qty.inputMode="numeric";qty.value=row.quantity;
    qty.addEventListener("change",()=>{row.quantity=Math.max(1,Math.min(999,Math.floor(Number(qty.value)||1)));qty.value=row.quantity;save();summary();});
    head.append(thumbnail(row),info,label("枚数",qty));
    const prices=node("div",undefined,"price-grid");
    for(const store of state.stores){
      const field=node("div",undefined,"price-field");
      const title=node("div",undefined,"price-title");
      title.append(node("span",store.name));
      const url=buyURL(store,row);
      if(url){
        const link=node("a","買取表 ↗");link.href=url;link.target="_blank";link.rel="noopener noreferrer";if(store.id==="rush")resolveRushNumber(link,row);title.append(link);
      }
      const input=node("input");input.type="number";input.min="0";input.max="1000000000";input.step="1";input.inputMode="numeric";
      input.placeholder=t("未確認");input.dataset.store=store.id;input.value=row.prices[store.id]?.value??"";
      input.setAttribute("aria-label",row.name+" "+store.name+" 買取単価（円）");
      const hint=node("small",priceHint(row,store));hint.dataset.hint=store.id;
      input.addEventListener("input",()=>{
        const value=M.validPrice(input.value);
        if(value===null)delete row.prices[store.id];else row.prices[store.id]={value,source:"manual",date:new Date().toISOString().slice(0,10)};
        hint.textContent=priceHint(row,store);save();summary();markBest(row,article);
      });
      field.append(title,input,hint);prices.append(field);
    }
    const notes=node("input");notes.type="text";notes.maxLength=500;notes.placeholder=t("状態や傷など（任意）");notes.value=row.notes;
    notes.addEventListener("input",()=>{row.notes=notes.value;save();});
    const foot=node("div",undefined,"memo-card-foot");
    foot.append(label(t("メモ"),notes),button(t("削除"),()=>{if(!confirm(ui(row.name+" をメモから削除しますか？","Remove "+row.name+" from the sell list?")))return;state.entries=state.entries.filter(r=>r.id!==row.id);save();render();},"quiet"));
    article.append(head,prices,foot);
    markBest(row,article);
    return article;
  }
  function render(){
    $("cards").replaceChildren(...state.entries.map(cardRow));
    $("empty").hidden=state.entries.length!==0;
    $("export").disabled=!state.entries.length;
    $("store-count").textContent=state.stores.length+"店舗";
    $("stores").replaceChildren(...state.stores.map(store=>{
      const row=node("div",undefined,"store-row");row.append(node("span",store.name));
      if(store.id.startsWith("custom-"))row.append(button(t("削除"),()=>{
        if(!confirm(ui(store.name+" の記録済み価格も削除しますか？","Remove "+store.name+" and its recorded prices?")))return;
        state.stores=state.stores.filter(s=>s.id!==store.id);state.entries.forEach(r=>delete r.prices[store.id]);save();render();
      },"quiet"));
      return row;
    }));
    summary();
  }
  function addCard(card){
    let row=state.entries.find(r=>r.id===card.id);
    if(row){row.quantity=Math.min(999,row.quantity+1);}
    else{
      row={id:card.id,name:card.name,number:card.number,setName:card.set.name,setCode:card.set.code,rarity:card.rarity,image:card.image,quantity:1,notes:"",prices:{}};
      state.entries.push(row);
    }
    save();render();fillReference(row);
    const message=card.name+" を追加しました（"+row.quantity+"枚）。";
    if($("card-picker").open){
      addedThisSession++;
      $("picker-added").textContent=addedThisSession+ui("枚追加"," cards added");
      $("find-status").textContent=message;
      updateCandidateQuantity(card.id,row.quantity);
    }else{
      $("save-status").textContent=message;
    }
  }
  function showCandidates(cards){
    matches=cards;shown=0;$("results").replaceChildren();appendCandidates();
    $("picker-results").scrollTop=0;
    if(cards.length){
      $("search-options").open=false;
      $("photo-options").open=false;
    }
  }
  function updateCandidateQuantity(id,quantity){
    for(const el of $("results").querySelectorAll("[data-candidate-id]")){
      if(el.dataset.candidateId===id)el.textContent=quantity+"枚登録済";
    }
  }
  function appendCandidates(){
    for(const card of matches.slice(shown,shown+20)){
      const row=node("div",undefined,"candidate");
      const info=node("div");
      info.append(node("strong",card.name),node("small",[card.set.code,card.number,card.rarity,card.set.name].filter(Boolean).join(" · ")));
      const quantity=node("small",undefined,"candidate-count");quantity.dataset.candidateId=card.id;
      const registered=state.entries.find(entry=>entry.id===card.id);
      quantity.textContent=registered?registered.quantity+"枚登録済":"";
      info.append(quantity);
      row.append(thumbnail(card),info,button(t("追加"),()=>addCard(card),"primary"));
      $("results").append(row);
    }
    shown=Math.min(matches.length,shown+20);
    $("more-results").hidden=shown>=matches.length;
  }
  $("more-results").addEventListener("click",appendCandidates);
  const picker=$("card-picker");
  $("open-picker").addEventListener("click",()=>{
    addedThisSession=0;
    for(const el of $("results").querySelectorAll("[data-candidate-id]")){
      const entry=state.entries.find(row=>row.id===el.dataset.candidateId);
      el.textContent=entry?entry.quantity+"枚登録済":"";
    }
    $("picker-added").textContent=t("0枚追加");
    if(!matches.length)$("search-options").open=true;
    picker.showModal();
  });
  $("close-picker").addEventListener("click",()=>picker.close());
  picker.addEventListener("keydown",event=>{
    if(event.key!=="Escape")return;
    event.stopPropagation();
    event.preventDefault();
    picker.close();
  });
  picker.addEventListener("close",()=>{
    if(addedThisSession)$("save-status").textContent=addedThisSession+"枚追加しました。このブラウザに保存済みです。";
  });
  function updatePackOptions(){
    const select=$("pack-query"),previous=select.value,query=$("pack-filter").value.trim();
    const matching=M.findSets(packSets,query);
    const all=node("option",query?"一致したパックすべて（"+matching.length+"件）":"すべてのパック");all.value="";
    select.replaceChildren(all);
    const groups=new Map();
    for(const set of matching){
      const series=set.series||"その他";
      if(!groups.has(series)){
        const group=node("optgroup");group.label=series;groups.set(series,group);select.append(group);
      }
      const option=node("option",[set.code,set.name].filter(Boolean).join(" · "));
      option.value=set.id;groups.get(series).append(option);
    }
    if(matching.some(set=>set.id===previous))select.value=previous;
    else if(query&&matching.length===1)select.value=matching[0].id;
  }
  $("pack-filter").addEventListener("input",updatePackOptions);
  function preparePackList(db){
    if(packSets.length)return;
    packSets=db.sets;updatePackOptions();
    $("pack-filter").disabled=$("pack-query").disabled=false;
  }
  D.load().then(preparePackList).catch(()=>{$("pack-query").options[0].textContent=t("パック一覧を読み込めませんでした");});
  $("find-form").addEventListener("submit",async event=>{
    event.preventDefault();
    const seq=++searchSequence;
    const name=$("name-query").value.trim(),number=$("number-query").value.trim();
    const packQuery=$("pack-filter").value.trim(),packId=$("pack-query").value;
    if(!name&&!number&&!packQuery&&!packId){$("find-status").textContent=t("カード名・型番・パックのいずれかを指定してください。");return;}
    $("find-status").textContent=t("カード図鑑を検索中…");
    try{
      const db=await D.load();
      if(seq!==searchSequence)return;
      preparePackList(db);
      const setIds=packId?[packId]:packQuery?M.findSets(db.sets,packQuery).map(set=>set.id):null;
      const cards=M.search(db.cards,name,number,setIds);
      const selectedPack=packId?packSets.find(set=>set.id===packId):null;
      const description=[name,number,selectedPack?.name||packQuery].filter(Boolean).join(" · ");
      $("search-summary").textContent=t("検索条件を変更")+(description?"（"+description+"）":"");
      showCandidates(cards);
      $("find-status").textContent=cards.length+ui("件の候補。カードを確認して追加してください。"," matches. Check each card before adding it.");
    }catch{$("find-status").textContent=t("カード図鑑を読み込めませんでした。もう一度お試しください。");}
  });
  function loadOCR(){
    if(window.Tesseract)return Promise.resolve(window.Tesseract);
    if(ocrLoading)return ocrLoading;
    ocrLoading=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";
      script.crossOrigin="anonymous";
      script.integrity="sha384-r1ru3tcf6FhnCFR4B7pIFG+BhFF9LlFtz/P1y4pblWn3AGs9y3lBx5SKLNf4+rED";
      script.onload=()=>resolve(window.Tesseract);
      script.onerror=()=>{script.remove();ocrLoading=null;reject(new Error("OCR load failed"));};
      document.head.append(script);
    });
    return ocrLoading;
  }
  async function readPhoto(worker,file,layout){
    // A cropped title/collector-number strip makes small print easier to read.
    const bitmap=await createImageBitmap(file);
    try{
      const ratio=bitmap.width/bitmap.height;
      const [columns,rows]=layout==="auto"
        ? [ratio>=1.2?Math.min(3,Math.max(2,Math.round(ratio/0.72))):1,1]
        : layout.split("x").map(Number);
      const texts=[];
      for(let row=0;row<rows;row++){
        for(let col=0;col<columns;col++){
          const width=bitmap.width/columns,height=bitmap.height/rows;
          const x=col*width,y=row*height;
          const crop=(left,top,w,h,scale)=>{
            const canvas=document.createElement("canvas");
            canvas.width=Math.round(width*w*scale);
            canvas.height=Math.round(height*h*scale);
            canvas.getContext("2d").drawImage(bitmap,x+width*left,y+height*top,width*w,height*h,0,0,canvas.width,canvas.height);
            return canvas;
          };
          const full=crop(0,0,1,1,Math.min(2,1300/width));
          await worker.setParameters({tessedit_pageseg_mode:"6"});
          const {data}=await worker.recognize(full);
          await worker.setParameters({tessedit_pageseg_mode:"7"});
          const titleResult=await worker.recognize(crop(0.166,0.038,0.34,0.067,3));
          const numberResult=await worker.recognize(crop(0.14,0.925,0.175,0.029,3));
          await worker.setParameters({tessedit_pageseg_mode:"11"});
          texts.push({text:data.text+"\n"+titleResult.data.text+"\n"+numberResult.data.text,title:titleResult.data.text});
        }
      }
      return texts;
    }finally{bitmap.close();}
  }
  async function scan(files){
    if(scanning||!files.length)return;
    scanning=true;
    for(const url of photoURLs)URL.revokeObjectURL(url);
    photoURLs=files.map(file=>URL.createObjectURL(file));
    $("photo-images").replaceChildren(...photoURLs.map(url=>{
      const img=node("img");img.src=url;img.alt="撮影したカード";return img;
    }));
    $("photo-preview").hidden=false;
    const seq=++searchSequence;
    $("camera").disabled=$("photos").disabled=$("photo-layout").disabled=true;
    let worker;
    try{
      $("find-status").textContent=t("文字読み取りの準備中…（初回は時間がかかります）");
      const [ocr,db]=await Promise.all([loadOCR(),D.load()]);
      worker=await ocr.createWorker(["jpn","eng"],1,{logger:m=>{
        if(seq===searchSequence&&m.status==="recognizing text")$("find-status").textContent="画像を読み取り中 "+Math.round(m.progress*100)+"%";
      }});
      await worker.setParameters({tessedit_pageseg_mode:"11"});
      const groups=[];
      for(const file of files){
        const texts=await readPhoto(worker,file,$("photo-layout").value);
        const photoGroups=texts.map(text=>M.photoCandidates(db.cards,text.text,text.title).slice(0,60));
        groups.push(...photoGroups);
        if(photoGroups.every(cards=>!cards.length) || texts.length>1){
          await worker.setParameters({tessedit_pageseg_mode:"6"});
          const {data}=await worker.recognize(file);
          groups.push(M.photoCandidates(db.cards,data.text).slice(0,60));
          await worker.setParameters({tessedit_pageseg_mode:"11"});
        }
      }
      const candidates=new Map();
      const max=Math.max(0,...groups.map(cards=>cards.length));
      for(let i=0;i<max;i++)for(const cards of groups){
        const card=cards[i];
        if(card&&!candidates.has(card.id))candidates.set(card.id,card);
      }
      if(seq!==searchSequence)return;
      showCandidates([...candidates.values()]);
      if(!candidates.size){$("photo-options").open=true;$("photo-preview").open=true;}
      $("find-status").textContent=candidates.size?candidates.size+"件の候補。違うカードが混ざる場合があります。写真と見比べて追加してください。":t("候補を特定できませんでした。カード名や型番で検索してください。");
    }catch{
      if(seq===searchSequence){$("photo-options").open=true;$("photo-preview").open=true;$("find-status").textContent=t("写真を読み取れませんでした。カード名・型番で検索できます。");}
    }finally{
      if(worker)await worker.terminate().catch(()=>{});
      scanning=false;$("camera").disabled=$("photos").disabled=$("photo-layout").disabled=false;
    }
  }
  for(const id of ["camera","photos"]){
    $(id).addEventListener("change",event=>{const files=[...event.target.files];event.target.value="";scan(files);});
  }
  $("store-form").addEventListener("submit",event=>{
    event.preventDefault();
    const name=$("store-name").value.trim(),raw=$("store-url").value.trim(),url=M.safeUrl(raw);
    if(!name||state.stores.some(s=>s.name===name)){alert("別の店舗名を入力してください。");return;}
    if(raw&&!url){alert("https:// から始まるURLを入力してください。");return;}
    state.stores.push({id:"custom-"+crypto.randomUUID(),name,url});save();render();event.target.reset();
    $("store-status").textContent=name+" を追加しました。";
  });
  $("export").addEventListener("click",()=>{
    const url=URL.createObjectURL(new Blob([M.csv(state)],{type:"text/csv;charset=utf-8"}));
    const a=node("a");a.href=url;a.download="ryotei-buyback.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  window.addEventListener("storage",event=>{
    if(event.key!==KEY)return;
    try{state=M.clean(JSON.parse(event.newValue));render();}catch{}
  });
  render();
  for(const id of ["find-submit","store-submit","camera","photos","open-picker"])$(id).disabled=false;
  $("find-status").textContent="";
  const addId=new URLSearchParams(location.search).get("add");
  if(addId)D.load().then(db=>{
    const card=db.byId.get(addId);
    if(card){addCard(card);const url=new URL(location.href);url.searchParams.delete("add");history.replaceState(null,"",url);}
    else $("find-status").textContent=t("カードを見つけられませんでした。検索から追加してください。");
  }).catch(()=>{$("find-status").textContent=t("カード図鑑を読み込めませんでした。");});
})();
