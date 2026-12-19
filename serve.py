"""BANOV restaurant • guest, staff and local supervisor pages. Python 3.9+."""
import argparse
from collections import deque
from datetime import datetime, timezone, timedelta
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import ipaddress
import json
import os
from pathlib import Path
import re
import sqlite3
import threading
import time
from urllib.parse import parse_qs, urlsplit

from backend.concierge import BOOK, Concierge
from backend.frontend import JOURNEY
from backend.service import (DATABASE_NAME, STATIONS, ZONES, Invalid, Passes, enter, fields,
                             identity, initialize, nearby, online, posts, require, staff, transaction)
from backend.social import interact, expire, outcome
from backend.vendor.qrcodegen import QrCode

ROOT = Path(__file__).resolve().parent
# Production releases are installed under the full Git commit SHA.
REVISION = ROOT.name if re.fullmatch(r"[0-9a-f]{40}", ROOT.name) else None
ASSETS = ("app.js","styles.css","content.js","illustrations.js","map.js","streets.json",
          "travel.js","chat.js","ops.js","ops.css","favicon.svg")
MIME = {"html":"text/html","js":"text/javascript","css":"text/css","svg":"image/svg+xml",
        "json":"application/json"}
MIME.update(jpg="image/jpeg",mp3="audio/mpeg",txt="text/plain")
GUEST_PATH = "/guest"
# The printed sign can outlive a local shift, Wi-Fi session or table token.
# Local previews also print the permanent, verified guest URL for this property.
PUBLISHED_BASE = "https://saig.lantian.online/32"
CARD_SVG = "/journey/guest-card.svg"
GUEST_PAGES = {"/", GUEST_PATH, GUEST_PATH+"/", GUEST_PATH+"/table"}
STATIC = {**{path:"journey/home.html" for path in GUEST_PAGES},
          "/index.html":"journey/home.html", "/classic":"index.html",
          "/scan":"scan.html", "/scan.js":"scan.js",
          **{"/journey/"+name:"journey/"+name for name in JOURNEY}, "/staff":"staff.html","/host":"host.html",
          **{"/"+name:name for name in ASSETS}}
# The second socket never serves the host, staff, rehearsal, QR tools or legacy app.
GUEST_GET = GUEST_PAGES | {CARD_SVG, "/api/book", "/content.js", "/chat.js", "/favicon.svg"} | {
    "/journey/"+name for name in JOURNEY if name not in {"rehearsal.js", "home.html"}
}
GUEST_POST = {"/api/ask", "/api/enter", "/api/guest", "/api/nearby"}
CLOCK = timezone(timedelta(hours=8))
PRIVATE = tuple(ipaddress.ip_network(s) for s in ("192.168.0.0/16","10.0.0.0/8","172.16.0.0/12"))


@lru_cache(maxsize=12)
def qr(text):
    code = QrCode.encode_text(text, QrCode.Ecc.MEDIUM)
    n = code.get_size()
    shape = "".join(f"M{x+4} {y+4}h1v1h-1z" for y in range(n) for x in range(n) if code.get_module(x,y))
    return dict(size=n+8,path=shape)


def guest_origin(value):
    """An explicit HTTPS site root, never derived from a request or proxy header."""
    label = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
    match = re.fullmatch(r"https://((?:" + label + r"\.)+[a-z]{2,63})/?", value.lower())
    if (not match or len(match[1]) > 253 or
            match[1].endswith((".localhost", ".local", ".internal", ".invalid", ".home.arpa"))):
        raise argparse.ArgumentTypeError("需要独立站点的 HTTPS 域名，不带路径、端口或凭据")
    return "https://" + match[1]


def private_interface(value):
    try:
        interface = ipaddress.IPv4Interface(value if "/" in value else value + "/24")
    except ValueError:
        raise argparse.ArgumentTypeError("--lan 需要本机私网 IPv4，可附网段前缀")
    if not any(interface.network.subnet_of(net) for net in PRIVATE):
        raise argparse.ArgumentTypeError("--lan 只接受可信私网")
    return interface


