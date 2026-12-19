"""Run the BANOV demonstration on this computer only. Python 3.9+."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import sqlite3
from urllib.parse import urlsplit

from backend.service import DATABASE_NAME, desk_request, initialize

ROOT = Path(__file__).resolve().parent
STATIC = {
    "/": ("index.html", "text/html"),
    "/index.html": ("index.html", "text/html"),
    "/app.js": ("app.js", "text/javascript"),
    "/content.js": ("content.js", "text/javascript"),
    "/illustrations.js": ("illustrations.js", "text/javascript"),
    "/favicon.svg": ("favicon.svg", "image/svg+xml"),
    "/styles.css": ("styles.css", "text/css"),
}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        # Never record user text, URLs or headers.
        pass

    def reply(self, status, value, mime="application/json"):
        if not isinstance(value, bytes):
            value = json.dumps(value, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(value)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(value)

    def dispatch(self):
        hosts = {f"{host}:{self.server.server_port}" for host in ("127.0.0.1", "localhost")}
        host = self.headers.get("Host")
        if host not in hosts or self.headers.get("Origin", "http://" + host) != "http://" + host:
            return self.reply(403, {"error": "only local requests are accepted"})
        path = urlsplit(self.path).path
        if self.command == "GET" and path in STATIC:
            name, mime = STATIC[path]
            return self.reply(200, (ROOT / "web" / name).read_bytes(), mime)

        endpoint = re.fullmatch(r"/api/desks/(A08|B03)", path)
        if not endpoint:
            return self.reply(404, {"error": "unknown path"})
        change = None
        if self.command == "POST":
            length = self.headers.get("Content-Length", "")
            if (not re.fullmatch("[0-9]{1,3}", length) or int(length) > 120
                    or self.headers.get_content_type() != "application/json"
                    or self.headers.get("Transfer-Encoding")):
                return self.reply(400, {"error": "invalid body"})
            try:
                change = json.loads(self.rfile.read(int(length)))
                if type(change) is not dict:
                    raise ValueError
            except ValueError:
                return self.reply(400, {"error": "expected JSON object"})
        try:
            status, result = desk_request(self.server.database, endpoint.group(1), change)
            return self.reply(status, result)
        except sqlite3.Error:
            return self.reply(503, {"error": "local database unavailable"})

    do_GET = dispatch
    do_POST = dispatch


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8732)
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data")
    args = parser.parse_args()
    os.umask(0o077)
    args.data_dir.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.database = args.data_dir / DATABASE_NAME
        try:
            initialize(server.database)
        except (ValueError, sqlite3.Error) as exc:
            raise SystemExit(f"32 号数据库不可用。{exc}") from exc
        print(f"http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
