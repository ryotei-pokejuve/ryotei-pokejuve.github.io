(function(){
  "use strict";

  // Draws the current deck as one picture (card images with counts) to save or share.
  // Card images come from hosts that allow canvas use (CORS). Images that cannot be drawn
  // (for example pokemon-card.com) become a plain card tile with the card name.
  const ui = window.RN_LANG.text;
  const byId = id => document.getElementById(id);
  const makeButton = byId("deck-share-make");
  const saveButton = byId("deck-share-save");
  const shareButton = byId("deck-share-send");
  const preview = byId("deck-share-preview");
  const status = byId("deck-share-status");
  const CARD_W = 180, CARD_H = 251, GAP = 12, PAD = 28, HEAD = 96, FOOT = 44;
  let deck = null, blob = null, building = 0;

  function columns(count){
    return count <= 12 ? 6 : count <= 21 ? 7 : 8;
  }

  // pokemon-card.com refuses canvas use. The same printing is usually on scrydex (which allows it),
  // named by the set folder and number; scrydex answers a missing card with a card back of this exact size.
  const OFFICIAL = /^https:\/\/www\.pokemon-card\.com\/assets\/images\/card_images\/large\/([0-9A-Za-z-]{1,20})\//;
  const SCRYDEX_BACK_BYTES = 368235;
  let blobUrls = [];

  function loadImage(src){
    return new Promise(resolve => {
      if(!src){ resolve(null); return; }
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
      const timer = setTimeout(() => resolve(null), 12000);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); resolve(null); };
      img.src = src;
    });
  }

  async function scrydexImage(card){
    const folder = OFFICIAL.exec(card.image || "")?.[1];
    const number = /^0*(\d{1,4})/.exec(card.number || "")?.[1];
    if(!folder || !number) return null;
    const url = "https://images.scrydex.com/pokemon/" + folder.toLowerCase().replace(/-/g,"") + "_ja-" + number + "/large";
    try{
      const response = await fetch(url,{mode:"cors",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000)});
      if(!response.ok) return null;
      const data = await response.blob();
      if(data.size === SCRYDEX_BACK_BYTES || !data.type.startsWith("image/")) return null;
      const local = URL.createObjectURL(data);
      blobUrls.push(local);
      return loadImage(local);
    }catch{
      return null;
    }
  }

  function cardImage(card){
    return OFFICIAL.test(card.image || "") ? scrydexImage(card) : loadImage(card.image);
  }

  function roundRect(ctx,x,y,w,h,r){
    ctx.beginPath();
    ctx.moveTo(x + r,y);
    ctx.arcTo(x + w,y,x + w,y + h,r);
    ctx.arcTo(x + w,y + h,x,y + h,r);
    ctx.arcTo(x,y + h,x,y,r);
    ctx.arcTo(x,y,x + w,y,r);
    ctx.closePath();
  }

  function wrapText(ctx,text,x,y,maxWidth,lineHeight,maxLines){
    const lines = [];
    let line = "";
    for(const ch of text){
      if(ctx.measureText(line + ch).width > maxWidth && line){
        lines.push(line);
        line = ch;
      }else line += ch;
    }
    if(line) lines.push(line);
    lines.slice(0,maxLines).forEach((part,i) => ctx.fillText(part,x,y + i * lineHeight));
  }

  function drawTile(ctx,card,x,y){
    // a card we may not copy: a plain tile with its name
    roundRect(ctx,x,y,CARD_W,CARD_H,10);
    ctx.fillStyle = "#1d2a33";
    ctx.fill();
    ctx.strokeStyle = "#3b5260";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#e8f1f4";
    ctx.font = "bold 20px sans-serif";
    ctx.textAlign = "center";
    wrapText(ctx,card.name,x + CARD_W / 2,y + 90,CARD_W - 24,26,4);
    ctx.fillStyle = "#8fa6b2";
    ctx.font = "14px sans-serif";
    wrapText(ctx,[card.set,card.number].filter(Boolean).join(" "),x + CARD_W / 2,y + CARD_H - 92,CARD_W - 24,18,2);
    ctx.textAlign = "start";
  }

  function drawCount(ctx,count,x,y){
    const r = 22, cx = x + CARD_W - r - 6, cy = y + CARD_H - r - 6;
    ctx.beginPath();
    ctx.arc(cx,cy,r,0,Math.PI * 2);
    ctx.fillStyle = "rgba(10,20,26,.88)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#2de0c8";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("×" + count,cx,cy + 1);
    ctx.textAlign = "start";
    ctx.textBaseline = "alphabetic";
  }

  async function build(){
    if(!deck || !deck.cards.length) return;
    const run = ++building;
    makeButton.disabled = true;
    saveButton.hidden = shareButton.hidden = true;
    status.textContent = ui("カード画像を読み込み中…","Loading card images…");
    const cards = deck.cards;
    const images = await Promise.all(cards.map(cardImage));
    if(run !== building) return;
    const cols = columns(cards.length);
    const rows = Math.ceil(cards.length / cols);
    const canvas = document.createElement("canvas");
    canvas.width = PAD * 2 + cols * CARD_W + (cols - 1) * GAP;
    canvas.height = HEAD + rows * CARD_H + (rows - 1) * GAP + FOOT + PAD;
    const ctx = canvas.getContext("2d");
    const bg = ctx.createLinearGradient(0,0,0,canvas.height);
    bg.addColorStop(0,"#0f1a20");
    bg.addColorStop(1,"#0a1216");
    ctx.fillStyle = bg;
    ctx.fillRect(0,0,canvas.width,canvas.height);

    const total = cards.reduce((sum,card) => sum + card.count,0);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 36px sans-serif";
    const title = (deck.title || "").trim() || ui("マイデッキ","My deck");
    wrapText(ctx,title,PAD,PAD + 34,canvas.width - PAD * 2 - 160,40,1);
    ctx.fillStyle = "#2de0c8";
    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "end";
    ctx.fillText(ui(total + "枚",total + " cards"),canvas.width - PAD,PAD + 34);
    ctx.textAlign = "start";
    ctx.fillStyle = "#2de0c8";
    ctx.fillRect(PAD,PAD + 52,canvas.width - PAD * 2,3);

    let tainted = 0;
    cards.forEach((card,i) => {
      const x = PAD + (i % cols) * (CARD_W + GAP);
      const y = HEAD + Math.floor(i / cols) * (CARD_H + GAP);
      const img = images[i];
      if(img){
        ctx.save();
        roundRect(ctx,x,y,CARD_W,CARD_H,10);
        ctx.clip();
        ctx.drawImage(img,x,y,CARD_W,CARD_H);
        ctx.restore();
      }else{
        tainted++;
        drawTile(ctx,card,x,y);
      }
      drawCount(ctx,card.count,x,y);
    });

    ctx.fillStyle = "#8fa6b2";
    ctx.font = "18px sans-serif";
    ctx.textAlign = "end";
    ctx.fillText("りょていナビ  ryotei.blog",canvas.width - PAD,canvas.height - PAD + 4);
    ctx.textAlign = "start";

    for(const url of blobUrls) URL.revokeObjectURL(url);
    blobUrls = [];
    canvas.toBlob(result => {
      if(run !== building) return;
      makeButton.disabled = false;
      if(!result){
        status.textContent = ui("画像を作れませんでした。","The picture could not be made.");
        return;
      }
      blob = result;
      if(preview.src) URL.revokeObjectURL(preview.src);
      preview.src = URL.createObjectURL(blob);
      preview.hidden = false;
      saveButton.hidden = false;
      shareButton.hidden = !canShare();
      status.textContent = tainted
        ? ui(tainted + "種類は画像を使えないため、カード名で表示しています。",tainted + " card(s) are shown by name because their image cannot be used.")
        : ui("画像ができました。","The picture is ready.");
    },"image/png");
  }

  function fileName(){
    const title = ((deck?.title || "").trim() || "deck").replace(/[\\/:*?"<>|\s]+/g,"_").slice(0,40);
    return "ryotei-deck-" + title + ".png";
  }

  function canShare(){
    if(!navigator.canShare || !blob) return false;
    try{ return navigator.canShare({files:[new File([blob],fileName(),{type:"image/png"})]}); }
    catch{ return false; }
  }

  makeButton.addEventListener("click",build);
  saveButton.addEventListener("click",() => {
    if(!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName();
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href),2000);
  });
  shareButton.addEventListener("click",async () => {
    if(!blob) return;
    try{
      await navigator.share({files:[new File([blob],fileName(),{type:"image/png"})],
        title:(deck?.title || "").trim() || ui("マイデッキ","My deck")});
    }catch{ /* the user closed the share sheet */ }
  });

  // deck-view.js calls this whenever another deck is shown
  function update(next){
    deck = next;
    building++;
    blob = null;
    preview.hidden = saveButton.hidden = shareButton.hidden = true;
    makeButton.disabled = !next || !next.cards.length;
    makeButton.textContent = ui("デッキを画像にする","Make a deck picture");
    saveButton.textContent = ui("画像を保存","Save picture");
    shareButton.textContent = ui("共有する","Share");
    status.textContent = "";
  }

  window.RYOTEI_DECK_SHARE = {update};
})();
