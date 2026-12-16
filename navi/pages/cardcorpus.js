(function(){
  "use strict";

  var base = "https://pokemon.cardcorpus.com/v1/";
  var setLinksUrl = new URL("data/overseas-set-links.json", document.currentScript.src);
  var slug = /^[a-z0-9][a-z0-9-]*$/;
  var setIdPattern = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/;
  var cardIdPattern = /^[a-z0-9][a-z0-9._-]*$/i;
  var requests = new Map();

  function get(path, timeout = 6000){
    if(!requests.has(path)){
      var request = fetch(base + path + ".json", {
        signal: AbortSignal.timeout(timeout),
        referrerPolicy: "no-referrer"
      }).then(function(response){
        if(response.status === 404) return null;
        if(!response.ok) throw new Error("CardCorpus: " + response.status);
        return response.json();
      }).catch(function(error){
        requests.delete(path);
        throw error;
      });
      requests.set(path, request);
    }
    return requests.get(path);
  }

  function clean(value){
    return String(value || "").normalize("NFKC").trim();
  }

  function numberKey(value){
    return clean(value).replace(/\s/g, "").toUpperCase().split("/").map(function(part){
      return part.replace(/^0+(?=\d)/, "");
    }).join("/");
  }

  async function getJapaneseSet(setCode){
    if(!clean(setCode)) return null;
    var index = await get("sets/japanese");
    var sets = (index?.sets || []).filter(function(set){
      return clean(set.code).toUpperCase() === clean(setCode).toUpperCase() &&
        setIdPattern.test(set.id) && set.id.startsWith("japanese/");
    });
    if(sets.length !== 1) return null;

    var set = await get("sets/" + sets[0].id);
    return set?.id === sets[0].id && set.language === "ja" ? set : null;
  }

  async function findJapanesePrint(name, setCode, number){
    var wanted = numberKey(number);
    if(!clean(name) || !wanted) return null;
    var set = await getJapaneseSet(setCode);
    if(!set) return null;
    var matches = (set.cards || []).filter(function(card){
      if(clean(card.name) !== clean(name)) return false;
      var printed = numberKey(card.number?.printed);
      return wanted === printed || (!wanted.includes("/") && wanted === numberKey(card.number?.short));
    });
    return matches.length === 1 ? {setId: set.id, card: matches[0]} : null;
  }

  function imageUrl(image, width = 240){
    return /^[a-f0-9]{32}$/.test(image) ? "https://img.cardcorpus.com/s1/" + width + "/" + image + ".avif" : "";
  }

  async function getJapaneseVariants(name, setCode, number){
    var match = await findJapanesePrint(name, setCode, number);
    var variants = match?.card.variants || [];
    if(variants.length < 2) return [];
    var labels = {
      "non-holo": "通常版（ノンホロ）",
      "holo": "ホロ",
      "reverse-holo": "ミラー",
      "poke-ball": "モンスターボール柄ミラー",
      "master-ball": "マスターボール柄ミラー"
    };
    return variants.map(function(variant){
      var front = variant.picture?.front;
      return {
        name: labels[variant.id] || variant.name,
        image: front?.of ? "" : imageUrl(front?.image, 480)
      };
    });
  }

  function externalCardUrl(setId, cardId){
    return "https://pennysleeve.app/sets/" + setId + "/" + encodeURIComponent(cardId);
  }

  async function linkedPrints(setId, card){
    var paintingId = card?.painting?.id;
    if(typeof paintingId !== "string" || !slug.test(paintingId)) return [];

    var painting = await get("paintings/" + paintingId);
    var prints = painting?.prints;
    var pointers = prints?.[setId]?.[card.id]?.links?.counterparts;
    return Object.values(pointers || {}).flatMap(function(pointer){
      if(pointer?.$kind !== "card" || !setIdPattern.test(pointer.set) ||
        typeof pointer.id !== "string" || !cardIdPattern.test(pointer.id)) return [];
      var print = prints[pointer.set]?.[pointer.id];
      if(!print?.name || !print.language) return [];
      return [{
        id: pointer.id,
        language: print.language,
        name: print.name,
        number: print.number?.printed || print.number?.short || "",
        shortNumber: print.number?.short || "",
        catalog: pointer.set.split("/")[0],
        setId: pointer.set,
        url: externalCardUrl(pointer.set, pointer.id),
        image: imageUrl(print.picture?.front?.image)
      }];
    });
  }

  async function getCounterparts(name, setCode, number){
    var source = await findJapanesePrint(name, setCode, number);
    if(!source) return [];
    var variants = (await linkedPrints(source.setId, source.card)).filter(function(print){ return print.language !== "ja"; });
    var catalogs = [...new Set(variants.map(function(variant){ return variant.catalog; }))];
    var indexes = await Promise.allSettled(catalogs.map(function(catalog){ return get("sets/" + catalog); }));
    var setNames = new Map();
    indexes.forEach(function(result){
      if(result.status !== "fulfilled") return;
      (result.value?.sets || []).forEach(function(set){ setNames.set(set.id, set.name); });
    });
    var featured = ["en", "ko", "zh-Hant", "zh-Hans"];
    function rank(language){
      var index = featured.indexOf(language);
      return index === -1 ? featured.length : index;
    }
    variants.sort(function(a, b){ return rank(a.language) - rank(b.language); });
    return variants.map(function(variant){
      return {...variant, setName: setNames.get(variant.setId) || ""};
    });
  }

  function englishCardUrl(setId, cardId){
    return "overseas.html?" + new URLSearchParams({set: setId, id: cardId});
  }

  async function getCatalog(catalog, language){
    if(!slug.test(catalog)) throw new Error("CardCorpus: Invalid catalog");
    var results = await Promise.all([get("sets/" + catalog), get("cards/" + catalog, 25000)]);
    if(!Array.isArray(results[0]?.sets) || !Array.isArray(results[1]?.cards)){
      throw new Error("CardCorpus: Catalog unavailable");
    }
    return {
      sets: results[0].sets,
      cards: results[1].cards.filter(function(card){ return card.language === language; })
    };
  }

  function getEnglishCatalog(){ return getCatalog("english", "en"); }

  async function getJapaneseSearchData(){
    var loaded = await Promise.allSettled([
      get("cards/japanese", 25000), get("pokemon", 15000), get("sets/japanese"),
      fetch(setLinksUrl).then(function(response){
        if(!response.ok) throw new Error("Overseas set links unavailable");
        return response.json();
      }), get("sets/english")
    ]);
    var [cards, pokemon, sets, setLinks, english] = loaded.map(function(result){ return result.value; });
    setLinks ||= {};
    var partial = loaded.some(function(result){ return !result.value; });
    var pending = sets && loaded[3].status === "fulfilled"
      ? (english?.sets || []).filter(function(set){
        return set.linkCount && !Object.hasOwn(setLinks, set.id) &&
          setIdPattern.test(set.id) && set.id.startsWith("english/");
      }) : [];
    for(var start = 0; start < pending.length; start += 4){
      var batch = pending.slice(start, start + 4);
      var details = await Promise.allSettled(batch.map(function(set){ return get("sets/" + set.id); }));
      details.forEach(function(result, index){
        if(!result.value){ partial = true; return; }
        setLinks[batch[index].id] = (result.value?.links || []).filter(function(link){
          return link.catalog === "japanese" && link.sameCardCount > 0 &&
            ["equivalent", "merged_into", "subset_of"].includes(link.relation);
        }).map(function(link){ return link.id; });
      });
    }
    return {
      cards: cards?.cards || [], species: pokemon?.species || [], sets: sets?.sets || [],
      setLinks: setLinks, partial: partial
    };
  }

  async function getCatalogCard(setId, cardId, language){
    if(!setIdPattern.test(setId) ||
      typeof cardId !== "string" || !cardIdPattern.test(cardId)) return null;
    var set = await get("sets/" + setId);
    if(set?.id !== setId) return null;
    var card = set.cards.find(function(print){ return print.id === cardId && print.language === language; });
    return card ? {set: set, card: card} : null;
  }

  function getEnglishCard(setId, cardId){
    return String(setId).startsWith("english/") ? getCatalogCard(setId, cardId, "en") : Promise.resolve(null);
  }

  async function getJapaneseCounterpart(setId, englishCard){
    var variants = await linkedPrints(setId, englishCard);
    var print = variants.find(function(variant){
      return variant.catalog === "japanese" && variant.language === "ja";
    });
    if(!print) return null;
    var set = await get("sets/" + print.setId);
    return {...print, setName: set?.name || "", setCode: set?.code || ""};
  }

  window.CARD_CORPUS = {
    getJapaneseSet, findJapanesePrint, getJapaneseVariants, getCounterparts, getEnglishCatalog, getEnglishCard,
    getJapaneseCounterpart, getJapaneseSearchData, getCatalog, getCatalogCard, externalCardUrl, englishCardUrl, imageUrl, numberKey
  };
})();
