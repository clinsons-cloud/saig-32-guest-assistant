"""Local acceptance checks for real visits, staffing and anonymous statistics."""
from pathlib import Path
import tempfile
import time
import unittest
from backend.service import Invalid, Passes, enter, identity, initialize, midnight, staff, transaction
from backend.social import interact, outcome


class Journey(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name)/"trip.sqlite3"
        initialize(self.path)
        self.t = midnight(int(time.time()))+16*3600
        self.passes = Passes()

    def pair(self, zone):
        with transaction(self.path) as db:
            result = enter(db, self.passes, dict(staff=zone not in ("A08", "B03"),
                           code=self.passes.issue(zone, self.t)[0]), self.t)
            return identity(result["access"])

    def call(self, person, action="beat", **kw):
        with transaction(self.path) as db:
            return interact(db, person, dict(action=action, **kw), self.t)

    def crew(self, person, action="beat", number=0):
        with transaction(self.path) as db:
            return staff(db, person, dict(action=action, ticket=number), self.t)

    def join(self, country="DE", language="de", party="family"):
        user = self.pair("B03")
        self.call(user, "join", consent=True, region=country, party=party, language=language)
        return user

    def stats(self):
        with transaction(self.path) as db:
            return outcome(db, self.t)

    def plan(self, person, kind="familyGuide", day=1, seats=4):
        return self.call(person, "publish", kind="walk", day=day, share=kind, seats=seats,
                         stops=[dict(place=p,minute=m) for p,m in
                            zip(("banov","museum","han","lake"), (600,635,760,855))])

    def test_meeting_after_explicit_adult_agreement_and_restart(self):
        a, b, outsider = self.join("AT"), self.join(), self.pair("A08")
        self.plan(a)
        self.assertEqual(self.call(outsider)["routes"], [])
        route = self.call(b, "apply", id=1, people=2)["routes"][0]
        self.assertEqual(route["meet"], "")
        self.assertFalse(any(k in str(route) for k in ("B03",a,b)))
        self.assertEqual(self.stats()["guides"], 0)
        chosen = self.call(a, "accept", id=1, application=1)["routes"][0]
        initialize(self.path)
        self.assertRegex(chosen["meet"], "^[0-9]{4}$")
        self.assertEqual(chosen["meet"], self.call(b)["routes"][0]["meet"])
        self.assertEqual(self.stats()["guides"], 1)
        self.call(b, "withdraw", id=1)
        self.assertEqual(self.stats()["guides"], 0)

    def test_no_profile_or_child_data_and_no_unaccompanied_children(self):
        a, b = self.join("AT"), self.join()
        student = self.join("FR","de","students")
        other = self.join("FR","en")
        self.plan(a)
        for user, size in ((student,2),(other,2),(b,1)):
            with self.assertRaises(Invalid):
                self.call(user, "apply", id=1, people=size)
        with self.assertRaises(Invalid):
            self.call(b,"apply",id=1,people=2,child="test")
        with self.assertRaises(Invalid):
            self.plan(student,"kids")
        childOnly=self.plan(b,"kids")["routes"][-1]
        self.assertEqual(self.call(other,"apply",id=childOnly["id"],people=2)["routes"][-1]["status"],"pending")

    def test_real_activity_never_assumes_a_sale(self):
        user=self.pair("A08")
        for k in ["food","guide","shop","experience","partner"]:
            self.call(user,"interest",kind=k)
        with self.assertRaises(Invalid):
            self.call(user,"interest",kind="sale")
        self.assertEqual(self.stats(),dict(food=1,guide=1,shop=1,experience=1,partner=1,plans=0,guides=0,agreements=0))
        self.t+=86400
        self.assertEqual(self.stats(),dict(plans=0,guides=0,agreements=0))

    def test_today_cannot_be_in_the_past_and_tomorrow_is_allowed(self):
        user=self.join()
        for invalid in (0, -1, 2, False):
            with self.assertRaises(Invalid):
                self.plan(user,day=invalid)
        r = self.plan(user)["routes"][0]
        self.assertEqual(r["departure"],midnight(self.t)+86400+600*60)

    def test_handover_uses_active_people_and_does_not_duplicate_a_completion(self):
        crew = {k:self.pair(k) for k in ("window","terrace","inside","lobby")}
        for person in crew.values():
            self.crew(person,"start")
        user=self.pair("A08")
        self.assertEqual(self.call(user)["team"],list(crew))
        ticket=self.call(user,"ring",reason="service",ticket=0)["call"]["ticket"]
        self.crew(crew["window"],"received",ticket)
        self.crew(crew["window"],"transfer",ticket)
        self.assertEqual(self.call(user)["call"]["station"],"terrace")
        self.crew(crew["terrace"],"accept",ticket)
        self.crew(crew["terrace"],"arrive",ticket)
        with self.assertRaises(Invalid):
            self.crew(crew["terrace"],"arrive",ticket)
        self.assertEqual(self.stats()["served"],1)
        self.t+=20
        self.assertEqual(self.call(user)["team"],[])
