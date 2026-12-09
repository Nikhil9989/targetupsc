"""python3 -m unittest scripts/pyq/test_build_pyq.py"""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).parent))
import build_pyq as b  # noqa: E402


class Merge(unittest.TestCase):
    def test_joins_split_questions_and_cross_checks_against_ocr(self):
        with tempfile.TemporaryDirectory() as d:
            p1, p2 = Path(d, "p-3.jpg"), Path(d, "p-4.jpg")
            p1.with_suffix(".ocr.txt").write_text("Consider the following statements about the monsoon trough")
            p2.with_suffix(".ocr.txt").write_text("Which of the statements given above is correct Only one Only two")
            res = [
                (p1, {"questions": [{"n": 7, "part": "", "q": "Consider the following statements about the monsoon trough", "st": [], "tail": "", "o": [], "complete": False}]}),
                (p2, {"questions": [{"n": 7, "part": "", "q": "", "st": [], "tail": "Which of the statements given above is correct?", "o": ["Only one", "Only two", "Only three", "None"], "complete": True}]}),
            ]
            qs = b.merge({"id": "P"}, res)
            self.assertEqual(len(qs), 1)
            self.assertEqual(qs[0]["pages"], [3, 4])
            self.assertEqual(len(qs[0]["o"]), 4)
            self.assertGreater(qs[0]["ocrMatch"], 0.85)

    def test_invented_text_is_flagged(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d, "p-2.jpg")
            p.with_suffix(".ocr.txt").write_text("Discuss the role of tribunals")
            qs = b.merge({"id": "M"}, [(p, {"questions": [{"n": 1, "q": "Explain quantum entanglement with satellites", "complete": True}]})])
            self.assertLess(qs[0]["ocrMatch"], 0.5)


class Keys(unittest.TestCase):
    def test_official_key_overrides_and_records_disagreement(self):
        keys = {"P2025-GS1": {"source": "UPSC key 2025", "answers": {"1": "b", "2": "dropped"}}}
        with mock.patch.object(Path, "read_text", return_value=json.dumps(keys)), mock.patch.object(Path, "exists", return_value=True):
            qs = [{"n": 1, "a": 2}, {"n": 2, "a": 0}, {"n": 3, "a": 1, "ans": {"by": "claude"}}]
            self.assertEqual(b.apply_keys({"id": "P2025-GS1"}, qs), 2)
        self.assertEqual(qs[0]["a"], 1)
        self.assertEqual(qs[0]["ans"]["claudeDisagreed"], "c")
        self.assertTrue(qs[1]["ans"]["dropped"])
        self.assertNotIn("a", qs[1])
        self.assertEqual(qs[2]["ans"]["by"], "claude")


if __name__ == "__main__":
    unittest.main()
