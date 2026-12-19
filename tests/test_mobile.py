"""Exercise both isolated HTTP sockets. No DNS calls or third-party servers."""
from argparse import ArgumentTypeError
from http.client import HTTPConnection
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from serve import guest_origin, private_interface, scan_svg


class Mobile(unittest.TestCase):
    def start(self, proxy=True, prefix=""):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        cmd = [sys.executable, "-B", str(Path(__file__).resolve().parents[1]/"serve.py"),
               "--port", "0", "--data-dir", tmp.name, "--offline"]
        if proxy:
            cmd += ["--public-origin", "https://stay.example.org/", "--guest-port", "0"]
        if prefix:
            cmd += ["--public-prefix", prefix]
        proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, text=True)
        self.addCleanup(proc.stdout.close)
        self.addCleanup(proc.wait, timeout=4)
        self.addCleanup(proc.terminate)
        self.local = int(proc.stdout.readline().strip().rstrip("/").split(":")[-1])
        if proxy:
            for _ in range(6):
                line = proc.stdout.readline()
                if "127.0.0.1:" in line and "反代" in line:
                    self.guest = int(line.split(":")[-1])
                    return
            self.fail("Guest upstream missing")

    def request(self, path, data=None, *, local=False, status=200, headers=None):
        port = self.local if local else self.guest
        h = {} if local else {"Host":"stay.example.org", "Origin":"https://stay.example.org"}
        h.update(headers or {})
        if data is not None:
            h["Content-Type"] = "application/json"
        conn = HTTPConnection("127.0.0.1", port, timeout=4)
        try:
            conn.request("GET" if data is None else "POST", path,
                         None if data is None else json.dumps(data), h)
            result = conn.getresponse()
            self.assertEqual(result.status, status, path)
            raw = result.read()
            return json.loads(raw) if result.headers.get_content_type()=="application/json" else raw
        finally:
            conn.close()

    def test_no_loopback_guest_code(self):
        self.start(False)
        self.assertEqual(self.request("/api/scan", local=True), {"mode":"local","url":""})
        self.request("/guest-qr.svg", local=True, status=404)
        self.assertIn(b"Guest assistant", self.request("/guest", local=True))

    def test_guest_scope_and_stable_code(self):
        self.start()
        target = "https://stay.example.org/guest"
        self.assertEqual(self.request("/api/scan", local=True, headers={"X-Forwarded-Host":"elsewhere.invalid"}),
                         {"mode":"https", "url":target})
        self.assertEqual(self.request("/guest-qr.svg", local=True), scan_svg(target))
        self.assertIn(b"scan.js",self.request("/scan",local=True))
        for page in ["/guest","/guest/","/guest?demo=1","/guest/table"]:
            html = self.request(page)
            self.assertIn(b'lang="en"',html)
            self.assertNotIn(b"<aside",html)
        self.assertFalse(self.request("/api/book")["rehearsal"])
        self.assertNotIn(b"/host", self.request("/journey/app.js"))
        self.assertEqual(self.request("/api/ask", {"lang":"en","topics":["breakfast","hours"]})["ids"][0],"hours")
        for path in ("/host","/staff","/api/host","/api/codes","/scan","/api/scan","/guest-qr.svg",
                     "/ops.js","/ops.css","/scan.js","/journey/rehearsal.js","/classic",
                     "/.env","/data/saig32-restaurant.sqlite3","/backend/schema.sql","/serve.py"):
            self.request(path,status=404)
        self.request("/api/staff",{},status=404)
        self.request("/api/guest",{"action":"beat"},status=401)
        self.request("/guest",headers={"Host":"localhost:"+str(self.local)},status=403)
        self.request("/api/ask",{},headers={"Origin":"https://unrelated.example.org"},status=403)

    def test_table_guest_can_call_only_local_staff_can_respond(self):
        self.start()
        codes=self.request("/api/codes",local=True)["codes"]
        desk,worker=codes["A08"]["url"],codes["window"]["url"]
        self.assertTrue(desk.startswith("https://stay.example.org/guest/table#pass="))
        self.assertTrue(worker.startswith(f"http://127.0.0.1:{self.local}/staff#pass="))
        pair={"code":worker.split("#pass=")[1],"staff":True}
        self.request("/api/enter",pair,status=404)
        self.request("/api/enter",dict(pair,staff=False),status=401)
        employee={"X-Visit":self.request("/api/enter",pair,local=True)["access"]}
        self.request("/api/staff",{"action":"start","ticket":0},local=True,headers=employee)
        access=self.request("/api/enter",{"code":desk.split("#pass=")[1],"staff":False})["access"]
        guest={"X-Visit":access}
        info=self.request("/api/guest",{"action":"ring","ticket":0,"reason":"service"},headers=guest)
        self.assertEqual((info["desk"],info["routes"]),("A08",[]))
        job={"action":"accept","ticket":info["call"]["ticket"]}
        self.request("/api/staff",job,headers=employee,status=404)
        self.request("/api/staff",job,headers=employee,local=True)
        self.assertEqual(self.request("/api/guest",{"action":"beat"},headers=guest)["call"]["state"],"accepted")

    def test_https_order_site(self):
        self.start(prefix="/32")
        target="https://stay.example.org/32/guest"
        self.assertEqual(self.request("/api/scan",local=True)["url"],target)
        self.assertEqual(self.request("/guest-qr.svg",local=True),scan_svg(target))
        for page in ("/", "/guest", "/guest/table"):
            html=self.request(page)
            self.assertIn(b'src="/32/journey/app.js"',html)
            self.assertIn(b'href="/32/journey/design.css"',html)
            self.assertNotIn(b'src="/journey/',html)
        self.assertIn(b'src="/journey/app.js"',self.request("/guest",local=True))
        codes=self.request("/api/codes",local=True)["codes"]
        self.assertTrue(codes["A08"]["url"].startswith(target+"/table#pass="))
        self.assertEqual(self.request("/api/ask", {"lang":"en","topics":["arrival"]})["ids"][0],"arrival")
        self.request("/host",status=404)

    def test_offline_ignores_service_environment(self):
        from unittest.mock import patch
        from backend.concierge import read_key
        with tempfile.TemporaryDirectory() as folder, patch.dict(
                "os.environ", dict.fromkeys(["SAIG_API_KEY"], "unit-test-placeholder"), clear=True):
            self.assertEqual(read_key(None),"")
            self.assertEqual(read_key(Path(folder)/".env"),"unit-test-placeholder")

    def test_printed_code_never_depends_on_local_or_table_context(self):
        from serve import CARD_SVG, PUBLISHED_BASE
        self.start(False)
        expected = scan_svg("https://saig.lantian.online/32/guest")
        self.assertEqual(PUBLISHED_BASE, "https://saig.lantian.online/32")
        self.assertEqual(self.request(CARD_SVG+"?lang=de&demo=1", local=True,
                         headers={"X-Forwarded-Host":"elsewhere.invalid"}), expected)
        for route in ["/", "/guest", "/host", "/staff"]:
            self.assertIn(b'/journey/desktop.js', self.request(route, local=True))
        self.request("/guest-qr.svg", local=True, status=404)

    def test_desktop_card_uses_configured_prefix_with_no_management_access(self):
        from serve import CARD_SVG
        self.start(prefix="/32")
        expected = scan_svg("https://stay.example.org/32/guest")
        for local in [True, False]:
            self.assertEqual(self.request(CARD_SVG, local=local), expected)
        for page in ["/", "/guest"]:
            html=self.request(page)
            self.assertIn(b'/32/journey/desktop.js',html)
            self.assertIn(b'/32/journey/desktop.css',html)
        for path in ["/journey/desktop.js", "/journey/desktop.css"]:
            data=self.request(path)
            for private in [b"/api/host", b"/api/codes", b"/api/staff", b"/scan", b"#pass="]:
                self.assertNotIn(private,data)
        for path in ["/staff", "/host", "/scan", "/guest-qr.svg", "/api/scan", "/api/codes"]:
            self.request(path,status=404)

    def test_network_options(self):
        self.assertEqual(str(private_interface("192.168.4.9").network),"192.168.4.0/24")
        self.assertEqual(str(private_interface("10.8.0.9/28").network),"10.8.0.0/28")
        for value in ["0.0.0.0","127.0.0.1","::","10.0.0.5/0","198.51.100.1"]:
            with self.assertRaises(ArgumentTypeError):
                private_interface(value)
        for value in ["http://stay.example.org","https://127.0.0.1","https://localhost",
                      "https://guest.local","https://stay.example.org/host","https://x@stay.example.org",
                      "https://stay.example.org?key=1","https://stay.example.org/#pass=test"]:
            with self.assertRaises(ArgumentTypeError):
                guest_origin(value)