def scan_svg(url):
    code = qr(url)
    size = code["size"]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size*12}" height="{size*12}" '
            f'viewBox="0 0 {size} {size}" shape-rendering="crispEdges">'
            '<rect width="100%" height="100%" fill="white"/>'
            f'<path d="{code["path"]}" fill="#171411"/></svg>').encode("ascii")


class Restaurant:
    def __init__(self, database, base, settings, rehearsal=False, *, local_base=None):
        self.rehearsal = rehearsal
        with transaction(database) as db:
            self.team = posts(db)
        self.database = database
        self.guest_base = base
        self.card_url = (base if base.startswith("https://") else PUBLISHED_BASE) + GUEST_PATH
        self.prefix = urlsplit(base).path
        self.guest_origin = base.removesuffix(self.prefix)
        self.local_base = local_base or base
        self.scan_url = base + GUEST_PATH if base != self.local_base else ""
        self.passes = Passes()
        self.receipts = {}
        self.logs = deque(maxlen=60)
        self.lock = threading.Lock()
        self.concierge = Concierge(settings, self.log)
        self.log("startup","SQLite","SA32-v3" if len(self.team)>2 else "SA32-v2", "model-ready" if self.concierge.key else "local-only")

    def log(self,*parts):
        # Parts are controlled outcomes, station/table names, numbers or knowledge IDs.
        entry = datetime.now(CLOCK).strftime("%H:%M:%S") + "  " + " · ".join(map(str,parts))
        with self.lock:
            self.logs.appendleft(entry)
        try:
            print(entry,flush=True)
        except (OSError, UnicodeError):
            pass

    def codes(self, now):
        output={}
        for label in (*ZONES,*self.team):
            code,end = self.passes.issue(label,now)
            target = self.local_base+"/staff" if label in STATIONS else self.guest_base+GUEST_PATH+"/table"
            url = target + "#pass=" + code
            output[label] = dict(qr=qr(url),url=url,expires=end)
        return dict(codes=output,now=now,base=self.guest_base)

    def api(self, path, data, token):
        now = int(time.time())
        if path == "/api/book":
            return dict(BOOK, rehearsal=self.rehearsal)
        if path == "/api/scan":
            mode = ("https" if self.scan_url.startswith("https://") else "lan") if self.scan_url else "local"
            return dict(mode=mode, url=self.scan_url)
        if path == "/api/codes":
            return self.codes(now)
        if path == "/api/ask":
            return self.concierge.ask(data)
        with transaction(self.database) as db:
            if path == "/api/host":
                with self.lock:
                    events=list(self.logs)
                return dict(scan=bool(self.scan_url),events=events,summary=outcome(db,now),online=sorted(online(db,now)),agent=self.concierge.report(),
                            now=now,base=self.guest_base)
            if path == "/api/enter":
                expire(db,now)
                result=enter(db,self.passes,data,now)
                self.log("shift.pair" if data["staff"] else "guest.scan",result["target"])
                return result
            if path == "/api/nearby":
                answer = nearby(db, self.receipts, token, data, now)
                if data["action"] != "team":
                    c = answer["call"]
                    self.log("call."+data["action"], data["desk"], "#"+str(c["ticket"]), c["station"], c["state"])
                return answer
            member=identity(token)
            if path == "/api/staff":
                answer=staff(db,member,data,now)
                if data["action"]!="beat":
                    self.log("staff."+data["action"],answer["station"],"#"+str(data["ticket"]))
                return answer
            if path == "/api/guest":
                answer=interact(db,member,data,now)
                action=data["action"]
                if action in ("ring","cancel"):
                    c=answer["call"]
                    self.log("call."+action,answer["desk"],"#"+str(c["ticket"]),c["station"],c["state"])
                elif action!="beat":
                    self.log("together."+action,"ok")
                return answer
        raise Invalid("missing",404)


