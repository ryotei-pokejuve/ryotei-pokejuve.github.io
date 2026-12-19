import json
import unittest
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]


class SearchCatalogTests(unittest.TestCase):
    def test_every_sitemap_page_exists_with_canonical(self):
        tree = ET.parse(ROOT / "sitemap.xml")
        urls = [node.text for node in tree.iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
        self.assertEqual(len(urls), len(set(urls)))
        for url in urls:
            path = urlsplit(url).path
            target = ROOT / path.lstrip("/")
            if path.endswith("/"):
                target /= "index.html"
            with self.subTest(url=url):
                self.assertTrue(target.is_file())
                self.assertIn(f'rel="canonical" href="{url}"', target.read_text(encoding="utf-8"))

    def test_all_catalog_cards_are_in_static_pack_pages(self):
        sets = json.loads((ROOT / "navi/data/sets.json").read_text(encoding="utf-8"))["sets"]
        cards = json.loads((ROOT / "navi/data/cards.json").read_text(encoding="utf-8"))["cards"]
        pages = list((ROOT / "packs").glob("*.html"))
        self.assertEqual(len(pages), len({card[2] for card in cards}) + 1)
        self.assertEqual(sum(page.read_text(encoding="utf-8").count('class="catalog-card"') for page in pages), len(cards))
        self.assertEqual((ROOT / "packs/index.html").read_text(encoding="utf-8").count("data-filter-item"), len({card[2] for card in cards}))
        self.assertIn("SV2a", (ROOT / "packs/sv2a.html").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(sets), len(pages)-1)
