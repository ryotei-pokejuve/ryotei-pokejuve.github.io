import copy
import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from tools import card_catalog_sync as sync


class CatalogSyncTest(unittest.TestCase):
    def setUp(self):
        self.entry = {
            "id": "japanese/future-test", "code": "M8", "type": "expansion",
            "released": {"date": "2027-02-01"}, "cardCount": 2,
        }
        self.card = {
            "language": "ja", "name": "ピカチュウ", "number": {"short": "００１"},
            "cardType": "pokemon", "credit": "Test Illustrator", "regulationMark": "J",
            "rarity": "Art Rare (AR)", "species": [{"id": 25}],
            "defaultVariant": "base", "variants": [{"id": "base", "finish": "holo"}],
            "picture": {"front": {"image": "does-not-ship"}},
        }
        self.detail = {
            **self.entry, "language": "ja", "name": "テストパック", "printedTotal": 100,
            "era": {"name": "MEGA"},
            "cards": [self.card, {"language": "ja", "name": "番号未公開"}],
        }
        self.index = {
            "catalog": "japanese", "setCount": 2, "sets": [
                {"id": "japanese/skipped", "type": "deck", "code": "MX"},
                self.entry,
            ],
        }

    def fetch(self, url):
        if url.endswith("/japanese.json"):
            return self.index
        if url.endswith("/japanese/future-test.json"):
            return self.detail
        self.fail(f"unexpected request: {url}")

    def test_future_release_accepts_partial_cards_and_enriches_later(self):
        result = sync.get_releases(self.fetch, dt.date(2026, 11, 27), None)
        release = result[0]
        self.assertEqual(release["release_date"], "2027-02-01")
        self.assertEqual(release["series_id"], "M")
        self.assertEqual(release["cards"], [{
            "card_number": "001", "name": "ピカチュウ", "variant": "holo", "rarity": "AR",
            "set_order": 1, "category": "Pokemon", "illustrator": "Test Illustrator",
            "regulation_mark": "J", "pokedex_number": 25,
        }])
        self.detail["cards"][1]["number"] = {"short": "002"}
        updated = sync.get_releases(self.fetch, dt.date(2026, 11, 27), None)
        self.assertEqual(len(updated[0]["cards"]), 2)

    def test_card_corpus_picture_uses_documented_cdn_url(self):
        image_id = "a1" * 16
        self.card["picture"]["front"]["image"] = image_id
        card = sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None)[0]["cards"][0]
        self.assertEqual(card["image_url"], f"https://img.cardcorpus.com/s1/480/{image_id}.avif")
        self.assertEqual(card["image_source_note"], sync.CARD_CORPUS_IMAGE_NOTE)
        self.card["picture"]["front"]["image"] = "https://example.org/wrong.jpg"
        malformed = sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None)[0]["cards"][0]
        self.assertNotIn("image_url", malformed)

    def test_enriches_exact_variant_with_facts_and_eur(self):
        self.card.update(id="001", defaultVariant="base")
        card = sync.parse_card(self.card)
        slug = self.entry["id"]
        printed = {"set": {"id": slug}, "cards": [{
            "id": "001", "name": self.card["name"],
            "text": {"hp": 60, "stage": "Stage 1", "retreat": 0, "types": ["Lightning"],
                     "attacks": [{"name": "ワザ", "cost": ["Lightning"], "damage": "20",
                                  "text": "印刷された効果文"}]},
        }]}
        prices = {"set": slug, "cardmarket": {"currency": "EUR", "day": "2026-12-13"},
                  "cards": {"001": {"base": {"cardmarket": {"price": 1.25}},
                                    "holo": {"cardmarket": {"price": 99.0}}}}}
        sync.enrich_cards(lambda url: printed if url.startswith(sync.TEXT_ROOT) else prices,
                          slug, [self.card], [card])
        self.assertEqual((card["hp"], card["stage"], card["retreat"]), (60, "Stage1", 0))
        self.assertEqual(card["attacks"], [{"nameJa": "ワザ", "cost": ["Lightning"], "damage": "20"}])
        self.assertEqual(card["cardmarket"], {"price": 1.25, "day": "2026-12-13"})

    def test_recent_promo_cards_in_older_group_and_new_deck_candidate(self):
        self.entry.update(type="promo", released={"date": "2025-08-01"})
        self.detail.update(type="promo", released=self.entry["released"])
        self.card["released"] = {"date": "2026-12"}
        self.detail["cards"][1].update(number={"short": "002"}, released={"date": "2025-08-01"})
        rolls = sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None,
                                  product_since=sync.PRODUCT_SINCE)
        self.assertEqual(rolls[0]["kind"], "promo")
        self.assertEqual([card["card_number"] for card in rolls[0]["cards"]], ["001"])
        self.assertEqual(sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None), [])

    def test_promo_set_marker_is_preserved_as_the_collector_number(self):
        self.entry.update(type="promo", code="M-P")
        self.detail.update(type="promo", code="M-P")
        self.detail["cards"][1] = {
            "language": "ja", "name": "パラダイスリゾート", "number": {"short": "Ｍ－Ｐ"},
            "released": self.entry["released"],
        }
        self.card["released"] = self.entry["released"]
        release = sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None,
                                    product_since=sync.PRODUCT_SINCE)[0]
        self.assertEqual([card["card_number"] for card in release["cards"]], ["001", "M-P"])
        self.assertNotIn("set_order", release["cards"][1])

    def test_metadata_only_preview(self):
        self.entry["cardCount"] = self.detail["cardCount"] = 0
        self.detail["cards"] = []
        self.assertEqual(sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None)[0]["cards"], [])

    def test_source_count_mismatch_is_a_failure(self):
        self.detail["cards"].pop()
        with self.assertRaisesRegex(sync.SyncError, "inconsistent published card count"):
            sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None)

    def test_card_number_alias_cannot_create_a_duplicate(self):
        self.detail["cards"][1] = {**self.card, "number": {"short": "1"}}
        with self.assertRaisesRegex(sync.SyncError, "duplicate collector number"):
            sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None)

    def test_incomplete_index_is_a_failure(self):
        self.index["setCount"] += 1
        with self.assertRaisesRegex(sync.SyncError, "Incomplete Japanese release index"):
            sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None)

    def test_since_and_explicit_set_filters(self):
        self.assertEqual(sync.get_releases(self.fetch, dt.date(2027, 3, 1), None), [])
        self.assertEqual(sync.get_releases(self.fetch, dt.date(2027, 3, 1), "m8")[0]["code"], "M8")

    def test_seed_merge_preserves_approved_urls_and_cards_missing_from_feed(self):
        self.card["picture"]["front"]["image"] = "b" * 32
        source = sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None)
        seed = [{
            "code": "m8", "name": "テストパック", "cards": [
                {"card_number": "001", "name": "ピカチュウ",
                 "image_url": "https://example.org/approved.jpg", "image_source_note": "Licensed"},
                {"card_number": "007", "name": "未取得カード"},
            ],
        }]
        combined = sync.merge_releases(seed, source)
        self.assertEqual(len(combined), 1)
        self.assertEqual([row["card_number"] for row in combined[0]["cards"]], ["001", "007"])
        self.assertEqual(combined[0]["cards"][0]["image_source_note"], "Licensed")
        self.assertEqual(combined[0]["cards"][0]["image_url"], "https://example.org/approved.jpg")
        self.assertEqual(combined[0]["cards"][0]["rarity"], "AR")

    def test_seed_requires_permission_note(self):
        source = sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None)
        source[0]["cards"][0]["image_url"] = "https://example.org/test.jpg"
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "seed.json"
            path.write_text(json.dumps({"sets": source}), encoding="utf-8")
            with self.assertRaisesRegex(sync.SyncError, "permission note"):
                sync.load_seed(path, sync.DEFAULT_SINCE, None)

    def test_rpc_request_keeps_key_in_header_and_transaction_in_one_call(self):
        releases = sync.get_releases(self.fetch, sync.DEFAULT_SINCE, None)
        result = {"sets_added": 1, "sets_updated": 0, "cards_added": 1, "cards_updated": 0}
        with patch.object(sync, "request_json") as unused:
            calls = []

            def send(url, *, payload, headers):
                calls.append((url, copy.deepcopy(payload), headers.copy()))
                return result

            self.assertEqual(sync.apply_releases(releases, "cardcorpus",
                                                 "https://example.supabase.co/", "sb_secret_fixture",
                                                 send=send), result)
            unused.assert_not_called()
        url, payload, headers = calls[0]
        self.assertEqual(len(calls), 1)
        self.assertTrue(url.endswith("/rest/v1/rpc/sync_card_catalog"))
        self.assertEqual(payload, {"p_source": "cardcorpus", "p_sets": releases})
        self.assertEqual(headers["Content-Profile"], "api")
        self.assertEqual(headers["apikey"], "sb_secret_fixture")
        self.assertNotIn("Authorization", headers)

    def test_failure_and_dry_run_never_call_rpc(self):
        with patch.object(sync, "apply_releases") as apply:
            with patch.object(sync, "get_releases", side_effect=sync.SyncError("offline")):
                self.assertEqual(sync.main([]), 1)
            with patch.object(sync, "get_releases", return_value=[]):
                self.assertEqual(sync.main(["--dry-run"]), 0)
            apply.assert_not_called()

    def test_checked_in_m7_seed(self):
        release, = sync.load_seed(sync.SEED_PATH, sync.DEFAULT_SINCE, "M7")
        self.assertEqual((release["name"], release["release_date"]), ("ハドウシーカー", "2026-11-27"))
        self.assertEqual([row["card_number"] for row in release["cards"]],
                         [f"{number:03d}" for number in range(1, 115)])
        secret = release["cards"][-1]
        self.assertEqual((secret["name"], secret["rarity"]), ("メガルカリオZex", "MUR"))
        urls = {row["image_url"] for row in release["cards"]}
        self.assertEqual(len(urls), 114)
        for row in release["cards"]:
            self.assertRegex(row["image_url"], r"^https://img\.cardcorpus\.com/s1/480/[a-f0-9]{32}\.avif$")
            self.assertEqual(row["image_source_note"], sync.CARD_CORPUS_IMAGE_NOTE)


if __name__ == "__main__":
    unittest.main()
