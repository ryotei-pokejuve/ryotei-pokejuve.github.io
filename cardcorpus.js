(function(){
  "use strict";

  var base = "https://pokemon.cardcorpus.com/v1/";
  var slug = /^[a-z0-9][a-z0-9-]*$/;
  var setIdPattern = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/;
  var requests = new Map();

  function get(path){
    if(!requests.has(path)){
      var request = fetch(base + path + ".json", {
        signal: AbortSignal.timeout(6000),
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

  async function findJapanesePrint(name, setCode, number){
    var wanted = numberKey(number);
    if(!clean(name) || !clean(setCode) || !wanted) return null;

    var index = await get("sets/japanese");
    var sets = (index?.sets || []).filter(function(set){
      return clean(set.code).toUpperCase() === clean(setCode).toUpperCase() &&
        setIdPattern.test(set.id) && set.id.startsWith("japanese/");
    });
    if(sets.length !== 1) return null;

    var set = await get("sets/" + sets[0].id);
    if(set?.id !== sets[0].id || set.language !== "ja") return null;
    var matches = (set.cards || []).filter(function(card){
      if(clean(card.name) !== clean(name)) return false;
      var printed = numberKey(card.number?.printed);
      return wanted === printed || (!wanted.includes("/") && wanted === numberKey(card.number?.short));
    });
    return matches.length === 1 ? {setId: set.id, card: matches[0]} : null;
  }

  async function getCounterparts(name, setCode, number){
    var source = await findJapanesePrint(name, setCode, number);
    var paintingId = source?.card.painting?.id;
    if(typeof paintingId !== "string" || !slug.test(paintingId)) return [];

    var painting = await get("paintings/" + paintingId);
    var prints = painting?.prints;
    var pointers = prints?.[source.setId]?.[source.card.id]?.links?.counterparts;
    var variants = Object.values(pointers || {}).flatMap(function(pointer){
      if(pointer?.$kind !== "card" || !setIdPattern.test(pointer.set) ||
        typeof pointer.id !== "string" || !/^[a-z0-9][a-z0-9._-]*$/i.test(pointer.id)) return [];
      var print = prints[pointer.set]?.[pointer.id];
      if(!print?.name || !print.language || print.language === "ja") return [];
      var image = print.picture?.front?.image;
      return [{
        language: print.language,
        name: print.name,
        number: print.number?.printed || print.number?.short || "",
        catalog: pointer.set.split("/")[0],
        setId: pointer.set,
        url: "https://pennysleeve.app/sets/" + pointer.set + "/" + encodeURIComponent(pointer.id),
        image: /^[a-f0-9]{32}$/.test(image) ? "https://img.cardcorpus.com/s1/240/" + image + ".avif" : ""
      }];
    });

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

  window.CARD_CORPUS = {findJapanesePrint: findJapanesePrint, getCounterparts: getCounterparts};
})();
