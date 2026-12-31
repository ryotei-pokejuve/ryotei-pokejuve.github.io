#!/usr/bin/env python3
"""Synchronize Japanese expansion metadata into the existing Supabase catalog."""

import argparse
import datetime as dt
import json
import os
from pathlib import Path
import re
import sys
import time
import unicodedata
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
SEED_PATH = ROOT / "data" / "card_catalog_seed.json"
SOURCE_ROOT = "https://pokemon.cardcorpus.com/v1/sets/"
USER_AGENT = "RyoteiCardCatalog/1.0 (+https://ryotei.blog/contact.html)"
DEFAULT_SINCE = dt.date(2026, 11, 27)
PRODUCT_SINCE = dt.date(2026, 7, 31)
TEXT_ROOT = "https://pokemon.cardcorpus.com/v1/text/"
PRICE_ROOT = "https://prices.cardcorpus.com/"
SUPPORTED_PRODUCTS = {"expansion", "special_expansion", "deck", "promo"}
EXPANSION_TYPES = {"expansion", "special_expansion"}
SET_CODE = re.compile(r"[A-Za-z0-9][A-Za-z0-9-]{0,23}")
SET_SLUG = re.compile(r"japanese/[a-z0-9][a-z0-9-]*")
# Some unnumbered promos print only the set marker, such as M-P.
COLLECTOR_NUMBER = re.compile(r"(?:[A-Z0-9]{1,16}|[A-Z0-9]{1,14}-P)")
CARD_CORPUS_PICTURE_ID = re.compile(r"[a-f0-9]{32}")
CARD_CORPUS_IMAGE_ROOT = "https://img.cardcorpus.com/s1/480/"
CARD_CORPUS_IMAGE_NOTE = "CardCorpus CDN (direct display)"
SET_NAMES = {"japanese/aura-seeker": "ハドウシーカー"}
CATEGORIES = {"pokemon": "Pokemon", "trainer": "Trainer", "energy": "Energy"}
FINISHES = {"holo": "holo", "non_holo": "normal"}
MAX_JSON_BYTES = 8 * 1024 * 1024


class SyncError(RuntimeError):
    pass


class MissingSourceFile(SyncError):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def request_json(url, *, payload=None, headers=None):
    outgoing = {"Accept": "application/json", "User-Agent": USER_AGENT}
    if headers:
        outgoing.update(headers)
    body = None
    if payload is not None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        outgoing["Content-Type"] = "application/json"
    request = Request(url, data=body, headers=outgoing)
    attempts = 3 if body is None else 1  # A failed POST response can follow a committed transaction.
    for attempt in range(attempts):
        try:
            with build_opener(NoRedirect()).open(request, timeout=30) as response:
                result = response.read(MAX_JSON_BYTES + 1)
            if len(result) > MAX_JSON_BYTES:
                raise SyncError("JSON response exceeded the size limit")
            try:
                return json.loads(result)
            except (ValueError, UnicodeError) as error:
                raise SyncError("Invalid JSON response") from error
        except HTTPError as error:
            if error.code == 404:
                raise MissingSourceFile(f"HTTP 404 from {urlsplit(url).hostname}") from error
            retryable = error.code == 429 or error.code >= 500
            if not retryable or attempt + 1 == attempts:
                raise SyncError(f"HTTP {error.code} from {urlsplit(url).hostname}") from error
        except (URLError, OSError) as error:
            if attempt + 1 == attempts:
                raise SyncError(f"Connection failed to {urlsplit(url).hostname}") from error
        time.sleep(2 ** attempt)


def require(condition, message):
    if not condition:
        raise SyncError(message)


def text(value):
    return unicodedata.normalize("NFKC", value).strip() if isinstance(value, str) else ""


def iso_date(value):
    if not value:
        return None
    try:
        date = dt.date.fromisoformat(value)
    except (TypeError, ValueError) as error:
        raise SyncError("Invalid release date") from error
    require(date.isoformat() == value, "Release date must use YYYY-MM-DD")
    return date


def data_date(entry):
    release = entry.get("released")
    require(release is None or isinstance(release, dict), "Invalid release information")
    if not release:
        return None
    value = release.get("date")
    if isinstance(value, str) and re.fullmatch(r"[0-9]{4}(-[0-9]{2})?", value):
        value += "-01" if len(value) == 7 else "-01-01"
    return iso_date(value)


def normalize_number(value):
    number = text(value).upper()
    require(bool(COLLECTOR_NUMBER.fullmatch(number)), f"Unsupported card number: {number!r}")
    return str(int(number)).zfill(3) if number.isascii() and number.isdigit() else number


