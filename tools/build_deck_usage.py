"""Build the deck editor's Japanese City League card usage snapshot."""

import argparse
from collections import Counter, defaultdict
import csv
from datetime import date
from html import unescape
import json
from pathlib import Path
import re
from time import monotonic, sleep
import unicodedata
from urllib.error import URLError
from urllib.request import urlopen

BASE_URL = "https://limitlesstcg.com"
SOURCE = BASE_URL + "/tournaments/jp"
SPECIES_DATA = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/"
OUTPUT = Path(__file__).resolve().parents[1] / "navi/data/deck-usage.json"
EVENT_ROW = re.compile(r'<tr data-date="([\d-]+)"[^>]*>(.*?)</tr>', re.S)
EVENT_LINK = re.compile(r'/tournaments/jp/(\d+)\b')
PLACEMENT_ROW = re.compile(r"<tr(?:\s[^>]*)?>.*?</tr>", re.S)
DECK_LINK = re.compile(r'/decks/list/jp/(\d+)\b')
DECK_POKEMON = re.compile(r'<img class="pokemon"[^>]*alt="([a-z0-9-]+)"')
BASIC_ENERGY = re.compile(r"^基本.*エネルギー$")
CARD_ROW = re.compile(r'<div class="decklist-card"[^>]*>.*?</a>', re.S)
CARD_IMAGE = re.compile(r'data-image="(https://[^"]+)"')
CARD_COUNT = re.compile(r'<span class="card-count">(\d+)</span>')
CARD_NAME = re.compile(r'<span class="card-name">([^<]+)</span>')
JAPANESE_DECK = re.compile(r'<div class="decklist"[^>]*\bdata-lang="jp"')


def fetch(url):
    with urlopen(url, timeout=20) as response:
        return response.read().decode("utf-8")


def recent_events(document, limit):
    events = {}
    for day, row in EVENT_ROW.findall(document):
        match = EVENT_LINK.search(row)
        if match:
            events.setdefault(match[1], date.fromisoformat(day).isoformat())
    return list(events.items())[:limit]


def read_deck(document, images):
    if not JAPANESE_DECK.search(document):
        return None
    cards = Counter()
    deck_images = {}
    for row in CARD_ROW.findall(document):
        count, name = CARD_COUNT.search(row), CARD_NAME.search(row)
        if not count or not name:
            return None
        normalized = unicodedata.normalize("NFKC", unescape(name[1])).strip()
        copies = int(count[1])
        if not normalized or copies < 1:
            return None
        cards[normalized] += copies
        image = CARD_IMAGE.search(row)
        if image:
            deck_images.setdefault(normalized,unescape(image[1]))
    if sum(cards.values()) != 60:
        return None
    for name,url in deck_images.items():
        images.setdefault(name,url)
    return cards


def species_labels(fetch_page):
    try:
        species = csv.DictReader(fetch_page(SPECIES_DATA + "pokemon_species.csv").splitlines())
        names = csv.DictReader(fetch_page(SPECIES_DATA + "pokemon_species_names.csv").splitlines())
        japanese = {row["pokemon_species_id"]: row["name"] for row in names if row["local_language_id"] == "11"}
        return {row["identifier"]: japanese[row["id"]] for row in species if row["id"] in japanese}
    except (OSError, URLError):
        return {}


def pokemon_label(slug, japanese):
    if slug in japanese:
        return japanese[slug]
    prefixes = {"-mega-z": "メガ", "-mega-x": "メガ", "-mega-y": "メガ", "-mega": "メガ",
                "-galar": "ガラル", "-alola": "アローラ", "-hisui": "ヒスイ", "-paldea": "パルデア"}
    for suffix, prefix in prefixes.items():
        if slug.endswith(suffix) and slug[:-len(suffix)] in japanese:
            letter = suffix[-1].upper() if suffix.startswith("-mega-") else ""
            return prefix + japanese[slug[:-len(suffix)]] + letter
    return slug.replace("-", " ").title()


