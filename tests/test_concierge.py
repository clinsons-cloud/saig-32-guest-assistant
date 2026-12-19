"""Every language receives curated evidence. Unrecognised messages cannot reach the model."""
import json
from pathlib import Path
import unittest
from unittest.mock import patch
from urllib.error import URLError
from backend.concierge import BOOK, Concierge, FACTS, TOPICS, LANGS, proposed
from backend.service import Invalid


class ConciergeTests(unittest.TestCase):
    def setUp(self):
        self.logs=[]
        self.bot=Concierge(None,lambda *a:self.logs.append(a))

    def test_coverage_sources_and_languages(self):
        self.assertGreaterEqual(len(FACTS),30)
        self.assertEqual(len(LANGS),5)
        for key,fact in FACTS.items():
            self.assertTrue(TOPICS[key][1])
            self.assertTrue(all(title.strip() and text.strip() for title,text in fact["texts"]))
            self.assertEqual(len(fact["texts"]),len(LANGS))
            if fact["group"]=="story":
                self.assertIn("wuhan.gov.cn",BOOK["sources"][fact["source"]][1])
        self.assertIn("1910",FACTS["built"]["texts"][1][1])
        self.assertIn("10:30",FACTS["hours"]["texts"][1][1])

    def test_unknown_and_extra_fields_cannot_be_forwarded(self):
        with patch("backend.concierge.select_ids") as model:
            self.bot.key="test"
            for topics in ([],["unknown","hours"],["included"],["hours"]):
                self.assertEqual(self.bot.ask(dict(lang="zh",topics=topics))["source"],"handoff")
            for data in [dict(lang="zh",topics=["unknown topic"]),dict(lang="zh",topics=[],text="no"),
                         dict(lang="de",topics=["hours","hours"]),dict(lang="fr",topics=[])]:
                with self.assertRaises(Invalid):
                    self.bot.ask(data)
            model.assert_not_called()

    def test_model_can_change_selection_and_offline_has_grounded_fallback(self):
        self.bot.key="test"
        question=dict(lang="ko",topics=["breakfast","hours"])
        with patch("backend.concierge.select_ids",return_value=["hours"]) as model:
            self.assertEqual(self.bot.ask(question),{"source":"model","ids":["hours"]})
            model.assert_called_once()
        with patch("backend.concierge.select_ids",side_effect=URLError("offline")):
            answer=self.bot.ask(question)
            self.assertEqual(answer["source"],"fallback")
            self.assertEqual(answer["ids"][0],"hours")
        self.assertNotIn("offline",json.dumps(self.logs))

    def test_compound_topics(self):
        self.assertEqual(proposed(["arrival","luggage","hours"]),["luggage"])
        self.assertEqual(proposed(["hours","departure"]),["departure"])
        self.assertEqual(proposed(["diet","restaurant"]),["diet"])
        self.assertEqual(proposed(["breakfast","included"]),["included"])
        self.assertEqual(proposed(["restaurant","hours","coffee"]),["coffee"])
        self.assertEqual(proposed(["laundry","included"]),["laundry"])
        self.assertEqual(proposed(["metro","walk"]),["metro"])
        for k in ("sugar","ride","mealshare","coffee","front","walk","help","airport"):
            self.assertTrue(proposed([k]))
