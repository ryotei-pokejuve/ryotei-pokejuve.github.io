"""List the prices by condition (sold out included) for one Japanese catalog card at Hareruya 2 or Card Rush.

Only listings with the same card name, set code, collector number and rarity as the
catalog card count. Variant listings such as "(ミラー)" are other products and never match.
"""

from functools import lru_cache
from html import unescape
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DATA = Path(__file__).resolve().parents[1] / "navi/data"
USER_AGENT = "RyoteiNaviPriceCheck/1.0"  # honest name; some shops block generic script agents
ID = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}")
NO_RARITY = ("", "ー", "-", "—")

HARERUYA2 = "https://www.hareruya2.com"
HEADING = re.compile(r'<h3\b[^>]*\bid="title--(\d+)"[^>]*>([^<]+)</h3>', re.S)
TITLE = re.compile(r"(.+?)\(([^()]*)\)\{[^}]*\}〈([^〉]+)〉\[([^\]]+)\]")

CARDRUSH = "https://www.cardrush-pokemon.jp"
RUSH_ITEM = re.compile(r'<li class="list_item_cell.*?(?=<li class="list_item_cell|</ul>)', re.S)
RUSH_NAME = re.compile(r"(.+?)【([^】]*)】\{([^}]*)\}")


def normalize(value):
    return unicodedata.normalize("NFKC", value or "").strip().casefold()


def collector_number(value):
    return "/".join(part.lstrip("0") or "0" for part in normalize(value).split("/"))


def plain_text(fragment):
    return normalize(unescape(re.sub(r"<[^>]+>", "", fragment)))


@lru_cache(maxsize=1)
def catalog():
    cards = json.loads((DATA / "cards.json").read_text(encoding="utf-8"))["cards"]
    sets = json.loads((DATA / "sets.json").read_text(encoding="utf-8"))["sets"]
    entries = {}
    counts = {}
    for card_id, name, set_index, number, rarity, *_ in cards:
        key = (normalize(name), normalize(sets[set_index]["code"]), collector_number(number.split("/")[0]))
        entries[card_id] = (key, number, rarity)
        counts[key] = counts.get(key, 0) + 1
    return entries, counts


def same_card(entry, name, code, listed_number, listed_rarity):
    """Name, set code, number (plus the total after the slash when we know it) and rarity all agree."""
    key, number, rarity = entry
    if (normalize(name), normalize(code), collector_number(listed_number.split("/")[0])) != key:
        return False
    if "/" in number and collector_number(number) != collector_number(listed_number):
        return False
    known, listed = normalize(rarity), normalize(listed_rarity)
    if known in NO_RARITY:
        return listed in NO_RARITY
    return listed == known


def fetch(url):
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "ja"})
    with urlopen(request, timeout=10) as response:
        return response.read(5_000_000).decode("utf-8", errors="replace")


def catalog_entry(card_id):
    if not ID.fullmatch(card_id or ""):
        return None
    entries, counts = catalog()
    entry = entries.get(card_id)
    # skip cards whose name/set/number is not unique in our own catalog: we could not tell them apart
    if not entry or not entry[0][1] or not entry[1] or counts[entry[0]] != 1:
        return None
    return entry


def search_words(entry):
    key, number, _ = entry
    return " ".join((key[0], key[1], number.split("/")[0]))


# ----- Hareruya 2: one product, one variant per condition -----
def hareruya2_title_matches(title, entry):
    match = TITLE.fullmatch(normalize(unescape(title)))
    if not match:
        return False
    name, rarity, number, code = match.groups()
    return same_card(entry, name, code, number, rarity)