def build(fetch_page, event_limit):
    events = recent_events(fetch_page(SOURCE), event_limit)
    if len(events) < event_limit:
        raise ValueError("The City League listing did not contain enough events.")
    deck_count = 0
    skipped = 0
    appearances, copies = Counter(), Counter()
    used_events = []
    images = {}
    usage = defaultdict(Counter)
    examples = defaultdict(dict)
    deck_types = []
    type_indexes = {}
    for event_id, day in events:
        event_url = f"{SOURCE}/{event_id}"
        rows = PLACEMENT_ROW.findall(fetch_page(event_url))
        recipes = [(match[1],DECK_POKEMON.findall(row)) for row in rows if (match := DECK_LINK.search(row))]
        event_count = 0
        for deck_id, icons in recipes:
            # A recipe can be reused at multiple events or placements.
            deck_cards = read_deck(fetch_page(f"{BASE_URL}/decks/list/jp/{deck_id}?lang=jp"),images)
            if deck_cards is None:
                skipped += 1
                continue
            key = tuple(sorted(set(icons)))
            if key not in type_indexes:
                type_indexes[key] = len(deck_types)
                deck_types.append({"pokemon": list(dict.fromkeys(icons)), "decks": 0})
            type_index = type_indexes[key]
            deck_types[type_index]["decks"] += 1
            for name,count in deck_cards.items():
                if BASIC_ENERGY.fullmatch(name):
                    continue
                appearances[name] += 1
                copies[name] += count
                usage[name][type_index] += 1
                examples[name].setdefault(type_index,deck_id)
            event_count += 1
        if event_count:
            used_events.append({"date": day, "url": event_url, "decks": event_count})
            deck_count += event_count
    if not deck_count:
        raise ValueError("No complete Japanese decklists were found.")
    labels = species_labels(fetch_page)
    for deck_type in deck_types:
        pokemon = deck_type.pop("pokemon")
        deck_type["name"] = " / ".join(pokemon_label(slug,labels) for slug in pokemon)
        deck_type["english"] = " / ".join(pokemon_label(slug,{}) for slug in pokemon)
    return {
        "decks": deck_count,
        "deckTypes": deck_types,
        "skipped": skipped,
        "events": used_events,
        "cards": [
            {
                "name": name, "decks": count, "copies": copies[name],
                "usedBy": [[deck_type, adopted, examples[name][deck_type]]
                           for deck_type,adopted in usage[name].most_common()],
                **({"image": images[name]} if name in images else {}),
            }
            for name, count in sorted(appearances.items(), key=lambda row: (-row[1], row[0]))
        ],
    }


def add_representative_cards(snapshot):
    """Use one recent illustrated printing per name from the Japanese catalog."""
    catalog = json.loads(OUTPUT.with_name("cards.json").read_text(encoding="utf-8"))
    sets = json.loads(OUTPUT.with_name("sets.json").read_text(encoding="utf-8"))["sets"]
    representatives = {}
    printings = Counter()
    for card_id, name, set_index, number, rarity, prefix, rest, *_ in catalog["cards"]:
        key = unicodedata.normalize("NFKC", name).strip()
        printings[key] += 1
        if prefix < 0 or not rest:
            continue
        # Prefer a recent standard illustration over a parallel print in the same set.
        value = (sets[set_index].get("date") or "", rarity in ("C", "U", "R", "RR", ""), number, card_id)
        if key not in representatives or value > representatives[key][0]:
            image = catalog["prefixes"][prefix] + rest
            image = re.sub(r"/large$", "/small", image) if image.startswith("https://images.scrydex.com/") else image
            representatives[key] = (value, {"cardId": card_id, "image": image})
    for card in snapshot["cards"]:
        card["printings"] = printings[card["name"]]
        if card["name"] in representatives:
            card.update(representatives[card["name"]][1])
    return snapshot


def write_snapshot(snapshot):
    pending = OUTPUT.with_suffix(".json.tmp")
    pending.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    pending.replace(OUTPUT)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--events", type=int, choices=range(1, 13), default=8)
    args = parser.parse_args()

    cache = {}
    last_request = 0.0

    def fetch_once(url):
        nonlocal last_request
        if url not in cache:
            sleep(max(0.0, 0.5 - (monotonic() - last_request)))
            last_request = monotonic()
            cache[url] = fetch(url)
        return cache[url]

    snapshot = add_representative_cards(build(fetch_once,args.events))
    write_snapshot(snapshot)
    print(f"{len(snapshot['events'])} events, {snapshot['decks']} decks, {snapshot['skipped']} excluded")


if __name__ == "__main__":
    main()