def rarity_code(raw):
    value = text(raw)
    if not value:
        return None
    suffix = re.search(r"\(([A-Z0-9]{1,8})\)$", value)
    return suffix.group(1) if suffix else value


def parse_card(raw):
    require(isinstance(raw, dict), "Invalid card entry")
    printed = raw.get("number")
    name = text(raw.get("name"))
    require(raw.get("language") == "ja", "A release contained a non-Japanese card")
    require(name, "Card is missing a name")
    if printed is None or isinstance(printed, dict) and not printed.get("short"):
        # An unnumbered reveal cannot yet be matched to the real collector number.
        return None
    require(isinstance(printed, dict), "Invalid card number")
    number = normalize_number(printed["short"])
    rarity = rarity_code(raw.get("rarity"))
    variants = raw.get("variants") or []
    require(isinstance(variants, list) and all(isinstance(item, dict) for item in variants),
            "Invalid card variants")
    default = next((item for item in variants if item.get("id") == raw.get("defaultVariant")), {})
    variant = FINISHES.get(default.get("finish"))
    if not variant:
        variant = "holo" if rarity in {"R", "RR", "AR", "SR", "SAR", "UR", "MUR"} else "normal"
    card = {"card_number": number, "name": name, "variant": variant}
    optional = {
        "rarity": rarity,
        "set_order": int(number) if number.isdigit() else None,
        "category": CATEGORIES.get(raw.get("cardType")),
        "illustrator": text(raw.get("credit")),
        "regulation_mark": text(raw.get("regulationMark")),
    }
    species = raw.get("species")
    if isinstance(species, list) and species and isinstance(species[0], dict):
        species_id = text(str(species[0].get("id", "")))
        if species_id.isascii() and species_id.isdigit() and int(species_id) > 0:
            optional["pokedex_number"] = int(species_id)
    card.update({key: value for key, value in optional.items() if value})
    picture = raw.get("picture")
    front = picture.get("front") if isinstance(picture, dict) else None
    picture_id = front.get("image") if isinstance(front, dict) else None
    if isinstance(picture_id, str) and CARD_CORPUS_PICTURE_ID.fullmatch(picture_id):
        # Keep the documented display URL. CardCorpus serves the artwork from its CDN.
        card["image_url"] = CARD_CORPUS_IMAGE_ROOT + picture_id + ".avif"
        card["image_source_note"] = CARD_CORPUS_IMAGE_NOTE
    return card


def battle_fields(record):
    moves = record.get("attacks") or []
    abilities = record.get("abilities") or []
    stage = text(record.get("stage")).replace(" ", "")
    facts = {
        "hp": record.get("hp"),
        "stage": stage,
        "types": record.get("types"),
        "retreat": record.get("retreat"),
        "weaknesses": record.get("weakness"),
        "resistances": record.get("resistance"),
        "trainer_type": text(record.get("subtype")) if record.get("kind") == "trainer" else None,
        "attacks": [
            {"nameJa": move.get("name"), "cost": move.get("cost") or [], "damage": move.get("damage")}
            for move in moves
        ],
        "abilities": [{"nameJa": ability.get("name")} for ability in abilities if ability.get("name")],
    }
    return {key: value for key, value in facts.items() if value not in (None, "", [])}


def optional_source(fetch, url):
    try:
        return fetch(url)
    except MissingSourceFile:
        return None


def enrich_cards(fetch, slug, raw_cards, parsed_cards):
    printed = optional_source(fetch, TEXT_ROOT + slug + ".json")
    prices = optional_source(fetch, PRICE_ROOT + slug + ".json")
    if printed is not None:
        require((printed.get("set") or {}).get("id") == slug and isinstance(printed.get("cards"), list),
                f"{slug}: invalid printed details")
    if prices is not None:
        require(prices.get("set") == slug and isinstance(prices.get("cards"), dict),
                f"{slug}: invalid market prices")
    by_id = {item["id"]: item for item in printed["cards"]} if printed else {}
    by_number = {card["card_number"]: card for card in parsed_cards}
    for raw in raw_cards:
        raw_number = (raw.get("number") or {}).get("short")
        if not raw_number:
            continue
        card = by_number.get(normalize_number(raw_number))
        if card is None:
            continue
        item = by_id.get(raw["id"])
        if item and text(item.get("name")) == card["name"]:
            card.update(battle_fields(item["text"]))
        if not prices or not raw.get("defaultVariant"):
            continue
        provider = prices.get("cardmarket") or {}
        variant = prices["cards"].get(raw["id"], {}).get(raw["defaultVariant"], {})
        value = (variant.get("cardmarket") or {}).get("price")
        if (provider.get("currency") == "EUR" and type(value) in (float, int)
                and 0.01 <= value < 1000000 and iso_date(provider.get("day"))):
            card["cardmarket"] = {"price": value, "day": provider["day"]}


