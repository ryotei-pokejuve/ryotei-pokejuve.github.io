"""Read a deck from an official pokemon-card.com deck code (read-only) and match it to the catalog.

The official deck page lists every card with an official id, a count and a name. Pokémon names
carry the set code and number, e.g. "パオジアンex(SV2P 028/071)", so they match one catalog card.
Trainers and energy are listed by name only; the set folder in their official image path picks
the printing when it is unique, otherwise the newest catalog printing with that name is used.
"""

from functools import lru_cache
import json
from pathlib import Path
import re

from deck_sale_quote import collector_number, fetch, normalize

DATA = Path(__file__).resolve().parents[1] / "navi/data"
CODE = re.compile(r"[0-9A-Za-z]{6}-[0-9A-Za-z]{6}-[0-9A-Za-z]{6}")
PAGE = "https://www.pokemon-card.com/deck/confirm.html/deckID/{}/"
FIELDS = ("deck_pke", "deck_gds", "deck_tool", "deck_tech", "deck_sup", "deck_sta", "deck_ene", "deck_ajs")
NAMED = re.compile(r"(.+)\((\S+) (\S+)\)")


@lru_cache(maxsize=1)
def catalog():
    data = json.loads((DATA / "cards.json").read_text(encoding="utf-8"))
    sets = json.loads((DATA / "sets.json").read_text(encoding="utf-8"))["sets"]
    by_print, by_set_name, by_name = {}, {}, {}
    for card_id, name, set_index, number, rarity, prefix, rest, *_ in data["cards"]:
        s = sets[set_index]
        card = {"id": card_id, "name": name, "set": s["name"], "number": number,
                "image": data["prefixes"][prefix] + rest if prefix >= 0 else "", "date": s.get("date") or ""}
        n, c = normalize(name), normalize(s["code"])
        by_print.setdefault((n, c, collector_number(number.split("/")[0])), []).append(card)
        by_set_name.setdefault((n, c), []).append(card)
        by_name.setdefault(n, []).append(card)
    return by_print, by_set_name, by_name


def read_page(page):
    fields = dict(re.findall(r'name="(deck_[a-z]+)" id="deck_[a-z]+" value="([^"]*)"', page))
    names = dict(re.findall(r"PCGDECK\.searchItemName\[(\d+)\]='([^']*)'", page))
    picts = dict(re.findall(r"PCGDECK\.searchItemCardPict\[(\d+)\]='([^']*)'", page))
    rows = []
    for field in FIELDS:
        for part in filter(None, fields.get(field, "").split("-")):
            bits = part.split("_")
            if len(bits) < 2 or not bits[0].isdigit() or not bits[1].isdigit():
                continue
            pid, count = bits[0], int(bits[1])
            folder = re.search(r"/card_images/large/([^/]+)/", picts.get(pid, ""))
            rows.append({"officialId": pid, "label": names.get(pid, ""), "count": count,
                         "folder": folder.group(1) if folder else ""})
    return rows


def match(row):
    by_print, by_set_name, by_name = catalog()
    named = NAMED.fullmatch(row["label"])
    if named:
        name, code, number = named.groups()
        hits = by_print.get((normalize(name), normalize(code), collector_number(number.split("/")[0])), [])
        return (hits[0], "exact") if len(hits) == 1 else (None, name)
    name = row["label"]
    hits = by_set_name.get((normalize(name), normalize(row["folder"])), [])
    if len(hits) == 1:
        return hits[0], "set"
    hits = by_name.get(normalize(name), [])
    if hits:
        # same-name trainers/energy play the same: take the newest printing we have
        return max(hits, key=lambda c: c["date"]), "name"
    return None, name


def import_code(code, fetch_page=fetch):
    code = (code or "").strip()
    if not CODE.fullmatch(code):
        return None
    rows = read_page(fetch_page(PAGE.format(code)))
    if not rows:
        return None
    cards, unresolved = {}, []
    for row in rows:
        card, how = match(row)
        if not card:
            unresolved.append({"label": row["label"], "count": row["count"]})
            continue
        entry = cards.setdefault(card["id"], {k: card[k] for k in ("id", "name", "set", "number", "image")} | {"count": 0})
        entry["count"] += row["count"]
        if how == "name":
            entry["guessed"] = True
    return {"code": code, "cards": list(cards.values()), "unresolved": unresolved}


def official_rows(code, fetch_page=fetch):
    """The same answer as the deck-tools Edge Function: {code, rows:[{label, count, folder}]}."""
    code = (code or "").strip()
    if not CODE.fullmatch(code):
        return None
    rows = [{"label": r["label"], "count": r["count"], "folder": r["folder"]}
            for r in read_page(fetch_page(PAGE.format(code))) if r["label"] and r["count"] > 0]
    return {"code": code, "rows": rows} if rows else None
