(function(root){
  "use strict";
  const corpus = root.CARD_CORPUS, filters = root.OVERSEAS_SEARCH;
  const editions = [
    ["en","english","en","英語版"],
    ["zh-hans","zh-hans","zh-Hans","中国語（簡体字）"],
    ["zh-hant","zh-hant","zh-Hant","中国語（繁体字）"],
    ["korean","korean","ko","韓国語版"],
    ["thai","thai","th","タイ語版"],
    ["indonesian","indonesian","id","インドネシア語版"],
    ["french","french","fr","フランス語版"],
    ["german","german","de","ドイツ語版"],
    ["italian","italian","it","イタリア語版"],
    ["spanish","spanish","es","スペイン語版"],
    ["latin-american-spanish","latin-american-spanish","es-419","スペイン語版（中南米）"],
    ["portuguese","portuguese","pt","ポルトガル語版"],
    ["dutch","dutch","nl","オランダ語版"],
    ["russian","russian","ru","ロシア語版"],
    ["polish","polish","pl","ポーランド語版"],
  ].map(([id,catalog,language,label]) => ({id,catalog,language,label}));
  const byEdition = new Map(editions.map(edition => [edition.id,edition]));
  const loaded = new Map(), pending = new Map();
  let aliases;

  function load(id){
    if(loaded.has(id)) return Promise.resolve(loaded.get(id));
    if(pending.has(id)) return pending.get(id);
    const edition = byEdition.get(id);
    aliases ||= corpus.getJapaneseSearchData();
    const task = Promise.all([corpus.getCatalog(edition.catalog,edition.language), aliases]).then(([catalog,japanese]) => {
      const index = filters.buildIndex(japanese);
      const db = {index, sets:[], cards:[], series:[], byId:new Map(), byName:new Map(), rarities:[], partial:japanese.partial};
      const setMap = new Map(catalog.sets.map(source => {
        const info = index.packInfo(source);
        return [source.id, {
          key:source.id, edition:id, name:source.name, label:info.label, search:info.search,
          japaneseName:info.name, code:source.code || "", series:info.era || source.era?.name || "その他",
          date:source.released?.date || "", cards:[],
        }];
      }));
      for(const raw of catalog.cards){
        const set = setMap.get(raw.set);
        if(!set) continue;
        const cardId = edition.id + ":" + raw.set + ":" + raw.id;
        if(db.byId.has(cardId)) continue;
        const number = raw.number?.printed || raw.number?.short || "";
        const card = {
          id:cardId, edition:id, raw, set, name:raw.name, japaneseName:index.cardLabel(raw), number,
          numberKey:corpus.numberKey(number), shortKey:corpus.numberKey(raw.number?.short),
          rarity:filters.rarityId(raw), image:corpus.imageUrl(raw.picture?.front?.image,480),
          thumbnail:corpus.imageUrl(raw.picture?.front?.image,240),
          category:({pokemon:"ポケモン", trainer:"トレーナーズ", energy:"エネルギー"})[raw.cardType],
        };
        set.cards.push(card);
        db.byId.set(cardId,card);
      }
      db.sets = [...setMap.values()].filter(set => set.cards.length)
        .sort((a,b)=>(b.date || "").localeCompare(a.date || "") || a.name.localeCompare(b.name));
      if(!db.sets.length) throw new Error("Empty overseas catalog");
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
      loaded.set(id, db);
      return db;
    }).finally(() => pending.delete(id));
    pending.set(id,task);
    return task;
  }

  function search(id, query){
    const db = loaded.get(id);
    const nameMatches = db.index.matchName(query.name);
    const number = corpus.numberKey(query.number);
    const cards = query.set ? db.sets.find(set => set.key === query.set)?.cards || [] : db.cards;
    return cards.filter(card => (!query.rarity || card.rarity === query.rarity) &&
      (!number || card.numberKey === number || card.shortKey === number) && nameMatches(card.raw));
  }

  root.RN_OVERSEAS = {editions, edition:id=>byEdition.get(id), data:id=>loaded.get(id),load,search,rarityLabel:filters.rarityLabel};
})(window);