def parse_set(entry, detail, promo_floor=None, fetch_details=None):
    slug = entry["id"]
    code = text(entry.get("code"))
    require(isinstance(detail, dict) and detail.get("id") == slug, f"{slug}: mismatched set detail")
    require(detail.get("language") == "ja" and text(detail.get("code")).upper() == code.upper(),
            f"{slug}: mismatched language or set code")
    name = SET_NAMES.get(slug, text(detail.get("name")))
    require(name, f"{slug}: missing set name")
    date = data_date(detail)
    require(date == data_date(entry), f"{slug}: inconsistent release date")
    rows = detail.get("cards")
    count = detail.get("cardCount")
    require(isinstance(rows, list) and type(count) is int and count == len(rows)
            and count == entry.get("cardCount"), f"{slug}: inconsistent published card count")
    if entry.get("type") == "promo" and promo_floor:
        rows = [raw for raw in rows if (data_date(raw) or dt.date.min) >= promo_floor]
    cards = [parsed for raw in rows if (parsed := parse_card(raw)) is not None]
    if fetch_details and cards:
        enrich_cards(fetch_details, slug, rows, cards)
    require(len({card["card_number"] for card in cards}) == len(cards),
            f"{slug}: duplicate collector number")
    era = detail.get("era")
    era_name = text(era.get("name")) if isinstance(era, dict) else ""
    series = re.match(r"^[A-Za-z]+", code)
    data = {"code": code, "name": name, "cards": cards}
    if date:
        data["release_date"] = date.isoformat()
    if era_name:
        data["series_name"] = era_name
    if series:
        data["series_id"] = "M" if era_name == "MEGA" else series.group().upper()
    if entry.get("type") in {"deck", "promo"}:
        data["kind"] = entry["type"]
    return data


def get_releases(fetch, since, set_code, *, product_since=None, enrich=False):
    index = fetch(SOURCE_ROOT + "japanese.json")
    require(isinstance(index, dict) and index.get("catalog") == "japanese",
            "Invalid Japanese release index")
    entries = index.get("sets")
    require(isinstance(entries, list) and entries and index.get("setCount") == len(entries),
            "Incomplete Japanese release index")
    allowed = SUPPORTED_PRODUCTS if product_since else EXPANSION_TYPES
    promo_dates = [data_date(entry) for entry in entries if isinstance(entry, dict)
                   and entry.get("type") == "promo" and entry.get("code")]
    latest_promo = max((day for day in promo_dates if day), default=dt.date.min)
    selected = {}
    for entry in entries:
        require(isinstance(entry, dict), "Invalid Japanese release entry")
        kind = entry.get("type")
        if kind not in allowed:
            continue
        code = text(entry.get("code"))
        slug = entry.get("id")
        date = data_date(entry)
        if set_code and code.upper() != set_code.upper():
            continue
        if kind == "deck":
            if not date or date < product_since:
                continue
        elif not set_code:
            cutoff = min(product_since, latest_promo) if kind == "promo" else since
            if not date or date < cutoff:
                continue
        require(bool(SET_CODE.fullmatch(code)) and isinstance(slug, str) and SET_SLUG.fullmatch(slug),
                "Invalid Japanese release identity")
        require(code.upper() not in selected, f"Duplicate release code: {code}")
        selected[code.upper()] = entry
    return [
        parse_set(entry, fetch(SOURCE_ROOT + entry["id"] + ".json"), product_since,
                  fetch if enrich else None)
        for entry in selected.values()
    ]


def approved_url(value):
    if not isinstance(value, str):
        return False
    url = urlsplit(value)
    return url.scheme == "https" and bool(url.hostname) and not url.username and not url.password


