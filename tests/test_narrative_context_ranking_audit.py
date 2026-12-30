import importlib.util
from pathlib import Path
import unittest
spec=importlib.util.spec_from_file_location("audit",Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-narrative-context-ranking.py")
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)

class RankingAuditTests(unittest.TestCase):
    def test_outcomes(self):
        for x,y,m,o in [(1,0,1,"win"),(0,1,-1,"loss"),(0,0,0,"tie"),(None,0,None,"missing")]:
            self.assertEqual(a.outcome(dict(positive=x,negative=y,margin=m,outcome=o)),o)
        with self.assertRaises(ValueError):
            a.outcome(dict(positive=0,negative=1,margin=1,outcome="win"))
        with self.assertRaises(ValueError):
            a.outcome(dict(positive=float("inf"),negative=1,margin=1,outcome="win"))
    def test_tie_tolerance(self):
        self.assertEqual(a.outcome(dict(positive=1e-13,negative=0,margin=1e-13,outcome="tie")),"tie")
    def test_empty_stats(self):
        self.assertIsNone(a.stats([],"constant")["halfTieAccuracy"])
    def test_corpus(self):
        import json
        path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/narrative-contrast-corpus-v1.json"
        c=json.loads(path.read_text())
        rows,counts=a.corpus_rows(c)
        self.assertEqual(len(rows),48)
        self.assertEqual(counts["stories"],96)
        c["families"][0]["pairs"][0]["negative"]+=" Extra."
        with self.assertRaises(ValueError):
            a.corpus_rows(c)

if __name__=="__main__":
    unittest.main()
