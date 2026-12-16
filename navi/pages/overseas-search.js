(function(){
  "use strict";

  const rarityNames = {
    "Common": "コモン（C）",
    "Uncommon": "アンコモン（U）",
    "Rare": "レア（R）",
    "Holo Rare": "ホロレア",
    "Double Rare": "ダブルレア（RR）",
    "Ultra Rare": "ウルトラレア",
    "Secret Rare": "シークレットレア",
    "Illustration Rare": "アートレア相当（AR）",
    "Special Illustration Rare": "スペシャルアートレア相当（SAR）",
    "Hyper Rare": "ハイパーレア",
    "ACE SPEC Rare": "ACE SPEC",
    "Shiny Rare": "色違いレア",
    "Shiny Ultra Rare": "色違いウルトラレア",
    "Radiant Rare": "かがやくポケモン",
    "Amazing Rare": "アメイジングレア",
    "Rainbow Rare": "レインボーレア",
    "Prism Rare": "プリズムスター",
    "Classic Collection": "クラシックコレクション",
    "Promo": "プロモ",
    "Pikachu Rare": "ピカチュウレア",
    "Gold Star": "ポケモン☆",
    "LEGEND": "ポケモンLEGEND",
    "Shining Rare": "ひかるポケモン",
    "Mega Hyper Rare": "メガハイパーレア（MHR）",
    "Mega Attack Rare": "メガアタックレア（MAR）",
    "Black White Rare": "ブラックホワイトレア（BWR）",
    "RGB Rare": "RGBレア",
    "Futuristic Rare": "フューチャリスティックレア",
    "unmarked": "レアリティ表記なし",
    "unknown": "レアリティ不明"
  };
  const setTypes = {
    expansion:"拡張パック", special_expansion:"特別拡張パック",
    deck:"構築デッキ", promo:"プロモ", prize:"大会・景品",
    energy:"エネルギー", box:"ボックス", tie_in:"コラボ"
  };
  const eras = {
    "black-white":"ブラックホワイト", "call-of-legends":"コール・オブ・レジェンズ",
    "diamond-pearl":"ダイヤモンドパール", "e-card-series":"カードe",
    "ex-ruby-sapphire":"ルビーサファイア", "heartgold-soulsilver":"ハートゴールドソウルシルバー",
    "legendary-collection":"レジェンダリーコレクション", "mega-evolution":"メガ進化 MEGA",
    "neo-series":"ネオ", "original-series":"初期 旧裏", platinum:"プラチナ",
    "scarlet-violet":"スカーレットバイオレット", "sun-moon":"サンムーン",
    "sword-shield":"ソードシールド", xy:"XY"
  };
  const packAliases = {
    "english/scarlet-violet-151": ["ポケカ151"],
    "english/30th-celebration": ["30周年", "30周年記念"]
  };
  const knownSetNames = {"japanese/aura-seeker":"ハドウシーカー"};

  function key(value){
    return String(value || "").normalize("NFKD").replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
      .normalize("NFC").replace(/[ぁ-ゖ]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60))
      .replace(/[’‘]/g, "'").trim().toLowerCase();
  }

  function compactKey(text){
    return key(text).replace(/[\s&・･＆]/g, "");
  }

  function rarityId(card){
    return card.rarity === null ? "unmarked" : (card.rarity || "unknown");
  }

  function rarityLabel(id){
    const label = rarityNames[id];
    if(!label) return id;
    if(id === "unknown" || id === "unmarked") return label;
    return label + " / " + id;
  }

  function buildIndex({cards, species, sets, setLinks}){
    const japaneseNames = new Map();
    function add(english, japanese){
      if(!english || !/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(japanese)) return;
      const id = key(english);
      if(!japaneseNames.has(id)) japaneseNames.set(id, new Set());
      japaneseNames.get(id).add(japanese);
    }
    for(const card of cards) add(card.englishName, card.name);
    for(const pokemon of species) add(pokemon.names?.en || pokemon.name, pokemon.names?.ja);

    const japaneseSets = new Map(sets.map(set => [set.id, set]));
    const englishSetNames = new Map();
    for(const set of sets){
      if(!set.englishName) continue;
      const en = compactKey(set.englishName);
      if(!englishSetNames.has(en)) englishSetNames.set(en, []);
      englishSetNames.get(en).push(set.id);
    }

    function packInfo(set){
      const exactNameMatches = englishSetNames.get(compactKey(set.englishName || set.name)) || [];
      const ids = new Set([...(setLinks[set.id] || []), ...exactNameMatches]);
      const related = [...ids].map(id => japaneseSets.get(id)).filter(Boolean);
      const names = [...new Set(related.map(item => knownSetNames[item.id] || item.name)
        .filter(name => /[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(name)))];
      const type = setTypes[set.type] || "";
      const era = eras[set.era?.id?.split("/").at(-1)] || "";
      return {
        name: names[0] || "",
        era,
        label: (names.length ? names[0] + " / " : (type ? type + " · " : "")) +
          set.name + (set.code ? " (" + set.code + ")" : ""),
        search: compactKey([set.name, set.englishName, set.code, type, era, ...names, ...(packAliases[set.id] || []), ...related.map(item => item.code)].filter(Boolean).join(" "))
      };
    }

    function nameAliases(card){
      return japaneseNames.get(key(card.englishName || card.name)) || new Set();
    }

    function cardLabel(card){
      const aliases = nameAliases(card);
      return aliases.size === 1 ? aliases.values().next().value : "";
    }

    function matchName(query){
      const wanted = compactKey(query);
      if(!wanted) return () => true;
      const speciesNames = species.filter(value => compactKey(value.names?.ja).includes(wanted))
        .map(value => key(value.names?.en || value.name))
        .filter(Boolean).map(name => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      const speciesMatch = speciesNames.length
        ? new RegExp("(?:^|[^a-z0-9])(?:" + speciesNames.join("|") + ")(?=$|[^a-z0-9])") : null;
      return card => compactKey([card.name, card.subtitle].filter(Boolean).join(" ")).includes(wanted) ||
        compactKey(card.englishName).includes(wanted) ||
        [...nameAliases(card)].some(name => compactKey(name).includes(wanted)) ||
        Boolean(speciesMatch?.test(key(card.englishName || card.name)));
    }

    return {packInfo, cardLabel, matchName};
  }

  window.OVERSEAS_SEARCH = {buildIndex, compactKey, rarityId, rarityLabel};
})();
