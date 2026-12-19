"""Exercise service rules against a real, isolated SQLite file."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sqlite3
import tempfile
import time
import unittest
from backend.service import (DATABASE_NAME, Invalid, Passes, enter, identity, initialize,
                             midnight, staff, transaction)
from backend.social import interact


class Restaurant(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db = Path(folder.name) / DATABASE_NAME
        initialize(self.db)
        self.now = midnight(int(time.time())) + 8*3600
        self.codes = Passes()
        self.a = self.scan("A08")
        self.b = self.scan("B03")
        self.c = self.scan("A08")

    def scan(self, desk):
        with transaction(self.db) as db:
            code = self.codes.issue(desk, self.now)[0]
            target = enter(db, self.codes, {"code":code, "staff":desk in ("window","inside")}, self.now)
            return identity(target["access"])

    def g(self, member, action="beat", **kwargs):
        with transaction(self.db) as db:
            return interact(db, member, dict(action=action, **kwargs), self.now)

    def s(self, member, action="beat", ticket=0):
        with transaction(self.db) as db:
            return staff(db, member, dict(action=action, ticket=ticket), self.now)

    def join(self, *who):
        for member in who:
            self.g(member, "join", consent=True, language="ko", region="KR", party="family")

    def post(self, kind="walk", seats=2):
        stops=[dict(place="banov", minute=540)]
        if kind=="walk":
            stops.append(dict(place="river", minute=580))
        return self.g(self.a,"publish",kind=kind,seats=seats,share="guide" if kind=="walk" else "coffee",stops=stops)["routes"][0]

    def test_two_phones_same_qr_only_consent_see_current_guests(self):
        self.join(self.a)
        self.post()
        self.assertEqual(self.g(self.c)["routes"], [])
        with self.assertRaises(Invalid):
            self.g(self.b,"apply",id=1,people=2)
        self.join(self.b)
        item=self.g(self.b)["routes"][0]
        self.assertFalse(item["own"])
        self.assertNotIn("desk",item)
        self.assertNotIn(self.a,str(item))
        self.assertNotIn("A08",str(item))
        self.g(self.a,"leave")
        self.assertEqual(self.g(self.b)["routes"], [])

    def test_first_two_approvals_compete_for_one_seat(self):
        self.join(self.a,self.b,self.c)
        route=self.post(seats=1)
        for member in [self.b,self.c]:
            item=self.g(member,"apply",id=route["id"],people=1)["routes"][0]
            self.assertEqual(item["status"],"pending")
            self.assertEqual(item["meet"],"")
        requests=self.g(self.a)["routes"][0]["requests"]
        def accept(req):
            try:
                self.g(self.a,"accept",id=route["id"],application=req["id"])
                return True
            except Invalid:
                return False
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(accept, requests)),1)
        new=self.g(self.a)["routes"][0]
        self.assertEqual(new["left"],0)
        self.assertTrue(new["meet"])
        winner=next(x for x in (self.b,self.c) if self.g(x)["routes"][0]["status"]=="accepted")
        self.assertEqual(self.g(winner)["routes"][0]["meet"],new["meet"])
        self.g(winner,"withdraw",id=route["id"])
        self.assertEqual(self.g(self.a)["routes"][0]["left"],1)

    def test_rejection_withdrawal_and_coffee(self):
        self.join(self.a,self.b,self.c)
        route=self.post(kind="coffee")
        self.g(self.b,"apply",id=route["id"],people=2)
        one=self.g(self.a)["routes"][0]["requests"][0]["id"]
        with self.assertRaises(Invalid):
            self.g(self.b,"accept",id=route["id"],application=one)
        self.g(self.a,"decline",id=route["id"],application=one)
        self.assertEqual(self.g(self.b)["routes"][0]["status"],"declined")
        self.g(self.c,"apply",id=route["id"],people=1)
        self.g(self.c,"withdraw",id=route["id"])
        self.assertEqual(self.g(self.a)["routes"][0]["requests"],[])
        self.g(self.a,"close",id=route["id"])
        self.assertEqual(self.g(self.c)["routes"],[])

    def test_agreement_survives_opt_out_but_not_overnight(self):
        self.join(self.a,self.b)
        self.post()
        self.g(self.b,"apply",id=1,people=1)
        self.g(self.a,"accept",id=1,application=1)
        self.g(self.a,"leave")
        self.join(self.c)
        self.assertEqual(self.g(self.c)["routes"],[])
        self.now+=5600
        b=self.g(self.b)
        self.assertFalse(b["desk"])
        self.assertEqual(b["routes"][0]["status"],"accepted")
        self.now+=86400
        with self.assertRaises(Invalid):
            self.g(self.b)

    def test_opt_out_for_inactive_visitors(self):
        self.join(self.a,self.b)
        self.post()
        self.now+=75
        self.g(self.b)
        self.now+=30
        self.assertFalse(self.g(self.b)["routes"])
        self.assertIsNone(self.g(self.a)["profile"])

    def test_only_choices_no_personal_fields(self):
        for more in [{"consent":False},{"room":"x"},{"party":"x"},{"region":"x"}]:
            data=dict(language="ko",region="",party="solo",consent=True)
            data.update(more)
            with self.assertRaises(Invalid):
                self.g(self.a,"join",**data)
        self.join(self.a)
        for times in [[500,499],[505,505],[450,480],[1300,1445]]:
            with self.assertRaises(Invalid):
                self.g(self.a,"publish",kind="walk",seats=2,share="walk",
                       stops=[dict(place=p,minute=m) for p,m in zip(["banov","river"],times)])

    def test_table_codes_expire_staff_codes_single_use(self):
        table, expires=self.codes.issue("A08",self.now)
        badge,_=self.codes.issue("inside",self.now)
        with self.assertRaises(Invalid):
            self.codes.redeem(table,True,self.now)
        with self.assertRaises(Invalid):
            self.codes.redeem(table,False,expires)
        self.codes.redeem(badge,True,self.now)
        with self.assertRaises(Invalid):
            self.codes.redeem(badge,True,self.now)
        with self.assertRaises(Invalid):
            self.s(self.a,"start")

    def test_queue_receipt_accept_restart_completion(self):
        c=self.g(self.a,"ring",ticket=0,reason="question")["call"]
        self.assertEqual(c["station"],"waiting")
        worker=self.scan("window")
        self.assertEqual(self.s(worker,"start")["tickets"][0]["desk"],"A08")
        self.s(worker,"received",c["ticket"])
        self.assertEqual(self.g(self.a)["call"]["state"],"seen")
        self.s(worker,"accept",c["ticket"])
        initialize(self.db)
        self.assertEqual(self.g(self.a)["call"]["state"],"accepted")
        self.s(worker,"arrive",c["ticket"])
        self.assertEqual(self.g(self.a)["call"]["state"],"arrived")
        self.assertEqual(self.g(self.b)["call"]["state"],"idle")
        with self.assertRaises(Invalid):
            self.g(self.a,"cancel",ticket=c["ticket"],reason="service")

    def test_duplicate_rings_and_stale_service_actions(self):
        def ring(x):
            return self.g(x,"ring",ticket=0,reason="service")["call"]["ticket"]
        with ThreadPoolExecutor(8) as pool:
            self.assertEqual(len(set(pool.map(ring,[self.a,self.c]*4))),1)
        self.g(self.a,"cancel",ticket=1,reason="service")
        with self.assertRaises(Invalid):
            ring(self.c)
        self.g(self.a,"ring",ticket=1,reason="service")
        self.assertEqual(self.g(self.a)["call"]["ticket"],2)

    def test_delivery_by_zone_then_transfer_when_unanswered(self):
        win,inside=self.scan("window"),self.scan("inside")
        self.s(win,"start")
        self.s(inside,"start")
        self.assertEqual(self.g(self.a)["online"],2)
        one=self.g(self.a,"ring",ticket=0,reason="transport")["call"]
        self.assertEqual(one["station"],"window")
        self.assertEqual(self.s(inside)["tickets"],[])
        with self.assertRaises(Invalid):
            self.s(inside,"accept",one["ticket"])
        self.s(win,"received",one["ticket"])
        for _ in range(3):
            self.now+=11
            self.s(win)
            self.s(inside)
        self.assertEqual(self.g(self.a)["call"]["station"],"inside")
        self.s(inside,"accept",one["ticket"])
        with self.assertRaises(Invalid):
            self.s(win,"accept",one["ticket"])

    def test_staff_offline_and_no_fabricated_acceptance(self):
        win,inside=self.scan("window"),self.scan("inside")
        self.s(win,"start")
        self.s(inside,"start")
        self.g(self.a,"ring",ticket=0,reason="breakfast")
        self.s(win,"stop")
        self.assertEqual(self.g(self.a)["call"]["station"],"inside")
        self.now+=20
        state=self.g(self.a)
        self.assertEqual(state["online"],0)
        self.assertEqual(state["call"]["station"],"waiting")
        self.assertEqual(state["call"]["state"],"pending")