def lookup_hareruya2(entry, fetch_page):
    search = fetch_page(HARERUYA2 + "/search?" + urlencode({"q": search_words(entry), "type": "product"}))
    matches = {pid for pid, title in HEADING.findall(search) if hareruya2_title_matches(title, entry)}
    if len(matches) != 1:
        return None
    product_url = f"{HARERUYA2}/products/{matches.pop()}"
    product = json.loads(fetch_page(product_url + ".js"))
    if not hareruya2_title_matches(product.get("title", ""), entry):
        return None
    # one product, one variant per condition (状態A..D); sold-out variants keep their listed price
    offers = [
        {"condition": unicodedata.normalize("NFKC", variant["title"]).strip(), "price": variant["price"] // 100,
         "inStock": variant.get("available") is True,
         "url": product_url + "?" + urlencode({"variant": variant["id"]})}
        for variant in product.get("variants", [])
        if re.fullmatch(r"状態[A-Z][+-]?", unicodedata.normalize("NFKC", variant.get("title", "")).strip())
        and type(variant.get("price")) is int and variant["price"] > 0 and variant["price"] % 100 == 0
        and type(variant.get("id")) is int
    ]
    return offers_result("hareruya2", offers)


# ----- Card Rush: one listing per condition (plain = 状態A, 〔状態B〕 etc.), sold out included -----
def cardrush_items(page):
    for block in RUSH_ITEM.findall(page):
        pid = re.search(r'data-product-id="(\d+)"', block)
        name = re.search(r'<span class="goods_name">(.*?)</span>\s*<wbr', block, re.S)
        code = re.search(r'<span class="model_number_value">(.*?)</span>\s*<span class="bracket">\]', block, re.S)
        price = re.search(r'class="figure">([\d,]+)円', block)
        stock = re.search(r'class="stock">\s*在庫数\s*(\d+)', block)
        if pid and name and code and price:
            yield {"id": pid.group(1), "name": plain_text(name.group(1)), "code": plain_text(code.group(1)),
                   "price": int(price.group(1).replace(",", "")), "stock": int(stock.group(1)) if stock else 0}


RUSH_PREFIX = re.compile(r"(?:〔(状態[a-z][+-]?)〕|☆(sale)☆)?(.*)")


def cardrush_listing_condition(item, entry):
    """The condition of a listing of this exact card, or None. A plain listing is the shop's 状態A."""
    prefix = RUSH_PREFIX.fullmatch(item["name"])
    condition, sale, rest = prefix.groups()
    match = RUSH_NAME.fullmatch(rest)  # names with (ミラー) etc. are other products and never match
    if not match:
        return None
    name, rarity, number = match.groups()
    if not same_card(entry, name, item["code"], number, rarity):
        return None
    if sale:
        return "SALE"
    return condition.upper() if condition else "状態A"


def lookup_cardrush(entry, fetch_page):
    page = fetch_page(CARDRUSH + "/product-list?" + urlencode({"keyword": search_words(entry)}))
    by_condition = {}
    for item in cardrush_items(page):
        condition = cardrush_listing_condition(item, entry)
        if condition and item["price"] > 0:
            by_condition.setdefault(condition, []).append(item)
    # a condition listed twice is ambiguous: leave it out rather than guess
    offers = [{"condition": condition, "price": items[0]["price"], "inStock": items[0]["stock"] > 0,
               "url": f"{CARDRUSH}/product/{items[0]['id']}"}
              for condition, items in by_condition.items() if len(items) == 1]
    return offers_result("cardrush", offers)


CONDITION_ORDER = ["状態A", "状態A-", "SALE", "状態B", "状態C", "状態D"]


def offers_result(shop, offers):
    if not offers:
        return None
    offers.sort(key=lambda o: (CONDITION_ORDER.index(o["condition"]) if o["condition"] in CONDITION_ORDER else 99,
                               o["condition"]))
    return {"shop": shop, "offers": offers}


SHOPS = {"hareruya2": lookup_hareruya2, "cardrush": lookup_cardrush}


def lookup(card_id, shop="hareruya2", fetch_page=fetch):
    entry = catalog_entry(card_id)
    if not entry or shop not in SHOPS:
        return None
    return SHOPS[shop](entry, fetch_page)