def load_seed(path, since, set_code):
    with path.open(encoding="utf-8") as stream:
        catalog = json.load(stream)
    require(isinstance(catalog, dict) and isinstance(catalog.get("sets"), list),
            "Invalid seed catalog")
    seeds = []
    for release in catalog["sets"]:
        require(isinstance(release, dict), "Invalid seed release")
        code = release.get("code")
        require(isinstance(code, str) and SET_CODE.fullmatch(code), "Invalid seed set code")
        if set_code and code.upper() != set_code.upper():
            continue
        date = iso_date(release.get("release_date"))
        if not set_code and date and date < since:
            continue
        require(text(release.get("name")) and isinstance(release.get("cards"), list),
                f"{code}: invalid seed release")
        if release.get("image_url"):
            require(approved_url(release["image_url"]) and text(release.get("image_source_note")),
                    f"{code}: approved set images require an HTTPS URL and permission note")
        card_numbers = set()
        for card in release["cards"]:
            require(isinstance(card, dict) and text(card.get("name")),
                    f"{code}: invalid seed card")
            number = normalize_number(card.get("card_number"))
            require(number not in card_numbers, f"{code}: duplicate seed card number")
            card_numbers.add(number)
            card["card_number"] = number
            if card.get("image_url"):
                require(approved_url(card["image_url"]) and text(card.get("image_source_note")),
                        f"{code} {number}: approved card images require an HTTPS URL and permission note")
        seeds.append(release)
    require(len({release["code"].upper() for release in seeds}) == len(seeds),
            "Duplicate seed set code")
    return seeds


def merge_releases(seeds, published):
    by_code = {release["code"].upper(): release for release in seeds}
    for release in published:
        code = release["code"].upper()
        seed = by_code.get(code, {})
        combined = {**seed, **release}
        cards = {card["card_number"]: card for card in seed.get("cards", [])}
        for card in release["cards"]:
            number = card["card_number"]
            previous = cards.get(number, {})
            cards[number] = {**previous, **card}
            if previous.get("image_url") and previous.get("image_source_note") != CARD_CORPUS_IMAGE_NOTE:
                cards[number]["image_url"] = previous["image_url"]
                cards[number]["image_source_note"] = previous["image_source_note"]
        combined["cards"] = list(cards.values())
        by_code[code] = combined
    return sorted(by_code.values(), key=lambda row: row.get("release_date", ""))


def apply_releases(releases, source, db_url, key, send=request_json):
    parsed = urlsplit(db_url or "")
    require(parsed.scheme == "https" and parsed.netloc == parsed.hostname and not parsed.path.strip("/")
            and not parsed.query and not parsed.fragment and bool(key),
            "A Supabase HTTPS project URL and write key are required")
    headers = {"Content-Profile": "api", "Accept-Profile": "api", "apikey": key}
    if not key.startswith("sb_secret_"):
        headers["Authorization"] = "Bearer " + key
    result = send(db_url.rstrip("/") + "/rest/v1/rpc/sync_card_catalog",
                  payload={"p_sets": releases, "p_source": source}, headers=headers)
    counts = ("sets_added", "sets_updated", "cards_added", "cards_updated")
    require(isinstance(result, dict) and all(type(result.get(field)) is int for field in counts),
            "Unexpected catalog write response")
    return result


def report(args, result):
    print(result)
    if args.summary:
        with args.summary.open("a", encoding="utf-8") as stream:
            stream.write("### Card catalog sync\n\n" + result + "\n\n")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    rolling_since = max(DEFAULT_SINCE, dt.date.today() - dt.timedelta(days=365))
    parser.add_argument("--since",
                        help="Earliest eligible release date (inclusive)")
    parser.add_argument("--set", dest="set_code", help="Sync one set code")
    parser.add_argument("--dry-run", action="store_true", help="Validate input without writing")
    parser.add_argument("--seed-only", action="store_true", help="Use the checked-in snapshot only")
    parser.add_argument("--summary", type=Path, default=os.getenv("GITHUB_STEP_SUMMARY"))
    args = parser.parse_args(argv)
    try:
        since = iso_date(args.since) or rolling_since
        product_since = iso_date(args.since) or max(PRODUCT_SINCE, dt.date.today() - dt.timedelta(days=365))
        require(not args.set_code or SET_CODE.fullmatch(args.set_code), "Invalid --set code")
        seeds = load_seed(SEED_PATH, since, args.set_code)
        published = [] if args.seed_only else get_releases(
            request_json, since, args.set_code, product_since=product_since, enrich=True)
        releases = merge_releases(seeds, published)
        require(not args.set_code or releases, f"No data for requested set {args.set_code}")
        if not releases:
            report(args, "No eligible Japanese product found.")
            return 0
        summary = ", ".join(f"{row['code']} ({len(row['cards'])} cards)" for row in releases)
        if args.dry_run:
            report(args, "Dry run validated " + summary)
            return 0
        result = apply_releases(releases, "cardcorpus-seed" if args.seed_only else "cardcorpus",
                                os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_CARD_SYNC_SECRET"))
        report(args, f"Validated {summary}. Added {result['sets_added']} sets and "
               f"{result['cards_added']} cards, updated {result['sets_updated']} sets and "
               f"{result['cards_updated']} cards.")
        return 0
    except (SyncError, OSError, ValueError) as error:
        report(args, f"Sync failed: {error}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
