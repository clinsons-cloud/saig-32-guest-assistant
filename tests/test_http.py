"""Start actual web processes, including a restart from the same test folder."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from urllib.error import HTTPError
from urllib.request import Request, ProxyHandler, build_opener


class WholeApp(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.data=folder.name
        self.client=build_opener(ProxyHandler({}))
        self.start()
        self.addCleanup(self.stop)

    def start(self):
        self.proc=subprocess.Popen([sys.executable,"-B",str(Path(__file__).resolve().parents[1]/"serve.py"),
                                    "--port","0","--offline","--data-dir",self.data],
                                   stdout=subprocess.PIPE,text=True)
        self.url=self.proc.stdout.readline().strip()
        self.assertTrue(self.url.startswith("http://127.0.0.1:"))

    def stop(self):
        self.proc.terminate()
        self.proc.wait(timeout=5)
        self.proc.stdout.close()

    def req(self,endpoint,body=None,visit="",code=200,headers=None):
        h={"Content-Type":"application/json","X-Visit":visit}
        h.update(headers or {})
        q=Request(self.url+endpoint,json.dumps(body).encode() if body is not None else None,h)
        try:
            response=self.client.open(q,timeout=4)
        except HTTPError as error:
            response=error
        with response:
            self.assertEqual(response.status,code)
            return json.load(response) if response.headers.get_content_type()=="application/json" else response.read()

    def login(self,target):
        code=self.req("api/codes")["codes"][target]["url"].split("#pass=")[1]
        return self.req("api/enter",dict(code=code,staff=target=="window"))["access"]

    def test_no_direct_desk_or_private_content(self):
        for path in [".env",".env.example",".git/config","backend/schema.sql","build_review.py","data/saig32-restaurant.sqlite3",
                     "knowledge/hotel.md","api/desks/A08","api/guest","host.html","staff.html"]:
            self.req(path,code=404)
        for path in ("","staff","host","chat.js","styles.css","map.js","streets.json"):
            self.assertTrue(self.req(path))
        self.req("api/enter",{"code":"A08","staff":False},code=401)
        self.req("api/guest",{"action":"beat"},code=401)
        self.req("api/host",headers={"Origin":"https://not-this-app.invalid"},code=403)
        self.req("api/ask",{"text":"test"},code=400)
        self.req("api/ask",{"topics":["bad"],"lang":"zh"},code=400)
        self.req("api/guest",{"action":"ring","ticket":0,"reason":"service","extra":1},self.login("A08"),400)

    def test_received_by_staff_and_restored_after_restart(self):
        seat,other,staff=self.login("A08"),self.login("B03"),self.login("window")
        self.req("api/staff",{"action":"start","ticket":0},seat,401)
        self.req("api/staff",{"action":"start","ticket":0},staff)
        call=self.req("api/guest",{"action":"ring","ticket":0,"reason":"coffee"},seat)["call"]
        self.assertEqual(call["station"],"window")
        for act in ["received","accept"]:
            result=self.req("api/staff",{"action":act,"ticket":call["ticket"]},staff)
            self.assertEqual(result["tickets"][0]["desk"],"A08")
        self.stop()
        self.start()
        self.assertEqual(self.req("api/guest",{"action":"beat"},seat)["call"]["state"],"accepted")
        self.assertEqual(self.req("api/guest",{"action":"beat"},other)["call"]["state"],"idle")
        self.req("api/staff",{"action":"arrive","ticket":call["ticket"]},staff)
        self.assertEqual(self.req("api/guest",{"action":"beat"},seat)["call"]["state"],"arrived")
        info=str(self.req("api/host"))
        for private in (seat,other,staff):
            self.assertNotIn(private,info)

    def test_local_knowledge_and_handoff(self):
        self.assertGreaterEqual(len(self.req("api/book")["facts"]),36)
        self.assertEqual(self.req("api/ask",dict(lang="de",topics=["breakfast","hours"]))["ids"][0],"hours")
        self.assertEqual(self.req("api/ask",dict(lang="en",topics=["unknown"]))["source"],"handoff")
        self.assertEqual(self.req("api/host")["agent"]["counts"],{"local":1,"handoff":1})
