from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import sys
from urllib.parse import parse_qs, unquote, urlsplit

import importlib

import deck_code_import
import deck_sale_quote

QUOTE_FILE = Path(deck_sale_quote.__file__)
quote_mtime = QUOTE_FILE.stat().st_mtime


def lookup(card_id, shop):
    """Reload deck_sale_quote.py when it has been edited, so the server never needs a restart for it."""
    global quote_mtime
    mtime = QUOTE_FILE.stat().st_mtime
    if mtime != quote_mtime:
        importlib.reload(deck_sale_quote)
        quote_mtime = mtime
    return deck_sale_quote.lookup(card_id, shop)

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = re.compile(
    r"/(?:market\.js|navi/(?:css/[\w-]+\.css|js/(?:languages|page-copy|navi-page|data|analytics|shop-links)\.js"
    r"|assets/ryotei\.png|data/(?:cards|sets|deck-usage)\.json"
    r"|pages/(?:deck[\w-]*\.(?:html|js|css)|(?:card|search)\.html|card(?:-counterparts|corpus)\.js"
    r"|ryotei\.jpg|samples/lucario-z-sample-deck\.csv)))"
)


class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        request = urlsplit(self.path)
        if request.path == "/api/deck-code":
            return self.deck_code(parse_qs(request.query).get("code", [""])[0])
        if request.path != "/api/deck-sale-quote":
            return super().do_GET()
        params = parse_qs(request.query)
        card_id = params.get("id", [""])[0]
        shop = params.get("shop", ["hareruya2"])[0]
        try:
            result = lookup(card_id, shop)
            status = 200 if result else 404
        except (OSError, ValueError):
            result, status = None, 502
        body = json.dumps(result or {}).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def deck_code(self, code):
        try:
            result = deck_code_import.official_rows(code)
            status = 200 if result else 404
        except (OSError, ValueError):
            result, status = None, 502
        self.send_json(result or {}, status)

    def send_json(self, result, status):
        body = json.dumps(result, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_head(self):
        path = unquote(urlsplit(self.path).path)
        if not PUBLIC.fullmatch(path) or not (ROOT / path.lstrip("/")).resolve().is_relative_to(ROOT):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8795
    ThreadingHTTPServer(("127.0.0.1", port), Preview).serve_forever()
