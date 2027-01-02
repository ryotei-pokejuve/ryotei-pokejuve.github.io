(function(){
  "use strict";
  const S = window.RN_STORE, D = window.RN_DATA, icon = window.RN_ICON;
  const O = window.RN_OVERSEAS;
  const {text:t, choose:ui, count, apply:applyLanguage} = window.RN_I18N;
  const catalogFor = desc => desc.edition ? O.data(desc.edition) : D.db;
  const $ = id => document.getElementById(id);
  const PAGE_BASE = new URL("../pages/", document.currentScript.src);
  const CHANNEL = "https://www.youtube.com/@ryotei_pokemoncard";
  const VIDEO_SECTIONS = {
    uploads: {label:"投稿動画", desc:"チャンネルに投稿した動画を新しい順に見られます。", playlist:"UUv8-wt6gkGbKf0DditFsL_g", link:CHANNEL + "/videos"},
    shorts: {label:"Shorts", desc:"短い動画をまとめた再生リストです。", playlist:"PLBYd2EyPW3CDVw_g9CwdI2_X34kd78xPK", link:CHANNEL + "/shorts"},
    cards: {label:"カード動画", desc:"ポケカの開封や引退品の動画をまとめた再生リストです。", playlist:"PLBYd2EyPW3CD1YvXDAajn1vfmfQFOWSEj"},
    live: {label:"ライブ配信", desc:"配信予定とアーカイブはチャンネルのライブ欄で確認できます。", playlist:"PLflF_vYvMIcE", link:CHANNEL + "/streams"},
  };
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const THEMES = [
    {id:"binder", label:"A バインダー", desc:"黒いリフィルと金属リング。実物のカードファイルに近い見た目です。"},
    {id:"gba", label:"B GBA", desc:"ドットの枠とクリーム色の画面。ゲームの道具画面のような見た目です。"},
    {id:"digital", label:"C デジタル", desc:"暗い背景に青緑のアクセント。今のトップページと同じ雰囲気です。"},
  ];
  const SERIES_COLOR = {
    "旧裏・e・VS":"#b0453a", "ADV・PCGシリーズ":"#2f7d4f", "DP・DPtシリーズ":"#3b5fa8", "LEGEND":"#b48a2c",
    "BWシリーズ":"#3d3d46", "XYシリーズ":"#2a6fb8", "SMシリーズ":"#d0742c", "ソード・シールド":"#5a4aa8",
    "SVシリーズ":"#a8304f", "MEGA":"#2b8f8a", "プロモ":"#7a5a3a", "その他":"#6a6a6a",
  };

  const PAGES = [{id:"card", label:"CARD"}, {id:"media", label:"MEDIA"}, {id:"my", label:"MY"}];
  const FILE_COLORS = {series:["シリーズ色",null], black:["黒","#2b2b30"], red:["赤","#9e2f2f"], navy:["紺","#22386e"],
    green:["緑","#2d6a45"], purple:["紫","#5a3f8f"], brown:["茶","#6b4a2e"], white:["白","#cfcac0"]};
  function fileColor(desc){
    const pick = FILE_COLORS[S.settings.fileColor]?.[1];
    if(pick) return pick;
    const src = desc?.source;
    if(src?.kind === "artist") return artistColor(src.artist);
    return src?.set ? (SERIES_COLOR[src.set.series] || "#444") : "#2b2b30";
  }
  const screen = $("screen");
  const stack = [];
  let current = null;
  let busy = false;
  let binder = null;
  let binderSource = null;
  let detail = null;
  let audio = null;
  let lastQuery = {mode:"pack", text:"", series:"", pack:"", rarity:"", sort:"default"};
  let searchOptionsLanguage;
  let overseasLoading = false;

  const overseasRarity = rarity => ui(O.rarityLabel(rarity),rarity === "unknown" ? "Unknown" : rarity === "unmarked" ? "Unmarked" : rarity);

  /* ---------- sound ---------- */
  function sound(kind){
    if(!S.settings.sound) return;
    try{
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if(!Ctx) return;
      audio = audio || new Ctx();
      const now = audio.currentTime;
      if(kind === "flip"){
        const buffer = audio.createBuffer(1, audio.sampleRate * .18, audio.sampleRate);
        const data = buffer.getChannelData(0);
        for(let i=0;i<data.length;i++) data[i] = (Math.random()*2-1) * Math.pow(1 - i/data.length, 2);
        const src = audio.createBufferSource();
        const filter = audio.createBiquadFilter();
        const gain = audio.createGain();
        filter.type = "bandpass"; filter.frequency.setValueAtTime(1800,now); filter.frequency.linearRampToValueAtTime(600,now+.18);
        gain.gain.value = .12;
        src.buffer = buffer; src.connect(filter); filter.connect(gain); gain.connect(audio.destination);
        src.start();
        return;
      }
      const tones = {move:[[880,.035]], ok:[[988,.05],[1319,.08]], back:[[660,.05],[440,.07]], err:[[220,.12]]}[kind] || [[880,.03]];
      let t = now;
      tones.forEach(([freq,len]) => {
        const osc = audio.createOscillator(), gain = audio.createGain();
        osc.type = "square"; osc.frequency.value = freq;
        gain.gain.setValueAtTime(.05,t); gain.gain.exponentialRampToValueAtTime(.0001,t+len);
        osc.connect(gain); gain.connect(audio.destination);
        osc.start(t); osc.stop(t+len);
        t += len;
      });
    }catch{}
  }

  /* ---------- chrome ---------- */
  function applyTheme(){
    document.documentElement.dataset.theme = S.settings.theme;
    document.documentElement.dataset.refill = S.settings.refill;
    const pad = S.settings.pad === "on" || (S.settings.pad === "auto" && S.settings.theme === "gba");
    $("pad").hidden = !pad;
    document.body.classList.toggle("has-pad", pad);
    document.querySelectorAll("[data-theme-set]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.themeSet === S.settings.theme)));
    document.querySelectorAll("[data-pockets]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.pockets) === S.settings.pockets)));
  }

  function tick(){
    const now = new Date();
    $("clock").textContent = String(now.getHours()).padStart(2,"0") + ":" + String(now.getMinutes()).padStart(2,"0");
  }

  function hint(text){ $("hint").textContent = t(text); }

  let typing = 0;
  function say(text){
    text = t(text);
    const box = $("msg");
    const win = $("msg-win");
    const run = ++typing;
    win.classList.remove("is-done");
    if(!S.settings.anim){ box.textContent = text; win.classList.add("is-done"); return; }
    let i = 0;
    box.textContent = "";
    (function step(){
      if(run !== typing) return;
      i += 2;
      box.textContent = text.slice(0,i);
      if(i < text.length) setTimeout(step,24);
      else win.classList.add("is-done");
    })();
  }

  function preview(item){
    const box = $("preview-icon");
    box.innerHTML = icon(item.icon);
    $("preview-label").textContent = t(item.label);
    $("preview-tag").textContent = item.change ? "◀ " + t(item.value) + " ▶" : t("A ひらく");
    if(S.settings.anim) box.animate([{transform:"scale(.6)"},{transform:"scale(1.15)"},{transform:"scale(1)"}],{duration:220, easing:"steps(4,end)"});
  }

  function records(){
    if(D.db.cards.length){
      $("rec-cards").textContent = ui(D.db.cards.length.toLocaleString("ja") + "枚",D.db.cards.length.toLocaleString("en"));
      $("rec-packs").textContent = D.db.sets.length.toLocaleString(S.settings.language);
    }
    const owned = S.ownedIds().filter(id => !id.includes(":")).length;
    const favorites = S.favIds().filter(id => !id.includes(":")).length;
    $("rec-owned").textContent = ui(owned.toLocaleString("ja") + "種",owned.toLocaleString("en"));
    $("rec-fav").textContent = ui(favorites.toLocaleString("ja") + "枚",favorites.toLocaleString("en"));
  }

  // Animation.finished can stall in background tabs, so every wait also has a timer.
  function done(animation){
    const timing = animation.effect.getComputedTiming();
    const ms = (timing.endTime || 0) + 60;
    return Promise.race([animation.finished.catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  }
  window.RN_DONE = done;

  function wipe(swap){
    const layer = $("wipe");
    if(!S.settings.anim){ swap(); return Promise.resolve(); }
    const bars = [...layer.children];
    bars.forEach(bar => bar.getAnimations().forEach(a => a.cancel()));
    layer.hidden = false;
    const close = bars.map((bar,i) => done(bar.animate([{transform:"scaleY(0)"},{transform:"scaleY(1)"}],
      {duration:170, delay:i*18, easing:"steps(4,end)", fill:"forwards"})));
    return Promise.all(close).then(() => {
      swap();
      const open = bars.map((bar,i) => done(bar.animate([{transform:"scaleY(1)"},{transform:"scaleY(0)"}],
        {duration:170, delay:i*18, easing:"steps(4,end)", fill:"forwards"})));
      return Promise.all(open);
    }).finally(() => { layer.hidden = true; bars.forEach(bar => bar.getAnimations().forEach(a => a.cancel())); });
  }

  /* ---------- navigation ---------- */
  function showScreen(desc){
    if(current?.type === "video") $("video-player").replaceChildren();
    const pageHistory = [...stack, desc].map(entry => entry.frame).filter(Boolean);
    for(const frame of $("page-host").children){
      if(!pageHistory.includes(frame)) frame.remove();
      else frame.hidden = frame !== desc.frame;
    }
    document.querySelectorAll(".scr").forEach(node => { node.hidden = true; });
    current = desc;
    languagePicker.hidden=desc.type!=="list";
    const isHome = desc.type === "list" && !desc.items;
    $("home-shortcuts").hidden = !isHome;
    $("home-guides").hidden = !isHome;
    $("overseas-credit").hidden = !desc.edition;
    $("screen-name").textContent = desc.name || "MENU";
    screen.dataset.screen = desc.type;
    window.RN_ANALYTICS?.screen(desc);
    ({list:renderList, shelf:renderShelf, binder:renderBinder, collection:renderCollection,
      compare:renderCompare, video:renderVideo, page:renderPage})[desc.type](desc);
  }

  function push(desc, transition){
    if(busy) return;
    busy = true;
    sound("ok");
    if(current) stack.push(current);
    const run = transition && S.settings.anim ? transition : wipe;
    run(() => showScreen(desc)).catch(() => {}).finally(() => { busy = false; focusScreen(); });
  }

  /* ---------- the file leaves / returns to the bookshelf ---------- */
  function flyBook(rect, color){
    const book = document.createElement("div");
    book.className = "fly-book";
    Object.assign(book.style, {left:rect.left + "px", top:rect.top + "px", width:rect.width + "px", height:rect.height + "px", backgroundColor:color});
    $("float-layer").append(book);
    return book;
  }
  const box = r => ({left:r.left + "px", top:r.top + "px", width:r.width + "px", height:r.height + "px"});

  function bookOut(spine){
    return swap => {
      const from = spine.getBoundingClientRect();
      const color = getComputedStyle(spine).getPropertyValue("--spine").trim() || "#444";
      const book = flyBook(from, color);
      book.append(...[...spine.querySelectorAll(".spine-name,.spine-code")].map(n => n.cloneNode(true)));
      spine.style.visibility = "hidden";
      sound("flip");
      // 1) slide the file up out of the shelf
      const lift = book.animate([{transform:"none"},{transform:"translateY(-26px) scale(1.12)"}], {duration:180, easing:"ease-out", fill:"forwards"});
      return done(lift).then(() => {
        const lifted = book.getBoundingClientRect();
        swap();
        const cover = document.querySelector("#binder-host .binder-cover");
        const host = $("binder-host");
        const target = (cover || host).getBoundingClientRect();
        const binderView = host.querySelector(".binder");
        if(!binderView || !target.width || !target.height) return;
        const dx = (lifted.left + lifted.width / 2) - (target.left + target.width / 2);
        const dy = (lifted.top + lifted.height / 2) - (target.top + target.height / 2);
        const sx = lifted.width / target.width, sy = lifted.height / target.height;
        host.classList.add("book-arriving");
        lift.cancel();
        Object.assign(book.style, box(target));
        book.replaceChildren();
        const duration = 520;
        const timing = {duration, fill:"both"};
        // Keep the target dimensions fixed and let the compositor move the file.
        const fly = book.animate([
          {transform:`translate3d(${dx}px,${dy}px,0) perspective(1100px) rotateY(0deg) scale(${sx},${sy})`},
          {offset:.42,transform:`translate3d(${dx * .48}px,${dy * .48 - 16}px,0) perspective(1100px) rotateY(-58deg) scale(${(1+sx)/2},${(1+sy)/2})`},
          {transform:"translate3d(0,0,0) perspective(1100px) rotateY(0deg) scale(1,1)"},
        ], {...timing,easing:"cubic-bezier(.25,.75,.3,1)"});
        const fade = [{opacity:0},{opacity:0,offset:.68},{opacity:1}];
        book.animate(fade.map(frame => ({...frame,opacity:1-frame.opacity})),timing);
        const reveal = binderView.animate(fade,timing);
        return done(fly).finally(() => {
          reveal.cancel();
          host.classList.remove("book-arriving");
        });
      }).finally(() => { book.remove(); spine.style.visibility = ""; });
    };
  }

  function bookIn(swap){
    const host = $("binder-host");
    const from = host.getBoundingClientRect();
    const color = getComputedStyle(host).getPropertyValue("--file").trim() || "#444";
    const book = flyBook(from, color);
    swap();
    const spine = document.querySelector(".spine.is-cursor");
    if(!spine){ book.remove(); return Promise.resolve(); }
    const to = spine.getBoundingClientRect();
    const toColor = getComputedStyle(spine).getPropertyValue("--spine").trim() || color;
    spine.style.visibility = "hidden";
    const fly = book.animate([
      {...box(from), transform:"none", backgroundColor:color},
      {offset:.6, transform:"perspective(700px) rotateY(-80deg)"},
      {...box(to), transform:"none", backgroundColor:toColor},
    ], {duration:480, easing:"cubic-bezier(.4,0,.2,1)", fill:"forwards"});
    return done(fly).finally(() => { book.remove(); spine.style.visibility = ""; });
  }

  function back(){
    if(busy) return;
    if(detail){ closeDetail(); return; }
    if(current?.type === "binder" && !$("search-drawer").hidden){ toggleDrawer(false); return; }
    if(!stack.length){ sound("err"); return; }
    busy = true;
    sound("back");
    const prev = stack.pop();
    const run = S.settings.anim && current?.type === "binder" && current.fromShelf && prev.type === "shelf" ? bookIn : wipe;
    run(() => showScreen(prev)).catch(() => {}).finally(() => { busy = false; focusScreen(); });
  }

  function focusScreen(){
    if(current?.type === "list") $("navi-list").focus({preventScroll:true});
    else if(current?.type === "shelf") document.querySelector(".spine.is-cursor")?.focus({preventScroll:true});
    else if(current?.type === "collection") document.querySelector(".coll-row.is-cursor")?.focus({preventScroll:true});
    else if(current?.type === "binder") $("binder-host").focus({preventScroll:true});
    else if(current?.type === "video") $("video-title").focus({preventScroll:true});
    else if(current?.type === "page") $("page-title").focus({preventScroll:true});
  }

  function openPage(label, path){
    const url = new URL(path, PAGE_BASE);
    // Give modified market HTML a new cache key on GitHub Pages.
    if(["search.html","price.html","card.html"].some(name => url.pathname === new URL(name,PAGE_BASE).pathname) &&
        url.origin === PAGE_BASE.origin){
      url.searchParams.set("v","market-7");
    }
    push({type:"page", name:"NAVI", label, url});
  }

  function renderPage(desc){
    $("scr-page").hidden = false;
    $("page-title").textContent = t(desc.label);
    $("page-open").href = desc.url;
    hint("B もどる");
    if(desc.frame) return;
    const frame = document.createElement("iframe");
    desc.frame = frame;
    frame.title = t(desc.label);
    frame.src = desc.url;
    frame.addEventListener("navi-back", () => { if(current === desc) back(); });
    frame.addEventListener("navi-link", event => {
      if(current !== desc) return;
      const destination = new URL(event.detail.href);
      const origin = new URL(frame.contentDocument.URL);
      if(destination.href === new URL("../", PAGE_BASE).href){
        event.preventDefault();
        goHome();
      }else if(destination.href.startsWith(PAGE_BASE.href) && destination.pathname.endsWith(".html") &&
          (destination.pathname !== origin.pathname || destination.search !== origin.search)){
        event.preventDefault();
        openPage(event.detail.label || desc.label, destination);
      }
    });
    frame.addEventListener("load", () => {
      const doc = frame.contentDocument;
      if(!doc) return;
      window.RN_ANALYTICS?.watchMerchantLinks?.(doc);
      desc.url = new URL(doc.URL);
      if(current === desc) $("page-open").href = desc.url;
    });
    $("page-host").append(frame);
  }

  function needData(next){
    if(D.db.cards.length) return next();
    $("loading").hidden = false;
    $("loading").textContent = t("カードデータを よみこみ中…");
    D.load().then(() => { $("loading").hidden = true; next(); }, () => {
      $("loading").textContent = t("データを よみこめませんでした。サーバー経由で ひらいてください。");
    });
  }

  function needOverseas(edition, next){
    if(O.data(edition.id)) return next();
    if(overseasLoading) return;
    const from = current;
    overseasLoading = true;
    $("loading").textContent = ui(edition.label + "のデータを読み込み中…",`Loading the ${t(edition.label)} catalog…`);
    $("loading").hidden = false;
    O.load(edition.id).then(() => {
      if(current === from) next();
    }, () => {
      if(current === from){
        hint(ui(edition.label + "のデータを取得できませんでした。もう一度お試しください。",`Couldn’t load the ${t(edition.label)} catalog. Please try again.`));
        sound("err");
      }
    }).finally(() => { overseasLoading = false; $("loading").hidden = true; });
  }

  /* ---------- list screens ---------- */
  const pageItem = (label, path, desc, ic="link") => ({label, icon:ic, desc, action:() => openPage(label, path)});
  const sub = (name, label, ic, desc, items) => ({label, icon:ic, desc, action:() => push({type:"list", name, items})});
  const videoItem = (section, ic="video") => ({
    label:section.label, icon:ic, desc:section.desc, action:() => push({type:"video", name:"VIDEO", section}),
  });

  function renderVideo(desc){
    const {section} = desc;
    $("scr-video").hidden = false;
    $("scr-video").scrollTop = 0;
    $("video-title").textContent = t(section.label);
    $("video-description").textContent = t(section.desc);
    $("video-player").hidden = true;
    $("video-watch-link").hidden = true;
    $("video-load").hidden = !section.playlist;
    $("video-link").href = section.playlist ? "https://www.youtube.com/playlist?list=" + section.playlist : section.link;
    $("video-list").replaceChildren();
    $("video-status").textContent = "";
    $("video-more").hidden = true;
    desc.nextVideoPage = null;
    loadVideoPage(desc);
    hint("B もどる");
  }

  async function loadVideoPage(desc){
    if(!desc.section.playlist || desc.videoLoading) return;
    desc.videoLoading = true;
    const status = $("video-status"), more = $("video-more"), list = $("video-list");
    status.textContent = t("動画を読み込み中…");
    more.hidden = true;
    try{
      const result = await window.SITE.ytPlaylistPage(desc.section.playlist,desc.nextVideoPage,24,true);
      if(current !== desc) return;
      for(const video of result.videos){
        if(!/^[A-Za-z0-9_-]{11}$/.test(video.videoId) || !video.thumbnail) continue;
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "video-tile";
        const thumbnail = document.createElement("img");
        thumbnail.src = video.thumbnail;
        thumbnail.loading = "lazy";
        thumbnail.alt = "";
        const title = document.createElement("span");
        title.textContent = video.title;
        button.append(thumbnail,title);
        button.addEventListener("click",() => loadVideo(video));
        item.append(button);
        list.append(item);
      }
      desc.nextVideoPage = result.nextPageToken;
      status.textContent = list.children.length ? "" : t("公開動画がありません。");
      more.textContent = t("もっと見る");
      more.hidden = !desc.nextVideoPage;
    }catch(error){
      if(current !== desc) return;
      status.textContent = t("動画を取得できませんでした。");
      more.textContent = t("もう一度試す");
      more.hidden = false;
    }finally{
      desc.videoLoading = false;
    }
  }

  function loadVideo(video){
    const section = current?.section;
    if(!section?.playlist) return;
    const frame = document.createElement("iframe");
    frame.title = video?.title || ui(section.label + "の再生リスト",t(section.label) + " playlist");
    frame.src = video
      ? "https://www.youtube-nocookie.com/embed/" + video.videoId + "?playsinline=1&autoplay=1"
      : "https://www.youtube-nocookie.com/embed?listType=playlist&list=" + section.playlist + "&playsinline=1";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    const player = $("video-player");
    player.replaceChildren(frame);
    player.hidden = false;
    $("video-watch-link").hidden = !video;
    if(video) $("video-watch-link").href = "https://www.youtube.com/watch?v=" + video.videoId;
    player.scrollIntoView({block:"nearest"});
    frame.focus();
  }

  function mainMenu(){
    const page = ["card","card","card","card","card","media","media","media","media","my","my","my"];
    return mainItems().map((item,i) => Object.assign(item,{page:page[i]}));
  }

  function mainItems(){
    return [
      {label:"日本語版カード図鑑", icon:"dex", desc:"コレクションファイルの 本棚から ファイルを えらびます。パック名・型番で 検索 でき、ファイルの 中では カード名・イラストレーターでも 検索 できます。",
        action:() => needData(() => push({type:"shelf", name:"ZUKAN", mode:"dex", startLatest:true}))},
      {label:"海外版カード図鑑", icon:"globe", desc:"言語を選んでパックのコレクションファイルを開きます。",
        action:() => openOverseasMenu("dex")},
      pageItem("日本語版と海外版の違い","pikachu-151-guide.html","同じ イラストの カードを くらべて ちがいを しらべる ガイドです。","compare"),
      pageItem("デッキ作成","deck.html","カードを えらんで デッキを つくり、一人回しで 初手を ためせます。","deck"),
      sub("MARKET","カード相場","market","カードの 相場と ショート動画で のせた 価格を みられます。",[
        pageItem("相場を調べる","search.html","カード名や 型番から 参考価格を さがします。","search"),
        pageItem("ショート価格","price.html","ショート動画で のせた カードの 価格です。","market"),
        pageItem("買取メモ","buyback.html?v=6","売りたいカードと店舗の買取価格を記録して比較します。","market"),
        pageItem("サプライ図鑑","supplies.html?v=11","デッキシールドやプレイマットなどを販売店から探します。","search"),
      ]),
      sub("GUIDE","カードガイド","guide","カードの 調べ方を まとめた 記事です。",[
        pageItem("一人回しで初手をチェック","solo-practice-opening-hand-guide.html","サンプルデッキで 初手7枚を たしかめる 方法です。","guide"),
        pageItem("メガルカリオZex 4種の違い","aura-seeker-lucario-guide.html","ハドウシーカーの 4種類を くらべます。","guide"),
        pageItem("日本語版と海外版の違い","pikachu-151-guide.html","同じ イラストの ピカチュウを くらべます。","guide"),
        pageItem("買取表で同じカードを探す","card-buyback-guide.html","カード名と 型番で しぼりこむ 手順です。","guide"),
        pageItem("ミュウツーexを日本語から探す","destined-rivals-guide.html","英語版の 番号を 日本語版と くらべます。","guide"),
        pageItem("ガイド一覧","blog.html#featured-guide","すべての ガイド記事を みられます。","shelf"),
      ]),
      sub("VIDEO","YouTube動画","video","りょていの 投稿動画・Shorts・カード動画です。",[
        videoItem(VIDEO_SECTIONS.uploads),
        videoItem(VIDEO_SECTIONS.shorts),
        videoItem(VIDEO_SECTIONS.cards),
      ]),
      videoItem(VIDEO_SECTIONS.live,"live"),
      pageItem("ブログ","blog.html","サイトの 更新と レポート記事です。","blog"),
      {label:"マイコレクション", icon:"star", desc:"もっている カードと お気に入りを 登録します。データは この ブラウザに 保存されます。",
        action:() => needData(() => push({type:"collection", name:"COLLECTION"}))},
      sub("PROFILE","プロフィール","profile","りょていの プロフィールと サイトの 情報です。",[
        pageItem("プロフィール","sections.html#profile","りょていの 紹介です。","profile"),
        pageItem("実績","sections.html#achievements","チャンネルの 実績です。","star"),
        pageItem("歴史","sections.html#history","サイトの あゆみです。","guide"),
        pageItem("SNS","sections.html#sns","SNSの リンク集です。","link"),
        pageItem("このサイトについて","about.html","運営者の 情報です。","profile"),
        pageItem("お問い合わせ","contact.html","連絡先です。","blog"),
        pageItem("プライバシー","privacy.html","プライバシーポリシーです。","guide"),
        pageItem("免責事項","terms.html","免責事項です。","guide"),
      ]),
      {label:"設定", icon:"gear", desc:"テーマ・ポケット数・アニメーション・サウンドを かえます。", action:() => push({type:"list", name:"SETTINGS", items:settingsItems})},
    ];
  }

  const languagePicker=$("display-language");
  function setLanguage(code){
    S.set("language",code);
    languagePicker.value=code;
    applyLanguage();
    window.ShopLinks?.refreshLanguage();
    if(current?.type==="list")renderList(current);
  }
  function openLanguageMenu(){
    push({type:"list",name:"LANGUAGE",items:()=>window.RN_LANG.codes.map(code=>({
      label:window.RN_LANG.names[code],icon:"globe",desc:"表示する言語を選びます。",
      action:()=>setLanguage(code),
    }))});
  }
  languagePicker.replaceChildren(...window.RN_LANG.codes.map(code=>new Option(window.RN_LANG.names[code],code)));
  languagePicker.value=S.settings.language;
  languagePicker.hidden=false;
  languagePicker.addEventListener("change",()=>setLanguage(languagePicker.value));

  let resetArmed = false;
  function settingsItems(){
    const onOff = v => v ? "ON" : "OFF";
    const cycle = (key, values) => dir => {
      const i = values.indexOf(S.settings[key]);
      S.set(key, values[(i + (dir || 1) + values.length) % values.length]);
      applyTheme();
      if(binder){ binder.setAnimate(S.settings.anim); binder.setPockets(S.settings.pockets); binder.setSpread(S.settings.spread); }
    };
    const theme = THEMES.find(t => t.id === S.settings.theme);
    return [
      {label:"表示言語", icon:"globe", value:window.RN_LANG.names[S.settings.language], desc:"表示する言語を選びます。", action:openLanguageMenu},
      {label:"テーマ", icon:"theme", value:theme.label, desc:theme.desc, change:cycle("theme",THEMES.map(t => t.id))},
      {label:"リフィル", icon:"shelf", value:S.settings.refill === "black" ? "黒" : "テーマ色", desc:"ファイルの 台紙の 色です。黒は どのテーマでも 黒い リフィルに なります。", change:cycle("refill",["black","theme"])},
      {label:"ファイルの色", icon:"theme", value:FILE_COLORS[S.settings.fileColor][0], desc:"カードファイルの 表紙の 色です。シリーズ色は パックの シリーズごとに 色が かわります。",
        change:cycle("fileColor",Object.keys(FILE_COLORS))},
      {label:"ポケット数", icon:"dex", value:count(S.settings.pockets,"ポケット","pocket"), desc:"4は2列×2段、9は3列×3段、12は4列×3段です。", change:cycle("pockets",[4,9,12])},
      {label:"見開き表示", icon:"guide", value:onOff(S.settings.spread), desc:"広い 画面では 左右2ページを ならべます。スマホでは 片面です。", change:cycle("spread",[true,false])},
      {label:"アニメーション", icon:"video", value:onOff(S.settings.anim), desc:"ページめくりや 画面切りかえの 演出です。OFFで すぐ切りかわります。", change:cycle("anim",[true,false])},
      {label:"サウンド", icon:"live", value:onOff(S.settings.sound), desc:"カーソル音と ページを めくる音です。", change:cycle("sound",[true,false])},
      {label:"十字キー", icon:"gear", value:{auto:"GBAのみ", on:"ON", off:"OFF"}[S.settings.pad], desc:"十字キー・A/B・L/R・START/SELECTを 出します。GBAのみは GBAテーマの ときだけ 出ます。", change:cycle("pad",["auto","on","off"])},
      {label:"テーマを見くらべる", icon:"compare", value:"", desc:"同じ カードで 3つの テーマを ならべて くらべます。", action:() => needData(() => push({type:"compare", name:"THEMES"}))},
      {label:"コレクションを消す", icon:"back", value:resetArmed ? "もう一度Aで消去" : "", desc:"登録した 所持カードと お気に入りを すべて 消します。",
        action:() => {
          if(!resetArmed){ resetArmed = true; sound("err"); return "keep"; }
          S.reset(); resetArmed = false; sound("back"); return "keep";
        }},
    ];
  }

  function renderList(desc){
    $("scr-list").hidden = false;
    let items = typeof desc.items === "function" ? desc.items() : (desc.items || mainMenu());
    // GBA theme: the main menu is split into pages switched with L/R
    desc.paged = !desc.items && S.settings.theme === "gba";
    if(desc.paged){
      desc.page = desc.page || 0;
      items = items.filter(item => item.page === PAGES[desc.page].id);
    }
    desc.cursor = Math.min(desc.cursor || 0, items.length - 1);
    const list = $("navi-list");
    list.replaceChildren(...items.map((item,i) => {
      const li = document.createElement("li");
      li.id = "opt-" + i;
      li.className = "navi-item" + (i === desc.cursor ? " is-cursor" : "");
      li.setAttribute("role","option");
      li.setAttribute("aria-selected", String(i === desc.cursor));
      li.innerHTML = icon(item.icon) + '<span class="navi-label"></span><span class="navi-value"></span>';
      li.querySelector(".navi-label").textContent = t(item.label);
      li.querySelector(".navi-value").textContent = t(item.value || "");
      li.addEventListener("click",() => {
        if(desc.cursor !== i){ setListCursor(i); if(coarse) return; }
        activate();
      });
      return li;
    }));
    desc._items = items;
    list.setAttribute("aria-activedescendant","opt-" + desc.cursor);
    list.classList.toggle("is-paged", desc.paged);
    renderMenuTitle(desc, items);
    say(items[desc.cursor].desc || "");
    preview(items[desc.cursor]);
    records();
    if(desc.paged) hint(coarse ? "タップ2回で けってい　左右スワイプで ページ" : "▲▼ えらぶ　L/R（Q/E） ページ　A/Enter けってい　B/Esc もどる");
    else hint(coarse ? "タップで えらぶ・もう一度タップで けってい　右スワイプで もどる" :
      t("▲▼ えらぶ　A/Enter けってい　B/Esc もどる") + (items.some(i => i.change) ? t("　◀▶ かえる") : ""));
  }

  function renderMenuTitle(desc, items){
    const title = $("menu-title");
    $("menu-page").textContent = (desc.cursor + 1) + "/" + items.length;
    if(!desc.paged){ title.className = ""; title.textContent = desc.name || "MENU"; return; }
    title.className = "page-tabs";
    const shoulder = (label, dir) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "page-shoulder"; b.textContent = label;
      b.setAttribute("aria-label", t(dir < 0 ? "まえのページ" : "つぎのページ"));
      b.addEventListener("click", event => { event.stopPropagation(); turnMenuPage(dir); });
      return b;
    };
    title.replaceChildren(shoulder("L", -1), ...PAGES.map((page,i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "page-tab" + (i === desc.page ? " is-active" : "");
      b.textContent = page.label;
      b.setAttribute("aria-pressed", String(i === desc.page));
      b.addEventListener("click", event => { event.stopPropagation(); turnMenuPage(i - desc.page); });
      return b;
    }), shoulder("R", 1));
  }

  function turnMenuPage(dir){
    const desc = current;
    if(!desc?.paged || !dir) return;
    desc.page = (desc.page + dir + PAGES.length) % PAGES.length;
    desc.cursor = 0;
    sound("flip");
    renderList(desc);
    if(S.settings.anim) $("navi-list").animate([{transform:"translateX(" + (dir > 0 ? 24 : -24) + "px)", opacity:.2},{transform:"none", opacity:1}],
      {duration:200, easing:"steps(4,end)"});
  }

  function setListCursor(i){
    const desc = current, items = desc._items;
    desc.cursor = (i + items.length) % items.length;
    $("navi-list").querySelectorAll(".navi-item").forEach((li,j) => {
      li.classList.toggle("is-cursor", j === desc.cursor);
      li.setAttribute("aria-selected", String(j === desc.cursor));
    });
    $("navi-list").setAttribute("aria-activedescendant","opt-" + desc.cursor);
    $("opt-" + desc.cursor).scrollIntoView({block:"nearest"});
    $("menu-page").textContent = (desc.cursor + 1) + "/" + items.length;
    say(items[desc.cursor].desc || "");
    preview(items[desc.cursor]);
    sound("move");
  }

  function activate(){
    const item = current._items[current.cursor];
    if(item.label !== "コレクションを消す") resetArmed = false;
    if(item.change){ item.change(1); sound("ok"); renderList(current); return; }
    const result = item.action?.();
    if(result === "keep") renderList(current);
  }

  /* ---------- shelf ---------- */
  function openOverseasMenu(mode){
    const collection = mode === "collection";
    const items = O.editions.map(edition => ({
      label:edition.label, icon:"globe", desc:ui(
        edition.label + (collection ? "の所持カードとお気に入りを表示します。" : "のパック一覧を開きます。"),
        collection ? `Browse owned cards and favorites in ${t(edition.label)}.` : `Browse ${t(edition.label)} sets.`),
      action:() => needOverseas(edition, () => push(collection ?
        {type:"collection", name:"COLLECTION", edition:edition.id} :
        {type:"shelf", name:"OVERSEAS", mode, edition:edition.id, startLatest:true})),
    }));
    push({type:"list",name:"LANGUAGE",items});
  }

  function setCompletion(set){
    let owned = 0;
    set.cards.forEach(c => { if(S.owned(c.id)) owned++; });
    return {owned, total:set.cards.length, rate:set.cards.length ? owned / set.cards.length : 0};
  }

  /* ----- illustrators: one file per artist ----- */
  const ARTIST_COLORS = ["#5b4a8a","#2f6f7a","#8a4a5a","#4a6a3a","#7a5a2a","#3a4f8a","#6a3a6a","#2f6a55"];
  let artistList = null;
  function artists(){
    if(artistList) return artistList;
    const map = new Map();
    D.db.cards.forEach(card => {
      if(!card.illustrator) return;
      if(!map.has(card.illustrator)) map.set(card.illustrator, []);
      map.get(card.illustrator).push(card);
    });
    // data order = series by series, release order (some older packs have no date)
    artistList = [...map].map(([name,cards]) => {
      cards.sort((a,b) => a.order - b.order);
      const years = cards.map(c => c.set.date).filter(Boolean).map(d => d.slice(0,4)).sort();
      return {artist:true, name, cards, count:cards.length, first:years[0] || "", last:years[years.length - 1] || "",
        packs:new Set(cards.map(c => c.set)).size};
    }).sort((a,b) => a.name.normalize("NFKC").localeCompare(b.name.normalize("NFKC"), "en", {sensitivity:"base"}));
    artistList.forEach((a,i) => { a.no = i + 1; a.group = artistGroup(a.name); });
    return artistList;
  }
  function artistGroup(name){
    const ch = name.normalize("NFKC").charAt(0).toUpperCase();
    return /[A-Z]/.test(ch) ? ch : "#";
  }
  const artistInitials = a => a.name.normalize("NFKC").split(/[\s\/]+/).filter(w => /^[A-Za-z]/.test(w)).map(w => w[0].toUpperCase()).join("").slice(0,3) || a.name.slice(0,2);
  const artistColor = a => ARTIST_COLORS[(a.group.charCodeAt(0) || 0) % ARTIST_COLORS.length];

  function shelfRows(desc){
    const match = shelfMatcher(desc.kind, desc.filter || "");
    if(desc.kind === "artist"){
      const groups = new Map();
      artists().filter(match).forEach(a => { if(!groups.has(a.group)) groups.set(a.group, []); groups.get(a.group).push(a); });
      return [...groups].sort(([a],[b]) => (a === "#") - (b === "#") || a.localeCompare(b))
        .map(([g,list]) => ({series:g === "#" ? "その他" : g, sets:list}));
    }
    const db = catalogFor(desc);
    return db.series.map(series => ({series, sets:db.sets.filter(s => s.series === series && match(s))})).filter(r => r.sets.length);
  }

  function renderShelf(desc){
    $("scr-shelf").hidden = false;
    desc.kind = desc.kind || "pack";
    const shelf = $("shelf");
    const isArtist = desc.kind === "artist";
    const rows = shelfRows(desc);
    desc.rows = rows;
    if(desc.startLatest){
      // start with the cursor on the newest pack
      desc.startLatest = false;
      desc.pick = desc.edition ? catalogFor(desc).sets[0] : D.latestSet();
    }
    if(desc.pick){
      // keep the cursor on a file (not a position) when the list changes
      desc.row = 0; desc.col = 0;
      rows.forEach((row,r) => { const c = row.sets.indexOf(desc.pick); if(c >= 0){ desc.row = r; desc.col = c; } });
      desc.pick = null;
    }
    desc.row = desc.row || 0;
    desc.col = desc.col || 0;
    $("shelf-title").textContent = desc.edition ? ui(O.edition(desc.edition).label + " コレクションファイル",t(O.edition(desc.edition).label) + " Sets") :
      t(desc.mode === "collection" ? "コレクションファイル（コンプ率）" : "コレクションファイル");
    $("overseas-search").hidden = !desc.edition;
    $("scr-shelf").querySelector(".shelf-tabs").hidden = Boolean(desc.edition);
    document.querySelectorAll("[data-shelf]").forEach(tab => tab.setAttribute("aria-selected", String(tab.dataset.shelf === desc.kind)));
    $("shelf-q").placeholder = t(isArtist ? "イラストレーター名で検索" : "パック名・型番で検索");
    $("shelf-q").setAttribute("aria-label",t(isArtist ? "イラストレーター名で検索" : "パックを検索"));
    if($("shelf-q").value !== (desc.filter || "")) $("shelf-q").value = desc.filter || "";
    if(!rows.length){
      const empty = document.createElement("p");
      empty.className = "shelf-empty";
      empty.textContent = ui("「" + desc.filter + "」に あう " + (isArtist ? "イラストレーターは いません。" : "パックは ありません。"),
        `No ${isArtist ? "illustrators" : "sets"} match “${desc.filter}”.`);
      shelf.replaceChildren(empty);
      $("shelf-info").textContent = t("0件");
      hint("べつの ことばで 検索してください");
      return;
    }
    // the newest three releases get a NEW ribbon
    const newest = isArtist ? new Set() : new Set([...catalogFor(desc).sets].filter(s => s.date).sort((a,b) => String(b.date).localeCompare(String(a.date))).slice(0,3));
    shelf.replaceChildren(...rows.map((row,r) => {
      const wrap = document.createElement("section");
      wrap.className = "shelf-row";
      const plate = document.createElement("h3");
      plate.className = "shelf-plate";
      plate.textContent = ui(row.series + "（" + row.sets.length + (isArtist ? "人" : "") + "）",`${t(row.series)} (${row.sets.length})`);
      const books = document.createElement("div");
      books.className = "shelf-books";
      row.sets.forEach((set,c) => {
        const spine = document.createElement("button");
        spine.type = "button";
        spine.className = "spine" + (isArtist ? " spine-artist" : "");
        spine.dataset.r = r; spine.dataset.c = c;
        const color = isArtist ? artistColor(set) : SERIES_COLOR[set.series] || "#666";
        spine.style.setProperty("--spine", color);
        spine.style.setProperty("--h", Math.round(124 + Math.min(1, set.count / (isArtist ? 400 : 200)) * 40) + "px");
        // thicker files hold more cards
        spine.style.setProperty("--w", Math.round(24 + Math.min(1, Math.sqrt(set.count / (isArtist ? 600 : 260))) * 30) + "px");
        spine.style.setProperty("--shade", (c % 3) * 6 + "%");
        spine.dataset.style = String(((isArtist ? set.no : set.index) * 7 + c) % 4);
        if(newest.has(set)){
          const ribbon = document.createElement("i");
          ribbon.className = "spine-new";
          ribbon.textContent = "NEW";
          spine.append(ribbon);
        }
        const name = document.createElement("span");
        name.className = "spine-name";
        const shortName = isArtist ? set.name : set.name.replace(/^ポケモンカードゲーム\s*/, "").replace(/^(拡張|強化拡張)パック\s*(?=\S)/, "") || set.name;
        name.textContent = ui(set.japaneseName || shortName,shortName);
        const code = document.createElement("span");
        code.className = "spine-code";
        code.textContent = isArtist ? count(set.count,"枚","card") : set.code || "";
        spine.append(name, code);
        const done = setCompletion(set);
        if(desc.mode === "collection" || done.owned){
          const bar = document.createElement("span");
          bar.className = "spine-bar";
          bar.style.setProperty("--rate", Math.round(done.rate * 100) + "%");
          spine.append(bar);
        }
        spine.title = ui((set.label || set.name) + "（" + set.count + "枚）",`${set.name} · ${count(set.count,"枚","card")}`);
        spine.addEventListener("click",() => {
          if(desc.row !== r || desc.col !== c){ setShelfCursor(r,c); if(coarse) return; }
          openSet(set, desc.mode);
        });
        books.append(spine);
      });
      wrap.append(plate, books);
      return wrap;
    }));
    setShelfCursor(desc.row, desc.col, true);
    hint(coarse ? "背表紙を タップで えらぶ・もう一度タップで ひらく" : "▲▼◀▶ えらぶ　A ひらく　L/R パック⇔イラストレーター　B もどる");
  }

  const fold = text => String(text || "").normalize("NFKC").toLowerCase().replace(/[\s\-_・.\/]/g, "");
  function shelfMatcher(kind, text){
    const words = String(text).normalize("NFKC").split(/\s+/).map(fold).filter(Boolean);
    return item => {
      const hay = fold(item.search || (kind === "artist" ? item.name : item.name + " " + (item.code || "") + " " + item.series));
      return words.every(w => hay.includes(w));
    };
  }

  function filterShelf(){
    const desc = current;
    if(desc?.type !== "shelf") return;
    const was = desc.rows[desc.row]?.sets[desc.col];
    desc.filter = $("shelf-q").value.trim().slice(0,40);
    const keep = was && shelfMatcher(desc.kind, desc.filter)(was);
    desc.pick = keep ? was : null;
    if(!keep){ desc.row = 0; desc.col = 0; }
    renderShelf(desc);
  }

  // L/R or the tabs: switch between the pack shelf and the illustrator shelf
  function switchShelf(kind){
    const desc = current;
    if(desc?.type !== "shelf" || desc.edition || desc.kind === kind) return;
    desc.saved = desc.saved || {};
    desc.saved[desc.kind] = {filter:desc.filter, row:desc.row, col:desc.col};
    const next = desc.saved[kind] || {filter:"", row:0, col:0};
    Object.assign(desc, {kind, filter:next.filter, row:next.row, col:next.col, pick:null});
    sound("flip");
    renderShelf(desc);
    if(S.settings.anim) $("shelf").animate([{opacity:.2, transform:"translateX(" + (kind === "artist" ? 24 : -24) + "px)"},{opacity:1, transform:"none"}], {duration:220, easing:"ease-out"});
  }

  function setShelfCursor(r,c,quiet){
    const desc = current;
    if(!desc.rows.length) return;
    r = Math.max(0, Math.min(desc.rows.length - 1, r));
    c = Math.max(0, Math.min(desc.rows[r].sets.length - 1, c));
    desc.row = r; desc.col = c;
    document.querySelectorAll(".spine.is-cursor").forEach(s => s.classList.remove("is-cursor"));
    const spine = document.querySelector('.spine[data-r="'+r+'"][data-c="'+c+'"]');
    spine.classList.add("is-cursor");
    spine.scrollIntoView({block:"nearest", inline:"nearest"});
    if(!quiet){ spine.focus({preventScroll:true}); sound("move"); }
    const set = desc.rows[r].sets[c];
    const done = setCompletion(set);
    const comp = "　コンプ " + Math.round(done.rate * 100) + "%（" + done.owned + "/" + done.total + "）";
    const japanese = set.artist ?
      set.name + "　" + set.count + "枚" + (set.first ? "　" + set.first + (set.last !== set.first ? "〜" + set.last : "") : "") + "　" + set.packs + "パック" + comp :
      (set.label || (set.name + (set.code ? " [" + set.code + "]" : ""))) + "　" + set.count + "枚" + (set.date ? "　" + set.date : "") + comp;
    const info = [set.name, set.code, count(set.count,"枚","card"), set.date,
      set.artist ? count(set.packs,"パック","set") : "",`${done.owned}/${done.total} owned`];
    $("shelf-info").textContent = ui(japanese,info.filter(Boolean).join(" · "));
  }

  function openSet(set, mode){
    const cover = mode !== "search";
    const spine = current?.type === "shelf" ? document.querySelector(".spine.is-cursor") : null;
    const source = set.artist ? {kind:"artist", artist:set} : {kind:"set", set};
    push({type:"binder", name:mode === "collection" ? "COLLECTION" : set.artist ? "ARTIST" : "FILE", edition:set.edition, mode, source, cover, fromShelf:Boolean(spine)},
      spine ? bookOut(spine) : null);
  }

  /* ---------- binder ---------- */
  function defaultQuery(){
    const latest = D.latestSet();
    return {mode:"pack", text:"", series:"", pack:String(latest.index), rarity:"", sort:"default"};
  }

  function sourceCards(desc){
    const src = desc.source;
    let cards;
    const db = catalogFor(desc);
    if(src.kind === "search") cards = desc.edition ? (desc.searched ? O.search(desc.edition,src.query) : []) : D.search(src.query);
    else if(src.kind === "set") cards = src.set.cards;
    else if(src.kind === "artist") cards = src.artist.cards;
    else if(src.kind === "fav") cards = S.favIds().map(id => db.byId.get(id)).filter(Boolean).sort((a,b) => a.order - b.order);
    else cards = S.ownedIds().map(id => db.byId.get(id)).filter(Boolean).sort((a,b) => a.order - b.order);
    if(desc.mode === "collection" && !desc.showMissing) cards = cards.filter(c => S.owned(c.id));
    return cards;
  }

  function sourceTitle(desc){
    const src = desc.source;
    if(src.kind === "set") return src.set.japaneseName ? src.set.name + " / " + src.set.japaneseName : src.set.name;
    if(src.kind === "artist") return ui("イラスト：" + src.artist.name,"Illustrator: " + src.artist.name);
    if(src.kind === "fav") return t("お気に入りファイル");
    if(src.kind === "owned") return t("所持カードファイル");
    if(desc.edition) return ui(O.edition(desc.edition).label + " カード検索","Search " + t(O.edition(desc.edition).label) + " cards");
    const q = src.query;
    const label = {card:"カード名", series:"シリーズ", pack:"パック", illustrator:"イラスト"}[q.mode];
    const value = q.mode === "pack" ? (D.db.sets[Number(q.pack)]?.name || "") : q.mode === "series" ? (q.series || "すべて") : q.text;
    return t(label) + ui("：",": ") + t(value) + (q.rarity ? " / " + (q.rarity === "__NULL__" ? t("レア未設定") : q.rarity) : "");
  }

  function sourceTabs(desc, cards){
    const src = desc.source;
    if(src.kind === "set"){
      return catalogFor(desc).sets.filter(s => s.series === src.set.series).map(set => ({
        label: set.code || set.name.slice(0,3), title:set.name, active:set === src.set,
        color: SERIES_COLOR[set.series],
        onSelect: () => { if(set === src.set) return; sound("flip"); src.set = set; loadBinder(desc, true); },
      }));
    }
    const firsts = new Map();
    cards.forEach((card,i) => { if(!firsts.has(card.set.series)) firsts.set(card.set.series, i); });
    if(firsts.size < 2) return [];
    return [...firsts].map(([series,index]) => ({
      label: ui(series.replace("シリーズ","").replace("・e・VS","").slice(0,5),t(series).slice(0,5)), title:t(series), color:SERIES_COLOR[series],
      onSelect: () => { sound("flip"); binder.showIndex(index); },
    }));
  }

  // text-only cover: gold-foil pack code on the leather + a typed label in a clear label pocket
  function makeCover(desc, cards){
    const src = desc.source;
    const artist = src.kind === "artist" ? src.artist : null;
    const set = artist || src.set;
    const cover = document.createElement("button");
    cover.type = "button";
    cover.className = "binder-cover" + (artist ? " cover-artist" : "");
    cover.style.setProperty("--spine", fileColor(desc));
    const done = setCompletion(set);
    const fileNo = "No." + String(artist ? artist.no : set.index + 1).padStart(4, "0");
    const code = artist ? artistInitials(artist) : set.code || fileNo;
    cover.style.setProperty("--codelen", String(Math.max(2, code.length)));
    const rows = artist ? [
      ["名前", artist.name],
      ["枚数", count(artist.count,"枚","card")],
      ["活動", artist.first ? artist.first + (artist.last !== artist.first ? " 〜 " + artist.last : "") : "—"],
      ["パック", count(artist.packs,"パック","set")],
      ["所持", done.owned + " / " + done.total + "（" + Math.round(done.rate * 100) + "%）"],
    ] : [
      ["パック名", set.label || set.name],
      [ui("型番","Set code"), set.code || "—"],
      ["発売日", set.date ? set.date.replaceAll("-", ".") : "—"],
      ["シリーズ", t(set.series)],
      ["収録", count(set.count,"枚","card")],
      ["所持", done.owned + " / " + done.total + "（" + Math.round(done.rate * 100) + "%）"],
    ];
    cover.innerHTML = '<span class="cover-foil"><span class="cover-foil-top"></span><b class="cover-code-big"></b>' +
      '<span class="cover-foil-year"></span></span>' +
      '<span class="cover-label-pocket"><span class="cover-label-card"><span class="label-head"><span>' + t("収蔵番号") + '</span><b class="label-no"></b></span>' +
      '<span class="label-rows"></span></span></span>' +
      '<span class="cover-open">' + t(coarse ? "タップ / 左スワイプで ひらく" : "A・▶ で ひらく") + "</span>" +
      (done.total && done.owned === done.total ? '<span class="cover-stamp">COMPLETE</span>' : "");
    cover.querySelector(".cover-foil-top").textContent = artist ? "RYOTEI ARTIST ARCHIVE" : "RYOTEI CARD ARCHIVE";
    cover.querySelector(".cover-code-big").textContent = code;
    cover.querySelector(".cover-foil-year").textContent = artist ? artist.name :
      set.date ? "— " + set.date.slice(0,4) + " —" : "";
    cover.querySelector(".label-no").textContent = fileNo;
    cover.querySelector(".label-rows").append(...rows.map(([k,v]) => {
      const row = document.createElement("span");
      row.className = "label-row";
      const key = document.createElement("i"); key.textContent = t(k);
      const val = document.createElement("span"); val.textContent = v;
      row.append(key, val);
      return row;
    }));
    cover.setAttribute("aria-label", ui(set.name + " のファイルを ひらく","Open binder for " + set.name));
    cover.addEventListener("click",() => { sound("flip"); binder.openCover(); });
    return cover;
  }

  function loadBinder(desc, keepCover){
    const cards = sourceCards(desc);
    binder.setPockets(S.settings.pockets);
    $("binder-host").style.setProperty("--file", fileColor(desc));
    binder.setCards(cards, {mode:desc.mode, tabs:sourceTabs(desc, cards), cover: desc.cover && !keepCover ? makeCover(desc, cards) : null});
    $("binder-title").textContent = sourceTitle(desc);
    const packShop = $("binder-shop-links");
    if(desc.source.kind === "set" && desc.mode !== "collection")window.ShopLinks?.mount(packShop,"packs",{name:desc.source.set.name,code:desc.source.set.code},{compact:true});
    else packShop.replaceChildren();
    const prev = stack[stack.length - 1];
    $("binder-back").textContent = t(prev?.type === "shelf" ? "◀ ファイル一覧" : prev?.type === "collection" ? "◀ コレクションへ" : "◀ もどる");
    $("search-toggle").hidden = !canSearch(desc);
    $("missing-wrap").hidden = desc.mode !== "collection";
    $("show-missing").checked = Boolean(desc.showMissing);
    $("binder-empty").hidden = cards.length > 0;
    $("binder-empty").textContent = t(desc.mode === "collection" ? "まだ カードが 登録されていません。「未所持も表示」で カードを えらんで 登録できます。" :
      "カードが みつかりませんでした。検索で 条件を かえてください。");
  }

  // card search works in search results and in pack files (not in My Collection files)
  const canSearch = desc => desc.source.kind === "search" || ((desc.source.kind === "set" || desc.source.kind === "artist") && desc.mode !== "collection");

  function renderBinder(desc){
    $("scr-binder").hidden = false;
    if(!binder){
      binder = window.RN_BINDER.create($("binder-host"), {
        onOpen: openDetail,
        onPage: updatePager,
        onFlip: () => sound("flip"),
        onCursor: () => sound("move"),
        onCoverOpen: () => { sound("flip"); binder.openCover(); },
      });
    }
    binder.setAnimate(S.settings.anim);
    binder.state.allowSpread = S.settings.spread;
    binderSource = desc;
    if(desc.mode === "collection" && desc.showMissing == null) desc.showMissing = desc.source.kind === "set";
    toggleDrawer(desc.source.kind === "search" && !desc.searched, true);
    loadBinder(desc);
    hint(coarse ? "左右スワイプで ページ　カードを タップで とりだす" : "◀▶▲▼ カーソル　A とりだす　PageUp/Down めくる　B もどる");
  }

  function updatePager(info){
    $("page-input").value = info.first;
    $("page-input").max = info.pages;
    $("page-total").textContent = info.pages + (info.last > info.first ? "（" + info.first + "-" + info.last + "）" : "");
    $("binder-count").textContent = count(info.total,"枚","card");
    $("prev-page").disabled = info.view === 0;
    $("next-page").disabled = info.view >= info.views - 1;
  }

  /* ---------- search drawer ---------- */
  function fillSearchForm(){
    const overseas = Boolean(binderSource.edition);
    document.querySelectorAll("[data-japanese-search]").forEach(field => { field.hidden = overseas; });
    document.querySelectorAll("[data-overseas-search]").forEach(field => { field.hidden = !overseas; });
    $("q-status").textContent = "";
    if(overseas){
      const db = catalogFor(binderSource);
      const source = binderSource.source;
      const query = source.query || {name:"",number:"",set:source.set?.key || "",rarity:""};
      $("q-overseas-set").replaceChildren(new Option(t("すべて"),""), ...db.sets.map(s => new Option(ui(s.label,s.code ? `${s.name} (${s.code})` : s.name),s.key)));
      $("q-overseas-rarity").replaceChildren(new Option(t("すべて"),""), ...db.rarities.map(r => new Option(overseasRarity(r),r)));
      for(const key of ["name","number","set","rarity"]) $("q-overseas-"+key).value = query[key];
      $("q-overseas-note").hidden = !db.partial;
      syncSearchFields();
      return;
    }
    $("q-overseas-note").hidden = true;
    const series = $("q-series"), pack = $("q-pack"), rarity = $("q-rarity");
    if(searchOptionsLanguage !== S.settings.language){
      searchOptionsLanguage = S.settings.language;
      series.replaceChildren(new Option(t("すべて"),""));
      pack.replaceChildren(new Option(t("えらんでください"),""));
      rarity.replaceChildren(new Option(t("すべて"),""),new Option(t("未設定"),"__NULL__"));
      D.db.series.forEach(name => series.add(new Option(t(name), name)));
      D.db.sets.forEach(set => pack.add(new Option("[" + t(set.series).replace("シリーズ","") + "] " + set.name, String(set.index))));
      D.rarities().forEach(r => rarity.add(new Option(r, r)));
    }
    const src = binderSource?.source;
    // from a pack file: open on the pack list with this pack chosen, ready to narrow down
    const q = src?.query || (src?.kind === "set" ? {mode:"pack", text:"", series:"", pack:String(src.set.index), rarity:"", sort:"default"} :
      src?.kind === "artist" ? {mode:"illustrator", text:src.artist.name, series:"", pack:"", rarity:"", sort:"default"} : lastQuery);
    $("q-mode").value = q.mode; $("q-text").value = q.text; series.value = q.series; pack.value = q.pack;
    rarity.value = q.rarity; $("q-sort").value = q.sort;
    syncSearchFields();
  }

  function syncSearchFields(){
    const overseas = Boolean(binderSource.edition);
    const mode = $("q-mode").value;
    $("q-text-wrap").hidden = overseas || !(mode === "card" || mode === "illustrator");
    $("q-text").placeholder = mode === "illustrator" ? t("例: Mitsuhiro Arita") : "ピカチュウ / Pikachu / Dracaufeu";
    $("q-series-wrap").hidden = overseas || mode !== "series";
    $("q-pack-wrap").hidden = overseas || mode !== "pack";
  }

  function toggleDrawer(open, quiet){
    const drawer = $("search-drawer");
    if(open) fillSearchForm();
    drawer.hidden = !open;
    $("search-toggle").setAttribute("aria-expanded", String(open));
    if(open && !quiet) (binderSource.edition ? $("q-overseas-name") : $("q-text-wrap").hidden ? $("q-mode") : $("q-text")).focus();
    if(!quiet) sound(open ? "ok" : "back");
  }

  function runSearch(event){
    event.preventDefault();
    if(binderSource.edition){
      const query = Object.fromEntries(["name","number","set","rarity"].map(key => [key,$("q-overseas-"+key).value.trim()]));
      if(!Object.values(query).some(Boolean)){ $("q-status").textContent = t("検索条件を1つ選んでください。"); sound("err"); return; }
      if(binderSource.source.kind !== "search"){
        toggleDrawer(false,true);
        openOverseasSearch(binderSource.edition,query);
      }else{
        binderSource.source.query = query;
        binderSource.searched = true;
        toggleDrawer(false,true);
        loadBinder(binderSource);
        $("binder-host").focus({preventScroll:true});
      }
      return;
    }
    const query = {mode:$("q-mode").value, text:$("q-text").value.trim().slice(0,60), series:$("q-series").value,
      pack:$("q-pack").value, rarity:$("q-rarity").value, sort:$("q-sort").value};
    if(query.mode === "card" && !query.text){ $("q-status").textContent = t("カード名を いれてください。"); sound("err"); return; }
    if(query.mode === "pack" && query.pack === ""){ $("q-status").textContent = t("パックを えらんでください。"); sound("err"); return; }
    $("q-status").textContent = "";
    lastQuery = query;
    binderSource.source = {kind:"search", query};
    binderSource.searched = true;
    binderSource.cover = false;
    toggleDrawer(false, true);
    sound("ok");
    loadBinder(binderSource);
    $("binder-host").focus({preventScroll:true});
  }

  function openOverseasSearch(edition,query){
    push({type:"binder", name:"SEARCH", edition, searched:Boolean(query),
      source:{kind:"search",query:query || {name:"",number:"",set:"",rarity:""}}});
  }

  /* ---------- card detail ---------- */
  function floatImage(src){
    const img = document.createElement("img");
    img.className = "float-card";
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.src = src;
    $("float-layer").append(img);
    return img;
  }

  function rectOf(node){
    const r = node.getBoundingClientRect();
    return {x:r.left, y:r.top, w:r.width, h:r.height};
  }

  function flyTransform(from,to){
    return "translate(" + (from.x - to.x) + "px," + (from.y - to.y) + "px) scale(" + (from.w / to.w) + "," + (from.h / to.h) + ")";
  }

  /* detail = status screen: L/R flips データ / 同名カード / 所持 */
  const DTABS = ["info","same","own"];
  let sameIndex = null;
  function sameNameCards(card){
    if(card.edition) return catalogFor(card).byName.get(card.name) || [];
    if(!sameIndex){
      sameIndex = new Map();
      D.db.cards.forEach(c => { const list = sameIndex.get(c.name); list ? list.push(c) : sameIndex.set(c.name, [c]); });
    }
    return (sameIndex.get(card.name) || []).slice().sort((a,b) => String(a.set.date || "9").localeCompare(String(b.set.date || "9")) || a.order - b.order);
  }

  function setDetailTab(name, dir){
    if(!detail) return;
    const prev = detail.tab || "info";
    detail.tab = name;
    document.querySelectorAll(".d-tab").forEach(tab => {
      const on = tab.dataset.dtab === name;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", String(on));
    });
    document.querySelectorAll(".d-page").forEach(page => { page.hidden = page.dataset.dpage !== name; });
    if(prev !== name){
      sound("move");
      const page = document.querySelector('.d-page[data-dpage="' + name + '"]');
      if(S.settings.anim && page) page.animate([{transform:"translateX(" + (dir || 1) * 26 + "px)", opacity:0},{transform:"none", opacity:1}],{duration:200, easing:"ease-out"});
    }
  }
  function stepDetailTab(dir){
    const at = DTABS.indexOf(detail?.tab || "info");
    setDetailTab(DTABS[(at + dir + DTABS.length) % DTABS.length], dir);
  }

  function fillSame(card){
    const list = sameNameCards(card);
    const shownMax = 60;
    const owned = list.filter(c => S.owned(c.id)).length;
    $("d-same-sum").textContent = ui(
      "「" + card.name + "」は " + list.length + "枚（所持 " + owned + "種）" + (list.length > shownMax ? "　古い順に " + shownMax + "枚まで" : ""),
      `${count(list.length,"枚","print")} named ${card.name} · ${owned} owned` + (list.length > shownMax ? ` · Showing the first ${shownMax}` : ""));
    $("d-same").replaceChildren(...list.slice(0, shownMax).map(c => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "d-same-card" + (c === card ? " is-current" : "") + (S.owned(c.id) ? " is-owned" : "");
      b.title = c.set.name + " " + (c.number || "") + " " + (c.rarity || "");
      if(c.image){
        const img = document.createElement("img");
        img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
        img.src = D.thumb(c, 64);
        b.append(img);
      }else{
        const ph = document.createElement("span"); ph.className = "card-placeholder"; ph.textContent = c.name; b.append(ph);
      }
      const cap = document.createElement("small");
      cap.textContent = (c.set.code || c.set.name.slice(0,4)) + (c.rarity ? " " + c.rarity : "");
      b.append(cap);
      b.addEventListener("click",() => {
        if(!detail || c === detail.shown) return;
        sound("ok");
        fillDetail(c, true);
        if(S.settings.anim) $("detail-slot").animate([{transform:"scale(.92)", opacity:.4},{transform:"none", opacity:1}],{duration:200});
      });
      return b;
    }));
  }

  function fillOwnStats(card){
    const set = setCompletion(card.set);
    const same = sameNameCards(card);
    const sameOwned = same.filter(c => S.owned(c.id)).length;
    const rows = [["このパック", set.owned + " / " + set.total + " (" + Math.round(set.rate * 100) + "%)"],
      ["同名カード", sameOwned + " / " + count(same.length,"種","print")]];
    $("d-ownstats").replaceChildren(...rows.flatMap(([k,v]) => {
      const dt = document.createElement("dt"); dt.textContent = t(k);
      const dd = document.createElement("dd"); dd.textContent = v;
      return [dt,dd];
    }));
  }

  function fillDetail(card, browsing){
    const slot = $("detail-slot");
    slot.replaceChildren();
    const placeholder = document.createElement("div");
    placeholder.className = "card-placeholder big";
    placeholder.textContent = card.name;
    slot.append(placeholder);
    if(card.image){
      const img = document.createElement("img");
      img.alt = card.name;
      img.referrerPolicy = "no-referrer";
      const pocketImage = card === detail.card ? binder.pocketFor(detail.index)?.querySelector("img") : null;
      const preview = pocketImage?.naturalWidth ? pocketImage.currentSrc || pocketImage.src : "";
      const full = D.full(card);
      img.hidden = !preview;
      placeholder.hidden = Boolean(preview);
      img.addEventListener("load",() => { img.hidden = false; placeholder.hidden = true; });
      img.addEventListener("error",() => { img.hidden = true; placeholder.hidden = false; });
      img.src = preview || full;
      slot.append(img);
      if(preview && preview !== full){
        const upgrade = new Image();
        upgrade.referrerPolicy = img.referrerPolicy;
        upgrade.addEventListener("load",() => { if(img.isConnected) img.src = full; },{once:true});
        upgrade.src = full;
      }
    }
    const overseas = Boolean(card.edition);
    $("d-pack").textContent = [O.edition(card.edition)?.label, card.set.series, card.set.name].filter(Boolean).map(t).join(" / ");
    $("d-name").textContent = card.japaneseName && card.japaneseName !== card.name ? card.name + " / " + card.japaneseName : card.name;
    const setName = (card.set.code ? "[" + card.set.code + "] " : "") + card.set.name;
    const rows = [["カード番号", card.number || "—"], ["レアリティ", overseas ? overseasRarity(card.rarity) : card.rarity || "—"],
      ["パック", ui(card.set.label || setName,setName)],
      ["発売日", card.set.date || "—"], ["種類", t(card.category || "—")], ["タイプ", card.types ? card.types.split("・").map(t).join(ui("・"," / ")) : "—"],
      ["HP", card.hp || "—"], ["イラスト", card.illustrator || "—"]];
    $("d-list").replaceChildren(...rows.flatMap(([k,v]) => {
      const dt = document.createElement("dt"); dt.textContent = t(k);
      const dd = document.createElement("dd"); dd.textContent = v;
      return [dt,dd];
    }));
    const corpus = window.CARD_CORPUS;
    const external = overseas && card.edition !== "en";
    const cardUrl = external ? corpus.externalCardUrl(card.raw.set,card.raw.id) :
      overseas ? corpus.englishCardUrl(card.raw.set,card.raw.id) : "card.html?id=" + encodeURIComponent(card.id);
    $("d-link").href = new URL(cardUrl,PAGE_BASE);
    $("d-link").target = external ? "_blank" : "_self";
    $("d-link").rel = "noopener";
    $("d-link").textContent = t(external ? "出典のカード情報 ↗" : overseas ? "英語版の詳細" : "価格・カード情報");
    window.ShopLinks?.mount($("d-shop-links"),"cards",{id:card.id,name:card.name,number:card.number,rarity:card.rarity,code:card.set.code},{compact:true});
    detail.shown = card;
    updateJapaneseLink(card);
    document.getElementById("detail").classList.toggle("is-browsing", Boolean(browsing) && card !== detail.card);
    fillSame(card);
    paintOwn(card);
    $("d-prev").disabled = detail.index <= 0;
    $("d-next").disabled = detail.index >= binder.state.cards.length - 1;
  }

  async function updateJapaneseLink(card){
    const status = $("d-japanese-status"), link = $("d-japanese");
    link.hidden = true;
    status.hidden = !card.edition;
    if(status.hidden) return;
    status.textContent = t("対応する日本語版を確認中…");
    const corpus = window.CARD_CORPUS;
    try{
      const info = await corpus.getCatalogCard(card.raw.set,card.raw.id,O.edition(card.edition).language);
      const print = info && await corpus.getJapaneseCounterpart(info.set.id,info.card);
      if(detail?.shown !== card) return;
      if(!print){ status.textContent = t("対応する日本語版の登録はありません。"); return; }
      await D.load().catch(() => {});
      if(detail?.shown !== card) return;
      const number = corpus.numberKey(print.number), short = corpus.numberKey(print.shortNumber);
      const matches = D.db.sets.filter(set => set.code && set.code.toUpperCase() === print.setCode.toUpperCase())
        .flatMap(set => set.cards.filter(c => c.name === print.name && [number,short].includes(corpus.numberKey(c.number))));
      link.href = matches.length === 1 ? new URL("card.html?id=" + encodeURIComponent(matches[0].id),PAGE_BASE) : print.url;
      link.target = matches.length === 1 ? "_self" : "_blank";
      link.rel = "noopener";
      link.textContent = t("日本語版を見る") + " · " + print.name + " " + print.number;
      status.hidden = true;
      link.hidden = false;
    }catch(error){
      if(detail?.shown === card) status.textContent = t("日本語版の対応情報を取得できませんでした。");
    }
  }

  function paintOwn(card){
    const fav = S.isFav(card.id);
    $("d-fav").textContent = (fav ? "★" : "☆") + ui(" お気に入り"," Favorite");
    $("d-fav").setAttribute("aria-pressed", String(fav));
    $("d-owned").textContent = S.owned(card.id);
    fillOwnStats(card);
    const list = sameNameCards(card).slice(0, 60);
    document.querySelectorAll(".d-same-card").forEach((b,i) => b.classList.toggle("is-owned", Boolean(list[i] && S.owned(list[i].id))));
  }

  function openDetail(card, index, pocket){
    if(detail || busy || !card) return;
    const source = pocket.querySelector(".card-img");
    detail = {card, index, tab:"info"};
    setDetailBusy(true);
    $("scr-binder").inert = true;
    sound("ok");
    fillDetail(card);
    setDetailTab("info");
    const panel = $("detail");
    const slot = $("detail-slot");
    panel.hidden = false;
    const shown = () => {
      binder.setHeldIndex(index);
      slot.style.visibility = "";
      panel.style.opacity = "";
      setDetailBusy(false);
      $("d-close").focus({preventScroll:true});
    };
    if(!S.settings.anim || !source?.naturalWidth){ shown(); return; }
    slot.style.visibility = "hidden";
    panel.style.opacity = "0";
    transferCard(source,rectOf(slot),index,"reverse").catch(() => {}).finally(shown);
  }

  async function transferCard(pocketImage, detailRect, index, direction){
    const pocketRect = rectOf(pocketImage);
    if(!pocketRect.w || !pocketRect.h || !detailRect.w || !detailRect.h) return;
    const movingCard = floatImage(pocketImage.currentSrc || pocketImage.src);
    Object.assign(movingCard.style,{left:pocketRect.x+"px",top:pocketRect.y+"px",
      width:pocketRect.w+"px",height:pocketRect.h+"px",visibility:"hidden"});
    let fade, rim, deadline;
    try{
      // Hand off only after the animation copy can actually paint.
      const ready = await Promise.race([
        movingCard.decode().then(() => true,() => false),
        new Promise(resolve => { deadline = setTimeout(() => resolve(false),200); }),
      ]);
      if(!ready || !pocketImage.isConnected) return;
      binder.setHeldIndex(index);
      $("detail-slot").style.visibility = "hidden";
      movingCard.style.visibility = "";
      const slide = Math.min(pocketRect.h * .6,96);
      const timing = {duration:540,direction,fill:"both",easing:"cubic-bezier(.4,0,.25,1)"};
      fade = $("detail").animate([{opacity:1},{opacity:0}],timing);
      rim = document.createElement("span");
      rim.className = "float-pocket-rim";
      Object.assign(rim.style,{left:pocketRect.x+"px",top:pocketRect.y+"px",width:pocketRect.w+"px"});
      $("float-layer").append(rim);
      rim.animate([{opacity:0},{offset:.55,opacity:0},{offset:.75,opacity:.65},{opacity:0}],timing);
      const motion = movingCard.animate([
        {transform:flyTransform(detailRect,pocketRect)},
        {offset:.62,transform:`translateY(-${slide}px) scale(1,1)`},
        {transform:"translateY(0) scale(1,1)"},
      ],timing);
      await done(motion);
    }finally{
      clearTimeout(deadline);
      movingCard.remove();
      rim?.remove();
      fade?.cancel();
    }
  }

  function setDetailBusy(value){
    busy = value;
    if(value) swipe = null;
    $("detail").inert = value;
    $("detail").setAttribute("aria-busy",String(value));
  }

  function closeDetail(next){
    if(!detail || busy) return;
    const {card, index} = detail;
    setDetailBusy(true);
    if(detail.shown !== card) fillDetail(card);
    sound("back");
    const panel = $("detail");
    const finish = () => {
      panel.hidden = true;
      $("detail-slot").style.visibility = "";
      detail = null;
      binder.showIndex(index, true);
      binder.setHeldIndex(null);
      binder.refreshMarks();
      $("scr-binder").inert = false;
      setDetailBusy(false);
      $("binder-host").focus({preventScroll:true});
      if(next) next();
    };
    const slotImg = $("detail-slot").querySelector("img");
    if(!S.settings.anim || !slotImg){ finish(); return; }
    const from = rectOf(slotImg);
    binder.showIndex(index, true);
    const pocket = binder.pocketFor(index);
    const target = pocket?.querySelector(".card-img");
    if(!target?.naturalWidth){ finish(); return; }
    transferCard(target,from,index,"normal").catch(() => {}).finally(finish);
  }

  function stepDetail(dir){
    if(!detail || busy) return;
    const index = detail.index + dir;
    const card = binder.state.cards[index];
    if(!card) return;
    detail.index = index;
    detail.card = card;
    binder.setHeldIndex(index);
    sound("move");
    fillDetail(card);
    if(!S.settings.anim) return;
    const focused = $("detail").contains(document.activeElement) ? document.activeElement : $("d-close");
    setDetailBusy(true);
    const change = $("detail-slot").animate([{transform:"translateX(" + (dir * 24) + "px)", opacity:.3},{transform:"none", opacity:1}],{duration:200});
    done(change).finally(() => {
      setDetailBusy(false);
      (focused.disabled ? $("d-close") : focused).focus({preventScroll:true});
    });
  }

  /* ---------- collection ---------- */
  function renderCollection(desc){
    $("scr-collection").hidden = false;
    const db = catalogFor(desc), edition = desc.edition;
    const owned = S.ownedIds().map(id => db.byId.get(id)).filter(Boolean);
    const favs = S.favIds().filter(id => db.byId.has(id));
    const copies = owned.reduce((sum,c) => sum + S.owned(c.id), 0);
    const editionLabel = edition ? O.edition(edition).label : "日本語版";
    $("coll-summary").textContent = ui(editionLabel + "　登録 " + owned.length + "種（" + copies + "枚）　お気に入り " + favs.length + "枚",
      `${t(editionLabel)} · ${count(owned.length,"種","unique card")} · ${count(copies,"枚","copy","copies")} · ${count(favs.length,"枚","favorite")}`);
    const sets = db.sets.map(set => Object.assign({set}, setCompletion(set)));
    const started = sets.filter(s => s.owned).sort((a,b) => b.rate - a.rate);
    const rows = [
      {label:"お気に入りファイル", sub:count(favs.length,"枚","card"), ic:"star", open:() => push({type:"binder", name:"FAVORITE", edition, mode:"collection", showMissing:true, source:{kind:"fav"}})},
      {label:"所持カードファイル", sub:count(owned.length,"種","card"), ic:"dex", open:() => push({type:"binder", name:"OWNED", edition, mode:"collection", showMissing:true, source:{kind:"owned"}})},
      {label:"本棚から パックを えらぶ", sub:"コンプ率つき", ic:"shelf", open:() => push({type:"shelf", name:"SHELF", edition, mode:"collection"})},
      ...started.map(s => ({label:s.set.label || s.set.name, sub:s.owned + "/" + s.total, rate:s.rate, color:SERIES_COLOR[s.set.series],
        open:() => openSet(s.set, "collection")})),
    ];
    if(!edition) rows.splice(3,0,{label:"海外版のコレクション", sub:"言語を選ぶ", ic:"globe",
      open:() => openOverseasMenu("collection")});
    desc.rows = rows;
    desc.cursor = Math.min(desc.cursor || 0, rows.length - 1);
    $("coll-list").replaceChildren(...rows.map((row,i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "coll-row" + (i === desc.cursor ? " is-cursor" : "");
      button.innerHTML = (row.ic ? icon(row.ic) : '<span class="coll-dot"></span>') + '<span class="coll-label"></span><span class="coll-sub"></span>' +
        (row.rate != null ? '<span class="hp-bar"><i></i></span>' : "");
      button.querySelector(".coll-label").textContent = t(row.label);
      button.querySelector(".coll-sub").textContent = t(row.sub) + (row.rate != null ? "　" + Math.round(row.rate * 100) + "%" : "");
      if(row.rate != null){
        button.style.setProperty("--rate", Math.max(2, Math.round(row.rate * 100)) + "%");
        button.style.setProperty("--dot", row.color);
        button.classList.toggle("is-low", row.rate < .5);
      }
      button.addEventListener("click",() => { desc.cursor = i; row.open(); });
      return button;
    }));
    $("coll-empty").hidden = started.length > 0;
    hint(coarse ? "タップで ひらく　右スワイプで もどる" : "▲▼ えらぶ　A ひらく　B もどる");
  }

  function setCollCursor(i){
    const desc = current;
    desc.cursor = (i + desc.rows.length) % desc.rows.length;
    document.querySelectorAll(".coll-row").forEach((row,j) => row.classList.toggle("is-cursor", j === desc.cursor));
    const node = document.querySelectorAll(".coll-row")[desc.cursor];
    node.focus({preventScroll:true});
    node.scrollIntoView({block:"nearest"});
    sound("move");
  }

  /* ---------- theme comparison ---------- */
  function renderCompare(desc){
    $("scr-compare").hidden = false;
    const sample = D.latestSet().cards.slice(0,4);
    desc.cursor = desc.cursor ?? THEMES.findIndex(t => t.id === S.settings.theme);
    $("compare-grid").replaceChildren(...THEMES.map((theme,i) => {
      const box = document.createElement("article");
      box.className = "compare-item" + (i === desc.cursor ? " is-cursor" : "");
      box.dataset.theme = theme.id;
      const title = document.createElement("h3");
      title.textContent = t(theme.label);
      const page = document.createElement("div");
      page.className = "mini-binder";
      page.innerHTML = '<div class="binder-rings"><i></i><i></i><i></i></div>';
      const sheet = document.createElement("div");
      sheet.className = "sheet mini-sheet";
      const grid = document.createElement("div");
      grid.className = "pockets";
      sample.forEach(card => {
        const p = document.createElement("div");
        p.className = "pocket";
        const img = document.createElement("img");
        img.className = "card-img"; img.alt = ""; img.referrerPolicy = "no-referrer"; img.src = D.thumb(card, 64);
        p.append(img, Object.assign(document.createElement("span"),{className:"sleeve"}));
        grid.append(p);
      });
      sheet.append(grid);
      page.append(sheet);
      const text = document.createElement("p");
      text.textContent = t(theme.desc);
      const use = document.createElement("button");
      use.type = "button";
      use.className = "chip-btn";
      use.textContent = t(theme.id === S.settings.theme ? "使用中" : "このテーマにする");
      use.addEventListener("click",() => { desc.cursor = i; applyCompare(); });
      box.append(title, page, text, use);
      box.addEventListener("click",event => { if(event.target === use) return; desc.cursor = i; paintCompare(); });
      return box;
    }));
    hint(coarse ? "テーマを タップで えらぶ" : "◀▶ えらぶ　A このテーマにする　B もどる");
  }

  function paintCompare(){
    document.querySelectorAll(".compare-item").forEach((box,i) => box.classList.toggle("is-cursor", i === current.cursor));
    sound("move");
  }

  function applyCompare(){
    S.set("theme", THEMES[current.cursor].id);
    applyTheme();
    sound("ok");
    renderCompare(current);
  }

  /* ---------- input ---------- */
  function editing(target){
    return target && target.matches && target.matches("input, select, textarea");
  }

  function action(key, event){
    if(busy) return false;
    if(detail){
      if(key === "Escape" || key === "b") closeDetail();
      else if(key === "ArrowLeft") stepDetail(-1);
      else if(key === "ArrowRight") stepDetail(1);
      else if(key === "PageUp" || key === "q" || key === "Q") stepDetailTab(-1);
      else if(key === "PageDown" || key === "e" || key === "E") stepDetailTab(1);
      else return false;
      return true;
    }
    if(!current) return false;
    if(key === "Escape"){ back(); return true; }
    if(key === "Home"){ goHome(); return true; }
    if(key === "Select"){ openSearch(); return true; }
    if(key === "q" || key === "Q") key = "PageUp";
    if(key === "e" || key === "E") key = "PageDown";
    const t = current.type;
    if(t === "video" && key === "Enter"){ (document.querySelector(".video-tile") || $("video-load")).click(); return true; }
    if(t === "list"){
      if(key === "ArrowUp") setListCursor(current.cursor - 1);
      else if(key === "ArrowDown") setListCursor(current.cursor + 1);
      else if((key === "ArrowLeft" || key === "ArrowRight") && current._items[current.cursor].change){
        current._items[current.cursor].change(key === "ArrowLeft" ? -1 : 1); sound("move"); renderList(current);
      }
      else if(key === "Enter") activate();
      else if((key === "PageUp" || key === "PageDown") && current.paged) turnMenuPage(key === "PageUp" ? -1 : 1);
      else return false;
      return true;
    }
    if(t === "shelf"){
      const d = {ArrowUp:[-1,0], ArrowDown:[1,0], ArrowLeft:[0,-1], ArrowRight:[0,1]}[key];
      if(d) setShelfCursor(current.row + d[0], d[0] ? current.col : current.col + d[1]);
      else if(key === "PageUp" || key === "PageDown") switchShelf(key === "PageUp" ? "pack" : "artist");
      else if(key === "Enter"){ if(current.rows.length) openSet(current.rows[current.row].sets[current.col], current.mode); }
      else return false;
      return true;
    }
    if(t === "collection"){
      if(key === "ArrowUp") setCollCursor(current.cursor - 1);
      else if(key === "ArrowDown") setCollCursor(current.cursor + 1);
      else if(key === "Enter") current.rows[current.cursor].open();
      else return false;
      return true;
    }
    if(t === "compare"){
      if(key === "ArrowLeft" || key === "ArrowUp"){ current.cursor = (current.cursor + 2) % 3; paintCompare(); }
      else if(key === "ArrowRight" || key === "ArrowDown"){ current.cursor = (current.cursor + 1) % 3; paintCompare(); }
      else if(key === "Enter") applyCompare();
      else return false;
      return true;
    }
    if(t === "binder"){
      if(!$("search-drawer").hidden) return false;
      if(binder.hasCover()){
        if(key === "Enter" || key === "ArrowRight"){ sound("flip"); binder.openCover(); return true; }
        return false;
      }
      const d = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]}[key];
      if(d) binder.moveCursor(d[0], d[1]);
      else if(key === "PageDown") binder.next();
      else if(key === "PageUp") binder.prev();
      else if(key === "Enter") binder.openCursor();
      else return false;
      return true;
    }
    return false;
  }

  // A gesture that began during a transition stays blocked until its click or cancellation,
  // even if the animation finishes while the pointer is still held down.
  const blockedPresses = new Set();
  function guardTransitionInput(event){
    const {type,pointerId} = event;
    if(type === "keydown" && (event.altKey || event.ctrlKey || event.metaKey)) return;
    if(type === "pointerdown") blockedPresses.delete(pointerId);
    const wasBlocked = blockedPresses.has(pointerId);
    if(type === "click" || type === "pointercancel") blockedPresses.delete(pointerId);
    else if(busy && (type === "pointerdown" || type === "pointerup")) blockedPresses.add(pointerId);
    if(!busy && !wasBlocked) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  for(const event of ["pointerdown","pointerup","pointercancel","click","keydown"]){
    document.addEventListener(event,guardTransitionInput,true);
  }

  document.addEventListener("keydown",event => {
    if(event.altKey || event.ctrlKey || event.metaKey) return;
    if(editing(event.target)){
      if(event.key === "Escape"){ event.preventDefault(); if(!$("search-drawer").hidden) toggleDrawer(false); else event.target.blur(); }
      return;
    }
    if(event.key === "Enter" && event.target.matches("button, a") && !event.target.closest("#navi-list") &&
      !event.target.matches(".spine,.coll-row,#binder-host")) return;
    if(action(event.key, event)) event.preventDefault();
  });

  $("pad").addEventListener("click",event => {
    const button = event.target.closest("[data-key]");
    if(button) action(button.dataset.key);
  });

  let swipe = null;
  screen.addEventListener("pointerdown",event => {
    if(current?.type === "binder" || detail) return;
    swipe = {x:event.clientX, y:event.clientY};
  });
  screen.addEventListener("pointerup",event => {
    if(!swipe) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
    swipe = null;
    if(Math.abs(dx) > 70 && Math.abs(dy) < 50 && current?.paged) turnMenuPage(dx < 0 ? 1 : -1);
    else if(dx > 70 && Math.abs(dy) < 50) back();
  });
  $("detail").addEventListener("pointerdown",event => { swipe = {x:event.clientX, y:event.clientY, detail:true}; });
  $("detail").addEventListener("pointerup",event => {
    if(!swipe?.detail) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
    swipe = null;
    if(Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) stepDetail(dx < 0 ? 1 : -1);
    else if(dy > 80) closeDetail();
  });

  /* ---------- wiring ---------- */
  $("search-toggle").addEventListener("click",() => toggleDrawer($("search-drawer").hidden));
  $("binder-back").addEventListener("click",() => { if(!$("search-drawer").hidden) toggleDrawer(false, true); back(); });
  $("shelf-q").addEventListener("input", filterShelf);
  $("overseas-search").addEventListener("click", () => openOverseasSearch(current.edition));
  document.querySelectorAll("[data-navi-shortcut]").forEach(link=>link.addEventListener("click",event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();openPage(link.textContent.trim(),link.href);
  }));
  $("overseas-home-link")?.addEventListener("click", event => {
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openOverseasMenu("dex");
  });
  document.querySelectorAll("[data-shelf]").forEach(tab => tab.addEventListener("click",() => switchShelf(tab.dataset.shelf)));
  $("shelf-q").addEventListener("keydown",event => {
    if(event.key !== "Enter") return;
    event.preventDefault();
    $("shelf-q").blur();
    if(current?.rows?.length) openSet(current.rows[current.row].sets[current.col], current.mode);
  });
  $("search-drawer").addEventListener("submit", runSearch);
  $("q-mode").addEventListener("change", syncSearchFields);
  $("q-cancel").addEventListener("click",() => toggleDrawer(false));
  $("prev-page").addEventListener("click",() => binder.prev());
  $("next-page").addEventListener("click",() => binder.next());
  $("page-input").addEventListener("change",() => {
    const page = Math.floor(Number($("page-input").value));
    if(page >= 1) binder.goPage(Math.min(page, binder.info().pages));
    else updatePager(binder.info());
  });
  $("show-missing").addEventListener("change",() => { binderSource.showMissing = $("show-missing").checked; loadBinder(binderSource, true); });
  document.querySelectorAll("[data-pockets]").forEach(button => button.addEventListener("click",() => {
    S.set("pockets", Number(button.dataset.pockets)); applyTheme(); sound("ok"); binder.setPockets(S.settings.pockets);
  }));
  document.querySelectorAll("[data-theme-set]").forEach(button => button.addEventListener("click",() => {
    S.set("theme", button.dataset.themeSet); applyTheme(); sound("ok"); binder?.refresh();
  }));
  $("d-close").addEventListener("click", () => closeDetail());
  $("d-link").addEventListener("click", event => {
    if(event.currentTarget.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const link = event.currentTarget.href;
    const label = event.currentTarget.textContent;
    closeDetail(() => openPage(label, link));
  });
  $("d-japanese").addEventListener("click", event => {
    if(event.currentTarget.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const link = event.currentTarget.href;
    closeDetail(() => openPage("対応する日本語版",link));
  });
  $("d-prev").addEventListener("click",() => stepDetail(-1));
  $("d-next").addEventListener("click",() => stepDetail(1));
  // own / favourite act on the card on screen (it may be a same-name card being browsed)
  const shownCard = () => detail.shown || detail.card;
  $("d-fav").addEventListener("click",() => { S.toggleFav(shownCard().id); sound("ok"); paintOwn(shownCard()); });
  $("d-plus").addEventListener("click",() => { S.setOwned(shownCard().id, S.owned(shownCard().id) + 1); sound("move"); paintOwn(shownCard()); });
  $("d-minus").addEventListener("click",() => { S.setOwned(shownCard().id, S.owned(shownCard().id) - 1); sound("move"); paintOwn(shownCard()); });
  $("detail").addEventListener("click",event => { if(event.target === $("detail")) closeDetail(); });
  function goHome(){
    if(busy || detail || !stack.length) return;
    busy = true;
    sound("back");
    const root = stack[0];
    stack.length = 0;
    wipe(() => showScreen(root)).finally(() => { busy = false; focusScreen(); });
  }

  // SELECT: open the search terminal (from anywhere)
  function openSearch(){
    if(detail) return;
    if(current?.type === "binder" && canSearch(current)){ toggleDrawer($("search-drawer").hidden); return; }
    if(current?.type === "shelf"){ $("shelf-q").focus(); return; }
    needData(() => push({type:"binder", name:"ZUKAN", source:{kind:"search", query:defaultQuery()}}));
  }

  $("logo-home").addEventListener("click", goHome);
  $("page-back").addEventListener("click", back);
  $("video-back").addEventListener("click", back);
  $("video-load").addEventListener("click", () => loadVideo());
  $("video-more").addEventListener("click", () => loadVideoPage(current));
  document.querySelectorAll(".d-tab").forEach(tab => tab.addEventListener("click",() => {
    const at = DTABS.indexOf(detail?.tab || "info"), to = DTABS.indexOf(tab.dataset.dtab);
    setDetailTab(tab.dataset.dtab, to >= at ? 1 : -1);
  }));
  document.querySelectorAll(".d-shoulder").forEach(b => b.addEventListener("click",() => stepDetailTab(Number(b.dataset.dstep))));

  applyLanguage();
  applyTheme();
  tick();
  setInterval(tick, 15000);
  showScreen({type:"list", name:"MENU", items:null});
  const initialView=new URLSearchParams(location.search).get("view");
  if(initialView==="overseas")openOverseasMenu("dex");
  else if(initialView==="collection")needData(()=>push({type:"collection",name:"COLLECTION"}));
  // card data is only JSON (no images): warm it after the first paint for the records panel.
  setTimeout(() => D.load().then(() => { if(current?.type === "list") records(); }, () => {}), 300);
  focusScreen();
})();
