"""Serve Northstar and securely proxy Twelve Data forex quotes."""

import json
import os
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlparse
from urllib.request import Request, urlopen


APP_DIR = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", "8000"))
HOST = os.environ.get("HOST", "127.0.0.1")
ALLOWED_PAIRS = {"EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD"}
CACHE_SECONDS = 60
quote_cache = {}


class NorthstarHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP_DIR), **kwargs)

    def do_GET(self):
        request = urlparse(self.path)
        if request.path != "/api/markets":
            return super().do_GET()

        symbol = parse_qs(request.query).get("symbol", [""])[0]
        if symbol not in ALLOWED_PAIRS:
            return self.respond_json(400, {"error": "Choose a supported currency pair."})

        api_key = os.environ.get("TWELVE_DATA_API_KEY")
        if not api_key:
            return self.respond_json(200, {
                "configured": False,
                "message": "Live quotes are not configured; showing sample data.",
            })

        cached = quote_cache.get(symbol)
        if cached and time.monotonic() - cached[0] < CACHE_SECONDS:
            return self.respond_json(200, cached[1])

        query = urlencode({
            "symbol": symbol,
            "interval": "1min",
            "outputsize": "60",
            "timezone": "UTC",
            "apikey": api_key,
        })
        provider_url = f"https://api.twelvedata.com/time_series?{query}"
        request = Request(provider_url, headers={"User-Agent": "NorthstarDemo/1.0"})
        try:
            with urlopen(request, timeout=10) as response:
                provider_data = json.loads(response.read().decode("utf-8"))
        except (HTTPError, URLError, TimeoutError, json.JSONDecodeError, OSError):
            self.log_error("Twelve Data quote request failed for %s", symbol)
            return self.respond_json(502, {"error": "The live quote provider is temporarily unavailable."})

        rows = provider_data.get("values", [])
        if provider_data.get("status") == "error" or not rows:
            return self.respond_json(502, {"error": "The live quote provider returned no price series."})
        try:
            current = float(rows[0]["close"])
            oldest = float(rows[-1]["close"])
            if not current or not oldest:
                raise ValueError("Invalid price")
            change = ((current - oldest) / oldest) * 100
            payload = {
                "symbol": symbol,
                "price": f"{current:.5f}" if current < 10 else f"{current:.3f}",
                "percent_change": round(change, 2),
                "timestamp": str(rows[0]["datetime"]),
                "values": [
                    {"datetime": str(row["datetime"]), "close": str(row["close"])}
                    for row in rows
                ],
            }
        except (KeyError, TypeError, ValueError):
            return self.respond_json(502, {"error": "The live quote provider returned invalid price data."})

        quote_cache[symbol] = (time.monotonic(), payload)
        return self.respond_json(200, payload)

    def respond_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_error(self, message, *args):
        # Provider responses can contain operational details; log only the pair and generic error.
        super().log_error(message, *args)


def main():
    server = ThreadingHTTPServer((HOST, PORT), partial(NorthstarHandler))
    print(f"Northstar demo running at http://localhost:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Northstar.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
