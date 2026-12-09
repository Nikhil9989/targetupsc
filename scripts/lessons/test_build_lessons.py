"""python3 -m unittest scripts/lessons/test_build_lessons.py"""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import build_lessons as B  # noqa: E402


def concept(cid, ids):
    return {
        "id": cid, "t": "How it works", "home": "GS I", "prompt": "Explain it.", "topicIds": ids + ["GS9.FAKE.01"],
        "keys": [{"k": f"Idea {i}", "re": f"idea{i}|plate", "card": {"q": "q", "a": "a"}} for i in range(4)],
        "mis": [{"re": "plates? (stand|stay) still", "fix": "Plates move a few cm a year."}],
        "model": " ".join(["word"] * 60),
    }


def fake(a):
    angles = [{"p": p, "ids": ids, "str": [], "pts": ["A point."], "sq": "Q?", "sa": "A.", "di": False} for p, ids in a["by_paper"].items()]
    angles.append({"p": "CSAT", "ids": [], "str": [], "pts": ["Read the table."], "sq": "", "sa": "", "di": True})
    first = next(iter(a["by_paper"].values()))
    return {
        "answerQ": "Discuss. (150 words)",
        "guess": [{"k": "x", "t": "X", "e": "🏔"}] * 3,
        "chain": [{"e": "🏔", "t": "Step", "s": "Something happens", "k": ""}] * 4,
        "angles": angles,
        "di": {"title": "Glacier retreat, m (illustrative)", "cols": ["2010", "2020"], "rows": [{"label": "Gangotri", "a": 20, "b": 25}, {"label": "Zemu", "a": 10, "b": 9}], "q": "Which retreated more?", "a": 0, "why": "Gangotri."},
        "facts": [{"q": "q", "a": "a"}] * 5,
        "depthCps": ["one", "two", "three"],
        "map": [{"k": "k", "a": "a"}] * 5,
        "cards": [{"q": "q", "a": "a"}] * 8,
        "links": [{"p": "GS I", "re": "plate|fold"}],
        "explain": [concept("mech", first), concept("risk", first)],
        "teach": concept("anything", a["topics"]),
    }


class T(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = B.load_map()
        cls.idx = next(i for i, a in enumerate(cls.d["anchors"]) if a["id"] == "A02")
        cls.a = cls.d["anchors"][cls.idx]

    def test_request_uses_the_map(self):
        r = B.request_for(self.d, self.a, "{}")
        self.assertEqual(r["anchor"]["id"], "A02")
        self.assertEqual({t["id"] for t in r["topics"]}, set(self.a["topics"]))
        self.assertIn(r["depthId"], self.a["topics"])

    def test_good_lesson_passes_and_matches_a01_keys(self):
        L = B.to_storage(self.d, self.a, fake(self.a), self.idx)
        self.assertEqual(B.problems(self.d, L), [])
        a01 = json.loads((B.OUT / "A01.json").read_text())
        self.assertLessEqual(set(a01) - {"meta"}, set(L))
        self.assertEqual(L["TEACH"]["id"], "whole")
        self.assertNotIn("GS9.FAKE.01", L["EXPL"][0]["topicIds"])  # ids outside the anchor are dropped
        self.assertEqual(L["ANCHOR"]["next"]["id"], "A03")
        self.assertEqual(L["DI"]["rows"][0], ["Gangotri", 20, 25])

    def test_bad_lesson_is_caught(self):
        out = fake(self.a)
        out["explain"][0]["keys"][0]["re"] = "Plate(" 
        out["di"]["a"] = 7
        out["angles"] = [x for x in out["angles"] if x["p"] != "GS2"]
        out["answerQ"] = "Discuss."
        ps = " | ".join(B.problems(self.d, B.to_storage(self.d, self.a, out, self.idx)))
        for want in ("uppercase", "bad regex", "data table", "no angle for GS2", "word limit"):
            self.assertIn(want, ps)

    def test_last_anchor_has_no_next(self):
        last = self.d["anchors"][-1]
        L = B.to_storage(self.d, last, fake(last), len(self.d["anchors"]) - 1)
        self.assertNotIn("next", L["ANCHOR"])


if __name__ == "__main__":
    unittest.main()
