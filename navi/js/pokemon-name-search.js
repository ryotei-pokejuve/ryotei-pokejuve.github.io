(function(root){
  "use strict";

  const suffixPattern = /^(.*?)\s*(vmax|vstar|ex|gx|v)$/i;
  let names;

  function key(value){
    return value.normalize("NFKD")
      .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
      .normalize("NFC")
      .replace(/[’‘]/g, "'")
      .replace(/\s+/g, " ")
      .trim().toLowerCase();
  }

  function index(){
    const entries = new Map();
    for(const [japanese,...aliases] of root.RN_POKEMON_NAME_DATA || []){
      for(const alias of aliases){
        const term = key(alias);
        // Leave collisions untouched instead of guessing which species the user meant.
        if(!entries.has(term)) entries.set(term,japanese);
        else if(entries.get(term) !== japanese) entries.set(term,null);
      }
    }
    return entries;
  }

  function japaneseQuery(query){
    if(typeof query !== "string" || !query.trim()) return query;
    names ||= index();
    const term = key(query);
    if(names.has(term)) return names.get(term) || query;

    const suffix = suffixPattern.exec(term);
    const species = suffix && names.get(suffix[1].trim());
    if(!species) return query;
    return species + (suffix[2] === "ex" ? "ex" : suffix[2].toUpperCase());
  }

  root.RN_POKEMON_NAMES = {japaneseQuery};
})(window);
