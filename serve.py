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
from urllib.parse import urlsplit

from backend.concierge import BOOK, Concierge
from backend.service import (DATABASE_NAME, STATIONS, ZONES, Invalid, Passes, enter, fields,
                             identity, initialize, online, require, staff, transaction)
from backend.social import interact, expire
from backend.vendor.qrcodegen import QrCode

ROOT = Path(__file__).resolve().parent
ASSETS = ("app.js","styles.css","content.js","illustrations.js","map.js","streets.json",
          "travel.js","chat.js","ops.js","ops.css","favicon.svg")
MIME = {"html":"text/html","js":"text/javascript","css":"text/css","svg":"image/svg+xml",
        "json":"application/json"}
STATIC = {"/":"index.html", "/index.html":"index.html", "/staff":"staff.html","/host":"host.html",
          **{"/"+name:name for name in ASSETS}}
LOCAL_ONLY = {"/host","/api/host","/api/codes"}
CLOCK = timezone(timedelta(hours=8))
PRIVATE = tuple(ipaddress.ip_network(s) for s in ("192.168.0.0/16","10.0.0.0/8","172.16.0.0/12"))


@lru_cache(maxsize=12)
def qr(text):
    code = QrCode.encode_text(text, QrCode.Ecc.MEDIUM)
    n = code.get_size()
    shape = "".join(f"M{x+4} {y+4}h1v1h-1z" for y in range(n) for x in range(n) if code.get_module(x,y))
    return dict(size=n+8,path=shape)


class Restaurant:
    def __init__(self, database, base, settings):
        self.database = database
        self.guest_base = base
        self.passes = Passes()
        self.logs = deque(maxlen=60)
        self.lock = threading.Lock()
        self.concierge = Concierge(settings, self.log)
        self.log("startup","SQLite","SA32-v2", "model-ready" if self.concierge.key else "local-only")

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
        for label in (*ZONES,*STATIONS):
            code,end = self.passes.issue(label,now)
            url = self.guest_base + ("/staff" if label in STATIONS else "/") + "#pass=" + code
            output[label] = dict(qr=qr(url),url=url,expires=end)
        return dict(codes=output,now=now,base=self.guest_base)

    def api(self, path, data, token):
        now = int(time.time())
        if path == "/api/book":
            return BOOK
        if path == "/api/codes":
            return self.codes(now)
        if path == "/api/ask":
            return self.concierge.ask(data)
        with transaction(self.database) as db:
            if path == "/api/host":
                with self.lock:
                    events=list(self.logs)
                return dict(events=events,online=sorted(online(db,now)),agent=self.concierge.report(),
                            now=now,base=self.guest_base)
            if path == "/api/enter":
                expire(db,now)
                result=enter(db,self.passes,data,now)
                self.log("shift.pair" if data["staff"] else "guest.scan",result["target"])
                return result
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
    def log_message(self, *args):
        # The default access log includes URLs. We record only application events above.
        pass

    def reply(self,status,value,mime="application/json"):
        if not isinstance(value,bytes):
            value=json.dumps(value,ensure_ascii=False,separators=(",",":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime+"; charset=utf-8")
        self.send_header("Content-Length",str(len(value)))
        self.send_header("Cache-Control","no-store")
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
        local = self.server.server_address[0]=="127.0.0.1"
        host=self.headers.get("Host","")
        names=("127.0.0.1","localhost") if local else (self.server.server_address[0],)
        require(host in {n+":"+str(port) for n in names}, "host",403)
        require(self.headers.get("Origin","http://"+host)=="http://"+host,"origin",403)
        path=urlsplit(self.path).path
        if not local:
            require(path not in LOCAL_ONLY,"missing",404)
            peer=ipaddress.ip_address(self.client_address[0])
            require(any(peer in net for net in PRIVATE),"private_net",403)
        if self.command=="GET" and path in STATIC:
            file=STATIC[path]
            target=ROOT/"web"/file
            require(not target.is_symlink() and target.is_file(),"missing",404)
            return self.reply(200,target.read_bytes(),MIME[file.split(".")[-1]])
        data=None
        if self.command=="GET":
            require(path in ("/api/book","/api/host","/api/codes"),"missing",404)
        else:
            require(path in ("/api/enter","/api/guest","/api/staff","/api/ask"),"missing",404)
            length=self.headers.get("Content-Length","")
            require(re.fullmatch(r"[0-9]{1,4}",length) and 0<int(length)<=1800
                    and self.headers.get_content_type()=="application/json"
                    and not self.headers.get("Transfer-Encoding"))
            data=json.loads(self.rfile.read(int(length)))
            require(type(data) is dict)
        result=self.server.app.api(path,data,self.headers.get("X-Visit",""))
        self.reply(200,result)

    do_GET=dispatch
    do_POST=dispatch


def main():
    p=argparse.ArgumentParser()
    p.add_argument("--port",type=int,default=8732)
    p.add_argument("--data-dir",type=Path,default=ROOT/"data")
    p.add_argument("--offline",action="store_true",help="use only the local multilingual knowledge base")
    p.add_argument("--lan",help="optional private IPv4 address on this device, for a trusted Wi-Fi network")
    args=p.parse_args()
    os.umask(0o077)
    if args.lan:
        ip=ipaddress.ip_address(args.lan)
        if not any(ip in net for net in PRIVATE):
            p.error("--lan 只接受本机的局域网 IPv4 地址")
    args.data_dir.mkdir(mode=0o700,parents=True,exist_ok=True)
    db=args.data_dir/DATABASE_NAME
    try:
        initialize(db)
    except (ValueError,sqlite3.Error) as err:
        p.error("32 号数据库不可用。"+str(err))
    with ThreadingHTTPServer(("127.0.0.1",args.port),Handler) as primary:
        port=primary.server_port
        base="http://"+(args.lan or "127.0.0.1")+":"+str(port)
        second=None
        if args.lan:
            second=ThreadingHTTPServer((args.lan,port),Handler)
        print(f"http://127.0.0.1:{port}/",flush=True)
        print(f"本机桌牌与当班入口  http://127.0.0.1:{port}/host",flush=True)
        try:
            primary.app=Restaurant(db,base,None if args.offline else ROOT/".env")
            if second:
                second.app=primary.app
                threading.Thread(target=second.serve_forever,daemon=True).start()
                print("餐厅局域网  "+base,flush=True)
            primary.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            if second:
                if hasattr(second,"app"):
                    second.shutdown()
                second.server_close()


if __name__=="__main__":
    main()
