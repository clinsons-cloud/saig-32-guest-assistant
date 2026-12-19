"""End-to-end HTTP tests. Each test starts its own isolated local data store."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from urllib.error import HTTPError
from urllib.request import build_opener, ProxyHandler, Request


class Rehearsal(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.data_dir = work.name
        self.addCleanup(work.cleanup)
        self.start()
        self.addCleanup(self.stop)

    def start(self):
        server = Path(__file__).resolve().parents[1] / "serve.py"
        self.process = subprocess.Popen(
            [sys.executable, "-B", str(server), "--port", "0", "--data-dir", self.data_dir],
            stdout=subprocess.PIPE, text=True,
        )
        self.url = self.process.stdout.readline().strip()
        self.assertTrue(self.url.startswith("http://127.0.0.1:"))

    def stop(self):
        self.process.terminate()
        self.process.wait(timeout=5)
        self.process.stdout.close()

    def call(self, change=None, desk="A08", status=200, origin=None):
        headers = {"Content-Type": "application/json"}
        if origin:
            headers["Origin"] = origin
        body = json.dumps(change).encode() if change is not None else None
        req = Request(self.url + "api/desks/" + desk, data=body, headers=headers)
        try:
            response = build_opener(ProxyHandler({})).open(req, timeout=4)
        except HTTPError as e:
            response = e
        with response:
            self.assertEqual(response.status, status)
            return json.load(response)

    def test_status_survives_process_restart(self):
        first = self.call({"action": "ring", "ticket": 0})
        self.assertEqual(first["state"], "pending")
        next_step = self.call({"action": "accept", "ticket": first["ticket"]})
        self.assertEqual(next_step["state"], "accepted")
        self.stop()
        self.start()
        self.assertEqual(self.call(), next_step)
        self.assertEqual(self.call({"action": "arrive", "ticket": first["ticket"]})["state"], "arrived")

    def test_only_one_active_request_per_desk(self):
        with ThreadPoolExecutor(max_workers=4) as pool:
            calls = list(pool.map(lambda _: self.call({"action": "ring", "ticket": 0}), range(4)))
        self.assertTrue(all(item == calls[0] for item in calls))
        self.assertEqual(self.call(desk="B03")["state"], "idle")
        later = self.call({"action": "ring", "ticket": 0}, "B03")
        self.assertNotEqual(calls[0]["team"], later["team"])
        self.assertNotEqual(calls[0]["ticket"], later["ticket"])

    def test_cancel_reassign_and_stale_action(self):
        ticket = self.call({"action": "ring", "ticket": 0})["ticket"]
        self.call({"action": "arrive", "ticket": ticket}, status=409)
        self.assertEqual(self.call({"action": "escalate", "ticket": ticket})["state"], "redirect")
        self.assertEqual(self.call({"action": "cancel", "ticket": ticket})["state"], "cancelled")
        new = self.call({"action": "ring", "ticket": ticket})
        self.assertNotEqual(ticket, new["ticket"])
        self.assertEqual(self.call({"action": "accept", "ticket": ticket}, status=409), new)

    def test_reject_unexpected_content(self):
        self.call(desk="unknown", status=404)
        self.call({"action": "ring", "ticket": 0, "text": "not accepted"}, status=400)
        self.call({"action": "ring", "ticket": 0}, status=403, origin="https://example.org")
        self.call({"action": "ring", "ticket": True}, status=400)
        self.assertEqual(self.call()["state"], "idle")

    def test_public_files_are_explicit(self):
        local = build_opener(ProxyHandler({}))
        for name in ("", "app.js", "content.js", "illustrations.js", "styles.css", "favicon.svg"):
            with local.open(self.url + name, timeout=4) as page:
                self.assertTrue(page.read())
        for name in (".env", ".env.example", "data/saig32.sqlite3", "data/rehearsal.sqlite3",
                     "backend/schema.sql", "serve.py", "backend/service.py", ".git/config"):
            with self.assertRaises(HTTPError) as failure:
                local.open(self.url + name, timeout=4)
            with failure.exception as response:
                self.assertEqual(response.status, 404)


if __name__ == "__main__":
    unittest.main()
