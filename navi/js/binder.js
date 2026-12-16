(function(root){
  "use strict";
  const GRID = {4:[2,2], 9:[3,3], 12:[4,3]};

  function el(tag,className,text){
    const node = document.createElement(tag);
    if(className) node.className = className;
    if(text != null) node.textContent = text;
    return node;
  }

  function create(host, hooks){
    const state = {cards:[], pockets:9, spread:false, allowSpread:true, view:0, cursor:0,
      mode:"dex", animate:true, flipping:null, tabs:[], cover:null};
    const binder = el("div","binder");
    const pages = el("div","binder-pages");
    const rings = el("div","binder-rings");
    for(let i=0;i<7;i++) rings.append(el("i"));
    const tabs = el("div","binder-tabs");
    tabs.setAttribute("role","tablist");
    binder.append(pages,tabs);
    host.append(binder);
    let sheets = [];
    let heldIndex = null;

    const per = () => state.pockets;
    const pageCount = () => Math.max(1, Math.ceil(state.cards.length / per()));
    const sheetCount = () => state.spread ? 2 : 1;
    const viewCount = () => Math.ceil(pageCount() / sheetCount());
    const firstPage = view => view * sheetCount();

    function layout(){
      const [cols,rows] = GRID[state.pockets];
      // leave room on both sides for the stacked page edges
      const width = host.clientWidth - 24, height = host.clientHeight;
      const narrow = width < 640;
      // spread only when the two-page cards stay close to the single-page size
      const fit = n => Math.min((width - (state.tabs.length && !narrow ? 34 : 0) - (n > 1 ? 34 : 18) - n * ((narrow ? 20 : 32) + (narrow ? 6 : 9) * (cols - 1)) - 8) / (n * cols),
        (height - (state.tabs.length && narrow ? 34 : 0) - (narrow ? 20 : 32) - (narrow ? 6 : 9) * (rows - 1) - 28) * 63 / (88 * rows));
      state.spread = state.allowSpread && width >= 640 && fit(2) >= fit(1) * 0.8;
      const tabsSize = state.tabs.length ? (narrow ? 0 : 34) : 0;
      const tabsTop = state.tabs.length && narrow ? 34 : 0;
      const ring = state.spread ? 34 : 18;
      const pad = narrow ? 10 : 16;
      const gap = narrow ? 6 : (state.pockets === 4 ? 14 : 9);
      const footer = 20;
      const n = sheetCount();
      const byWidth = (width - tabsSize - ring - n * (pad * 2 + gap * (cols - 1)) - 8) / (n * cols);
      const byHeight = (height - tabsTop - pad * 2 - gap * (rows - 1) - footer - 8) * 63 / (88 * rows);
      const pw = Math.max(40, Math.floor(Math.min(byWidth, byHeight)));
      state.pw = pw;
      binder.style.setProperty("--pw", pw + "px");
      binder.style.setProperty("--ph", Math.round(pw * 88 / 63) + "px");
      binder.style.setProperty("--gap", gap + "px");
      // phones: cards are bound by width, so spread the spare height into the rows (a taller refill page)
      const ph = Math.round(pw * 88 / 63);
      const spare = height - tabsTop - pad * 2 - footer - 8 - rows * ph - gap * (rows - 1);
      const extra = narrow && !state.spread && spare > 0 ? Math.floor(Math.min(spare * .6 / Math.max(1, rows - 1), 24)) : 0;
      binder.style.setProperty("--gap-y", gap + extra + "px");
      binder.style.setProperty("--pad-y", (narrow && spare > 0 ? Math.floor(Math.min(Math.max(0, spare - extra * (rows - 1)) / 2 - 2, 34)) : 0) + "px");
      binder.style.setProperty("--pad", pad + "px");
      binder.style.setProperty("--cols", cols);
      binder.style.setProperty("--ringw", ring + "px");
      binder.classList.toggle("is-spread", state.spread);
      binder.classList.toggle("tabs-top", Boolean(tabsTop));
      state.view = Math.min(state.view, viewCount() - 1);
    }

    function pocket(card,index){
      if(!card){
        const empty = el("div","pocket is-empty");
        empty.append(el("span","sleeve"));
        return empty;
      }
      const button = el("button","pocket");
      button.type = "button";
      button.dataset.index = index;
      button.classList.toggle("is-held",index === heldIndex);
      if(card.image){
        const img = el("img","card-img");
        img.alt = "";
        img.decoding = "async";
        img.referrerPolicy = "no-referrer";
        img.draggable = false;
        img.addEventListener("error",() => img.replaceWith(placeholder(card)),{once:true});
        img.src = root.RN_DATA.thumb(card, state.pw || 120);
        button.append(img);
      }else button.append(placeholder(card));
      button.append(el("span","sleeve"));
      updatePocketMarks(button,card);
      if(index === state.cursor) button.classList.add("is-cursor");
      return button;
    }

    function updatePocketMarks(button,card){
      const owned = root.RN_STORE.owned(card.id);
      const missing = state.mode === "collection" && !owned;
      button.classList.toggle("is-missing",missing);
      button.setAttribute("aria-label", card.name + " " + card.set.name + " " + card.number + (missing ? " · " + root.RN_I18N.text("未所持") : ""));
      button.querySelectorAll(".missing-no,.own-badge,.fav-badge").forEach(mark => mark.remove());
      if(missing) button.append(el("span","missing-no",card.number || "?"));
      if(state.mode === "collection" && owned) button.append(el("span","own-badge","×" + owned));
      if(root.RN_STORE.isFav(card.id)) button.append(el("span","fav-badge","★"));
    }

    function placeholder(card){
      const box = el("span","card-img card-placeholder");
      box.append(el("b","",card.name), el("small","",card.number));
      return box;
    }

    function buildSheet(pageIndex){
      const sheet = el("div","sheet");
      const grid = el("div","pockets");
      const start = pageIndex * per();
      for(let i=0;i<per();i++){
        const index = start + i;
        grid.append(pocket(state.cards[index], index));
      }
      sheet.append(grid, el("span","page-no", pageIndex < pageCount() ? "P." + (pageIndex + 1) : ""));
      return sheet;
    }

    function renderTabs(){
      tabs.replaceChildren(...state.tabs.map(tab => {
        const button = el("button","binder-tab" + (tab.active ? " is-active" : ""), tab.label);
        button.type = "button";
        button.setAttribute("role","tab");
        button.setAttribute("aria-selected",String(Boolean(tab.active)));
        button.title = tab.title || tab.label;
        button.style.setProperty("--tab-color", tab.color || "");
        button.addEventListener("click",() => tab.onSelect());
        return button;
      }));
      tabs.hidden = !state.tabs.length;
    }

    function render(keep = []){
      layout();
      const first = firstPage(state.view);
      sheets = [];
      for(let i=0;i<sheetCount();i++) sheets.push(buildSheet(first + i));
      sheets.forEach((sheet,i) => sheet.classList.add(state.spread ? (i ? "sheet-right" : "sheet-left") : "sheet-single"));
      // page edges under the refill: read pages pile up on the left, unread ones on the right
      const total = pageCount(), shown = Math.min(total, first + sheetCount());
      const pile = n => n <= 0 ? 0 : Math.min(7, 1 + Math.round(Math.sqrt(n) * 1.3));
      if(state.spread){
        sheets[0].style.setProperty("--stack", pile(first));
        sheets[1].style.setProperty("--stack", pile(total - shown));
      }else sheets[0].style.setProperty("--stack", pile(total - shown));
      // keep: old sheets stay attached so the flip reuses their already painted images.
      pages.replaceChildren(...(state.spread ? [sheets[0],rings,sheets[1]] : [rings,sheets[0]]), ...keep);
      if(state.cover) pages.append(state.cover);
      hooks.onPage?.(info());
      clearTimeout(prefetchTimer);
      prefetchTimer = setTimeout(prefetch, 350);
    }

    // Warm only the neighbouring spread so a flip never shows empty pockets.
    let prefetchTimer = 0;
    const warmed = new Set();
    function prefetch(){
      const span = per() * sheetCount();
      const start = firstPage(state.view) * per();
      [start + span, start - span].forEach(from => {
        state.cards.slice(Math.max(0, from), Math.max(0, from + span)).forEach(card => {
          const src = card.image && root.RN_DATA.thumb(card, state.pw || 120);
          if(!src || warmed.has(src)) return;
          warmed.add(src);
          const img = new Image();
          img.referrerPolicy = "no-referrer";
          img.src = src;
        });
      });
    }

    function eager(node){
      node.querySelectorAll("img").forEach(img => { img.loading = "eager"; });
      return node;
    }

    function info(){
      const first = firstPage(state.view);
      const last = Math.min(pageCount(), first + sheetCount());
      return {view:state.view, views:viewCount(), first:first + 1, last, pages:pageCount(), total:state.cards.length};
    }

    function finishFlip(){
      if(!state.flipping) return;
      state.flipping.forEach(node => node.remove());
      state.flipping = null;
    }

    function overlay(source, target){
      const node = source;
      node.classList.remove("flip-hold");
      node.classList.add("flip-copy");
      node.style.left = target.offsetLeft + "px";
      node.style.top = target.offsetTop + "px";
      node.style.width = target.offsetWidth + "px";
      node.style.height = target.offsetHeight + "px";
      return node;
    }

    function leaf(target, front, back, origin){
      const node = el("div","leaf");
      node.style.left = target.offsetLeft + "px";
      node.style.top = target.offsetTop + "px";
      node.style.width = target.offsetWidth + "px";
      node.style.height = target.offsetHeight + "px";
      node.style.transformOrigin = origin + " center";
      const faceFront = el("div","leaf-face leaf-front");
      faceFront.append(front, el("div","leaf-gloss"));
      node.append(faceFront);
      if(back){
        const faceBack = el("div","leaf-face leaf-back");
        faceBack.append(back, el("div","leaf-gloss"));
        node.append(faceBack);
      }
      node.append(el("div","leaf-shade"));
      return node;
    }

    function strip(sheet, reuse){
      const copy = reuse ? sheet : eager(sheet.cloneNode(true));
      copy.classList.remove("flip-hold");
      copy.classList.add("sheet-copy");
      return copy;
    }

    function go(view, opts = {}){
      view = Math.max(0, Math.min(viewCount() - 1, view));
      if(view === state.view && !opts.force) return false;
      finishFlip();
      const dir = view > state.view ? 1 : -1;
      const old = sheets.slice();
      state.view = view;
      if(opts.cursor != null) state.cursor = opts.cursor;
      else clampCursor(dir);
      if(!state.animate || opts.instant || !old.length){
        render();
        return true;
      }
      old.forEach(node => node.classList.add("flip-hold"));
      render(old);
      hooks.onFlip?.();
      const nodes = old.slice();
      const duration = 520;
      // the turning page lifts off and bends a little on the way over
      const frames = (from,to) => {
        const s = Math.sign(to - from), mid = (from + to) / 2;
        return [
          {transform:"rotateY("+from+"deg)"},
          {offset:.22, transform:"translateZ(26px) rotateY("+(from + s*38)+"deg) skewY("+(-s*5)+"deg) scaleX(.97)"},
          {offset:.5, transform:"translateZ(46px) rotateY("+mid+"deg) skewY(0deg) scaleX(.94)"},
          {offset:.78, transform:"translateZ(26px) rotateY("+(to - s*38)+"deg) skewY("+(s*5)+"deg) scaleX(.97)"},
          {transform:"rotateY("+to+"deg)"},
        ];
      };
      const timing = {duration, easing:"cubic-bezier(.45,.05,.3,1)", fill:"forwards"};
      if(state.spread){
        const from = dir > 0 ? 1 : 0, to = 1 - from;
        const start = sheets[from], destination = sheets[to];
        // Rotating around the middle of the rings makes the back land on the opposite page.
        const hinge = rings.offsetLeft + rings.offsetWidth / 2 - start.offsetLeft;
        const under = overlay(old[to],destination);
        const turning = leaf(start, strip(old[from], true), strip(destination), hinge + "px");
        nodes.push(under,turning);
        pages.append(under,turning);
        turning.animate(frames(0,-180 * dir),timing);
      }else{
        const target = sheets[0];
        const flat = {transform:"rotateY(0deg)",opacity:1};
        const lifted = {transform:"translateZ(24px) rotateY(-45deg) skewY(5deg) scaleX(.96)",opacity:1};
        const folded = {transform:"translateZ(10px) rotateY(-88deg)",opacity:0};
        if(dir > 0){
          const turning = leaf(target, strip(old[0], true), null, "left");
          nodes.push(turning);
          pages.append(turning);
          turning.animate([flat,{...lifted,offset:.45},folded],timing);
        }else{
          const under = overlay(old[0],target);
          const turning = leaf(target, strip(target), null, "left");
          nodes.push(under,turning);
          pages.append(under,turning);
          turning.animate([folded,{...lifted,offset:.55},flat],timing);
        }
      }
      nodes.forEach(node => {
        node.querySelector(".leaf-shade")?.animate([{opacity:0},{opacity:.5},{opacity:0}],{duration,easing:"ease-in-out"});
        // a gloss band sweeps over the vinyl as it bends
        node.querySelectorAll(".leaf-gloss").forEach(g => g.animate(
          [{transform:"translateX(-120%)",opacity:0},{opacity:.9,offset:.4},{transform:"translateX(120%)",opacity:0}],{duration,easing:"ease-in-out"}));
      });
      // the page underneath gets a moving shadow from the lifted leaf
      if(state.spread){
        const target = dir > 0 ? sheets[1] : sheets[0];
        const shadow = el("div","flip-shadow");
        shadow.style.left = target.offsetLeft + "px"; shadow.style.top = target.offsetTop + "px";
        shadow.style.width = target.offsetWidth + "px"; shadow.style.height = target.offsetHeight + "px";
        shadow.style.setProperty("--dir", dir > 0 ? "270deg" : "90deg");
        pages.append(shadow);
        nodes.push(shadow);
        shadow.animate([{opacity:.85},{opacity:0}],{duration:duration*.55,easing:"ease-in",fill:"forwards"});
      }
      state.flipping = nodes;
      setTimeout(() => { if(state.flipping === nodes) finishFlip(); }, duration + 30);
      return true;
    }

    function clampCursor(dir){
      const first = firstPage(state.view) * per();
      const last = Math.min(state.cards.length, (firstPage(state.view) + sheetCount()) * per()) - 1;
      if(state.cursor < first || state.cursor > last) state.cursor = dir > 0 ? first : Math.max(first,last);
    }

    function livePocket(index){
      return sheets.map(sheet => sheet.querySelector('.pocket[data-index="'+index+'"]')).find(Boolean) || null;
    }

    function setHeldIndex(index){
      livePocket(heldIndex)?.classList.remove("is-held");
      heldIndex = index;
      livePocket(index)?.classList.add("is-held");
    }

    function paintCursor(){
      pages.querySelectorAll(".pocket.is-cursor").forEach(node => node.classList.remove("is-cursor"));
      const node = livePocket(state.cursor);
      node?.classList.add("is-cursor");
      return node;
    }

    function moveCursor(dx,dy){
      if(!state.cards.length) return;
      const [cols,rows] = GRID[state.pockets];
      const local = state.cursor - firstPage(state.view) * per();
      const side = Math.floor(local / per());
      const inPage = local % per();
      let x = side * cols + (inPage % cols);
      let y = Math.floor(inPage / cols);
      const totalCols = cols * sheetCount();
      x += dx;
      y = Math.max(0, Math.min(rows - 1, y + dy));
      let view = state.view;
      if(x < 0){ if(view === 0) return; view -= 1; x = totalCols - 1; }
      else if(x >= totalCols){ if(view >= viewCount() - 1) return; view += 1; x = 0; }
      const target = Math.min(state.cards.length - 1,
        (firstPage(view) + Math.floor(x / cols)) * per() + y * cols + (x % cols));
      if(view !== state.view) go(view,{cursor:target});
      else { state.cursor = target; paintCursor(); }
      hooks.onCursor?.();
    }

    function showIndex(index, instant){
      const view = Math.floor(Math.floor(index / per()) / sheetCount());
      state.cursor = index;
      if(view !== state.view) go(view,{cursor:index, instant});
      else paintCursor();
    }

    let swipe = null, suppressClick = false;
    pages.addEventListener("pointerdown",event => {
      if(event.pointerType === "mouse" && event.button !== 0) return;
      swipe = {x:event.clientX, y:event.clientY, t:Date.now()};
    });
    pages.addEventListener("pointerup",event => {
      if(!swipe) return;
      const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
      swipe = null;
      if(Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3){
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 50);
        if(state.cover){ if(dx < 0) hooks.onCoverOpen?.(); return; }
        go(state.view + (dx < 0 ? 1 : -1));
      }
    });
    pages.addEventListener("pointercancel",() => { swipe = null; });
    pages.addEventListener("click",event => {
      if(suppressClick){ event.stopPropagation(); event.preventDefault(); return; }
      const button = event.target.closest(".pocket[data-index]");
      if(!button || button.closest(".flip-copy,.leaf")) return;
      const index = Number(button.dataset.index);
      state.cursor = index;
      paintCursor();
      hooks.onOpen?.(state.cards[index], index, button);
    },true);

    function setCover(cover){
      state.cover?.remove();
      state.cover = cover || null;
      if(cover) pages.append(cover);
    }

    function openCover(){
      const cover = state.cover;
      if(!cover) return;
      state.cover = null;
      if(!state.animate){ cover.remove(); return; }
      cover.inert = true;
      cover.style.transformOrigin = "left center";
      const duration = 540;
      const opening = cover.animate([
        {transform:"rotateY(0deg)",opacity:1},
        {offset:.55,transform:"rotateY(-58deg)",opacity:1},
        {transform:"rotateY(-88deg)",opacity:0},
      ], {duration,easing:"cubic-bezier(.4,0,.25,1)",fill:"forwards"});
      for(const node of [...sheets,rings]){
        if(node.isConnected) node.animate([{opacity:.45},{opacity:1}],{duration,easing:"ease-out"});
      }
      root.RN_DONE(opening).then(() => cover.remove());
    }

    const resize = new ResizeObserver(() => {
      if(!host.clientWidth) return;
      const before = state.spread;
      layout();
      if(before !== state.spread) render();
    });
    resize.observe(host);

    return {
      state, binder,
      setCards(cards, opts = {}){
        state.cards = cards;
        heldIndex = null;
        state.mode = opts.mode || "dex";
        state.tabs = opts.tabs || [];
        state.view = 0;
        state.cursor = 0;
        renderTabs();
        setCover(opts.cover);
        render();
      },
      setTabs(list){ state.tabs = list; renderTabs(); render(); },
      setPockets(n){
        const keep = state.cursor;
        state.pockets = GRID[n] ? n : 9;
        layout();
        state.view = Math.floor(Math.floor(keep / per()) / sheetCount());
        state.cursor = keep;
        render();
      },
      setAnimate(value){ state.animate = value; },
      setSpread(value){ state.allowSpread = value; render(); },
      refresh: render,
      refreshMarks(){
        for(const sheet of sheets){
          for(const button of sheet.querySelectorAll(".pocket[data-index]")){
            updatePocketMarks(button,state.cards[Number(button.dataset.index)]);
          }
        }
      },
      go, next: () => go(state.view + 1), prev: () => go(state.view - 1),
      goPage(page){ return go(Math.floor((page - 1) / sheetCount())); },
      moveCursor, showIndex, info, openCover, setHeldIndex,
      hasCover: () => Boolean(state.cover),
      cursorCard: () => state.cards[state.cursor],
      pocketFor: livePocket,
      openCursor(){
        const node = paintCursor();
        if(node && state.cards[state.cursor]) hooks.onOpen?.(state.cards[state.cursor], state.cursor, node);
      },
    };
  }

  root.RN_BINDER = {create, GRID};
})(window);