class Handler(BaseHTTPRequestHandler):
    guest_only = False

    def log_message(self, *args):
        # The default access log includes URLs. We record only application events above.
        pass

    def reply(self,status,value,mime="application/json"):
        if not isinstance(value,bytes):
            value=json.dumps(value,ensure_ascii=False,separators=(",",":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime if mime.startswith(("image/","audio/")) else mime+"; charset=utf-8")
        self.send_header("Content-Length",str(len(value)))
        self.send_header("Cache-Control","no-store")
        if REVISION:
            self.send_header("X-SAIG32-Revision", REVISION)
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("Permissions-Policy","geolocation=(), microphone=(), camera=()")
        self.send_header("Content-Security-Policy","default-src 'self'; img-src 'self' data:; "
                         "style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; "
                         "object-src 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(value)

    def dispatch(self):
        try:
            self.route()
        except Invalid as exc:
            self.reply(exc.code,{"error":str(exc)})
        except (ValueError,UnicodeError,OverflowError):
            self.reply(400,{"error":"bad_request"})
        except sqlite3.Error:
            self.reply(503,{"error":"unavailable"})
        except (BrokenPipeError,ConnectionResetError,TimeoutError):
            pass

    def route(self):
        self.connection.settimeout(8)
        port = self.server.server_port
        app = self.server.app
        host = self.headers.get("Host", "")
        require(len(self.headers.get_all("Host", [])) == 1, "host", 403)
        require(len(self.headers.get_all("Origin", [])) <= 1, "origin", 403)
        path = urlsplit(self.path).path
        if self.guest_only:
            # Also applies to the separate loopback upstream of a future HTTPS proxy.
            peer = ipaddress.ip_address(self.client_address[0])
            require(peer in self.server.allowed_peers, "network", 403)
            origin = app.guest_origin
            require(host == urlsplit(origin).netloc, "host", 403)
            require(path in (GUEST_GET if self.command=="GET" else GUEST_POST), "missing", 404)
        else:
            require(host in ("127.0.0.1:"+str(port), "localhost:"+str(port)), "host", 403)
            origin = "http://" + host
        require(self.headers.get("Origin", origin) == origin, "origin", 403)
        if self.command=="GET" and path==CARD_SVG:
            # Never encode the request, a short-lived invite or the staff endpoint.
            seats = parse_qs(urlsplit(self.path).query, keep_blank_values=True, max_num_fields=12).get("seat", [])
            require(not seats or (len(seats) == 1 and seats[0] in ZONES))
            target = app.card_url + ("?seat=" + seats[0] if seats else "")
            return self.reply(200, scan_svg(target), MIME["svg"])
        if self.command=="GET" and path=="/guest-qr.svg":
            require(app.scan_url, "missing", 404)
            return self.reply(200, scan_svg(app.scan_url), MIME["svg"])
        if self.command=="GET" and path in STATIC:
            file=STATIC[path]
            target=ROOT/"web"/file
            require(target.resolve()==target and target.is_file(),"missing",404)
            content = target.read_bytes()
            if self.guest_only and app.prefix and path in GUEST_PAGES:
                # The proxy strips only the path prefix. Keep the local preview at /.
                for attr in (b'src="/', b'href="/'):
                    content = content.replace(attr, attr + app.prefix.encode("ascii")[1:] + b"/")
            return self.reply(200,content,MIME[file.split(".")[-1]])
        data=None
        if self.command=="GET":
            require(path in ("/api/book","/api/host","/api/codes","/api/scan"),"missing",404)
        else:
            require(path in GUEST_POST or path=="/api/staff","missing",404)
            length=self.headers.get("Content-Length","")
            require(re.fullmatch(r"[0-9]{1,4}",length) and 0<int(length)<=1800
                    and self.headers.get_content_type()=="application/json"
                    and not self.headers.get("Transfer-Encoding"))
            data=json.loads(self.rfile.read(int(length)))
            require(type(data) is dict)
            if self.guest_only and path=="/api/enter":
                require(data.get("staff") is False, "missing", 404)
        result=self.server.app.api(path,data,self.headers.get("X-Visit",""))
        self.reply(200,result)

    do_GET=dispatch
    do_POST=dispatch


class GuestHandler(Handler):
    guest_only = True


def main():
    p=argparse.ArgumentParser()
    p.add_argument("--port",type=int,default=8732)
    p.add_argument("--data-dir",type=Path,default=ROOT/"data")
    modes = p.add_mutually_exclusive_group()
    modes.add_argument("--rehearsal", action="store_true", help="loopback-only rehearsal, separate database")
    modes.add_argument("--lan", type=private_interface, help="trusted LAN IPv4 with optional prefix (default /24)")
    modes.add_argument("--public-origin", type=guest_origin, help="future HTTPS origin, guest-only local upstream")
    p.add_argument("--public-prefix", default="", help="optional single HTTPS path prefix stripped by the proxy")
    p.add_argument("--guest-port", type=int, help="loopback port for a separately managed HTTPS reverse proxy")
    p.add_argument("--offline",action="store_true",help="use only the local multilingual knowledge base")
    args=p.parse_args()
    if args.public_prefix and (not args.public_origin or not re.fullmatch(r"/[a-zA-Z0-9_-]{1,48}", args.public_prefix)):
        p.error("--public-prefix 仅与 --public-origin 配合，格式如 /32")
    if (args.guest_port is not None) != bool(args.public_origin):
        p.error("--public-origin 与 --guest-port 需同时指定")
    if not all(0 <= n <= 65535 for n in (args.port, args.guest_port or 0)):
        p.error("端口超出范围")
    os.umask(0o077)
    args.data_dir.mkdir(mode=0o700,parents=True,exist_ok=True)
    db=args.data_dir/("journey-rehearsal.sqlite3" if args.rehearsal else DATABASE_NAME)
    try:
        initialize(db)
    except (ValueError,sqlite3.Error) as err:
        p.error("32 号数据库不可用。"+str(err))
    with ThreadingHTTPServer(("127.0.0.1",args.port),Handler) as primary:
        port=primary.server_port
        local = f"http://127.0.0.1:{port}"
        base = local
        second = None
        if args.lan:
            address = str(args.lan.ip)
            second = ThreadingHTTPServer((address, port), GuestHandler)
            second.allowed_peers = args.lan.network
            base = f"http://{address}:{port}"
        elif args.public_origin:
            second = ThreadingHTTPServer(("127.0.0.1", args.guest_port), GuestHandler)
            second.allowed_peers = ipaddress.ip_network("127.0.0.1/32")
            base = args.public_origin + args.public_prefix
        print(local + "/", flush=True)
        print("本机住客预览  " + local + GUEST_PATH, flush=True)
        print("本机桌牌与当班入口  " + local + "/host", flush=True)
        worker = None
        try:
            primary.app = Restaurant(db, base, None if args.offline else ROOT/".env",
                                     args.rehearsal, local_base=local)
            if second:
                second.app = primary.app
                worker = threading.Thread(target=second.serve_forever, daemon=True)
                worker.start()
                if args.public_origin:
                    print(f"仅供 HTTPS 反代的住客端口  127.0.0.1:{second.server_port}", flush=True)
                    print("待外部验证  " + primary.app.scan_url, flush=True)
                else:
                    print("同网住客入口  " + primary.app.scan_url, flush=True)
                print("本机展示住客码  " + local + "/scan", flush=True)
            primary.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            if second:
                if worker and worker.is_alive():
                    second.shutdown()
                second.server_close()


if __name__=="__main__":
    main()
