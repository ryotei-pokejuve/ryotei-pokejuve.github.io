(function(root){
  "use strict";
  const corpus = root.CARD_CORPUS, filters = root.OVERSEAS_SEARCH;
  const db = {sets:[], cards:[], series:[], byId:new Map(), byName:new Map(), rarities:[], partial:false};
  let loading, index;

  function load(){
    if(loading) return loading;
    loading = Promise.all([corpus.getEnglishCatalog(), corpus.getJapaneseSearchData()]).then(([catalog,japanese]) => {
      index = filters.buildIndex(japanese);
      const setMap = new Map(catalog.sets.map(source => {
        const info = index.packInfo(source);
        return [source.id, {
          key:source.id, edition:"en", name:source.name, label:info.label, search:info.search,
          japaneseName:info.name, code:source.code || "", series:info.era || source.era?.name || "その他",
          date:source.released?.date || "", cards:[],
        }];
      }));
      for(const raw of catalog.cards){
        const set = setMap.get(raw.set);
        if(!set) continue;
        const id = "en:" + raw.set + ":" + raw.id;
        if(db.byId.has(id)) continue;
        const number = raw.number?.printed || raw.number?.short || "";
        const card = {
          id, edition:"en", raw, set, name:raw.name, japaneseName:index.cardLabel(raw), number,
          numberKey:corpus.numberKey(number), shortKey:corpus.numberKey(raw.number?.short),
          rarity:filters.rarityId(raw), image:corpus.imageUrl(raw.picture?.front?.image,480),
          thumbnail:corpus.imageUrl(raw.picture?.front?.image,240),
          category:({pokemon:"ポケモン", trainer:"トレーナーズ", energy:"エネルギー"})[raw.cardType],
        };
        set.cards.push(card);
        db.byId.set(id,card);
      }
      db.sets = [...setMap.values()].filter(set => set.cards.length)
        .sort((a,b)=>(b.date || "").localeCompare(a.date || "") || a.name.localeCompare(b.name));
      if(!db.sets.length) throw new Error("Empty English catalog");
      db.sets.forEach((s,i) => { s.count = s.cards.length; s.index = i; });
      db.cards = db.sets.flatMap(set => set.cards);
      db.cards.forEach((card,i) => {
        card.order = i;
        const same = db.byName.get(card.name);
        if(same) same.push(card);
        else db.byName.set(card.name,[card]);
      });
      db.series = [...new Set(db.sets.map(set => set.series))];
      db.rarities = [...new Set(db.cards.map(card => card.rarity))]
        .sort((a,b)=>filters.rarityLabel(a).localeCompare(filters.rarityLabel(b),"ja"));
      db.partial = japanese.partial;
      return db;
    }).catch(error => { loading = null; db.byId.clear(); db.byName.clear(); throw error; });
    return loading;
  }

  function search(query){
    const nameMatches = index.matchName(query.name);
    const number = corpus.numberKey(query.number);
    const cards = query.set ? db.sets.find(set => set.key === query.set)?.cards || [] : db.cards;
    return cards.filter(card => (!query.rarity || card.rarity === query.rarity) &&
      (!number || card.numberKey === number || card.shortKey === number) && nameMatches(card.raw));
  }

  root.RN_ENGLISH = {db,load,search,rarityLabel:filters.rarityLabel};
})(window);
