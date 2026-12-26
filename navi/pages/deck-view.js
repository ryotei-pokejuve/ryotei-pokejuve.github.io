(function(){
  "use strict";
  const data = window.RYOTEI_DECK;
  const ui = window.RN_LANG.text;
  const picker = document.getElementById("deck-picker");
  const status = document.getElementById("deck-view-status");
  const cost = window.RYOTEI_DECK_COST;
  const tool = cost || window.RYOTEI_DECK_PRACTICE;
  const sampleId = "sample-lucario-z";
  let library, sample, fetchingSample, displayedId;
  let activeId = new URLSearchParams(location.search).get("deck");

  async function loadSample(){
    if(fetchingSample) return;
    status.textContent = ui("お試しデッキを読み込み中…","Loading the sample deck…");
    fetchingSample = true;
    try{
      const response = await fetch("samples/lucario-z-sample-deck.csv");
      if(!response.ok) throw new Error("Sample deck unavailable");
      sample = {id:sampleId,deck:data.deserialize(await response.text())};
    }catch{
      if(activeId === sampleId){
        activeId = library.activeId;
        show();
        status.textContent = ui("お試しデッキを読み込めませんでした。","Could not load the sample deck.");
      }
      return;
    }finally{
      fetchingSample = false;
    }
    if(activeId === sampleId) show();
  }

  function show(){
    const saved = library.decks.find(row => row.id === activeId) || library.decks.find(row => row.id === library.activeId);
    const wantsSample = !!cost && activeId === sampleId;
    const entry = wantsSample ? sample : saved;
    const options = library.decks.map(row => {
      const count = row.deck.cards.reduce((sum,card) => sum + card.count,0);
      const title = row.deck.title.trim() || ui("マイデッキ","My deck");
      return new Option(title + " · " + ui(count + "枚",count + " cards"),row.id);
    });
    if(cost) options.push(new Option(ui("メガルカリオZex お試しデッキ","Mega Lucario ex Z sample deck"),sampleId));
    picker.replaceChildren(...options);
    picker.value = wantsSample ? sampleId : saved.id;
    picker.disabled = false;
    if(!entry){
      loadSample();
      return;
    }
    activeId = entry.id;
    const url = new URL(location.href);
    url.searchParams.set("deck",activeId);
    history.replaceState(null,"",url);
    data.linkDeckTools(document,saved.id);
    if(wantsSample){
      const current = document.querySelector(".deck-nav a[aria-current=page]");
      current.href = "deck-review.html?" + new URLSearchParams({deck:sampleId});
    }
    status.textContent = wantsSample ? ui("お試しデッキを表示中です。","Previewing the sample deck.") : "";
    tool.render(activeId,entry.deck);
    window.RYOTEI_DECK_SHARE?.update(entry.deck);
    const openedSample = wantsSample && displayedId !== activeId;
    displayedId = activeId;
    if(openedSample && url.hash === "#deck-cost") document.getElementById("deck-cost").scrollIntoView();
  }

  function read(){
    try{
      library = data.readBrowserLibrary(localStorage,data.makeId);
      status.textContent = "";
      show();
    }catch{
      status.textContent = ui("保存したデッキを開けませんでした。","The saved decks could not be opened.");
    }
  }

  for(const link of document.querySelectorAll("[data-review-jump]")){
    link.addEventListener("click",event => {
      event.stopPropagation();
      const target = document.getElementById(link.hash.slice(1));
      if(target){
        target.tabIndex = -1;
        target.focus({preventScroll:true});
      }
    });
  }

  picker.addEventListener("change",() => {
    activeId = picker.value;
    show();
  });
  window.addEventListener("storage",event => {
    if(event.key === data.storageKey || event.key === null) read();
  });
  read();
})();
