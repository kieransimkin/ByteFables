import importlib.util
from fractions import Fraction
import os
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-typed-rewrite-ngram-control.py"
spec = importlib.util.spec_from_file_location("ngram", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class NgramTests(unittest.TestCase):
    def test_smoothed_distribution_and_oov(self):
        m = b.Bigram(["the cat", "the dog"])
        self.assertEqual(len(m.vocab), 5)
        self.assertEqual(m.score("the cat"), (Fraction(3,7)*Fraction(2,7)*Fraction(2,6),3,0))
        self.assertEqual(m.score("new word")[2],2)
        self.assertEqual(m.score("new word"),m.score("other tokens"))

    def test_exact_geometric_comparison_and_style_priority(self):
        self.assertTrue(b.better((3,Fraction(1,4),2,(0,1,2)),(3,Fraction(1,3),1,(0,1,2))))
        self.assertTrue(b.better((3,Fraction(1,4),2,(0,1,2)),(3,Fraction(1,2),1,(2,1,0))))
        self.assertFalse(b.better((2,Fraction(9,10),1,(0,1,2)),(3,Fraction(1,99),1,(0,1,2))))

    def test_full_frozen_holdout_and_optimality(self):
        raw = Path(os.environ["BFL_TYPED_REVIEW_EXPORT"]).read_bytes()
        report = b.evaluate(raw)
        base = b._base.evaluate(raw)
        self.assertEqual(report["passingFamilies"],12)
        self.assertEqual(report["sameSetAsStyleThenEdit"],0)
        self.assertEqual(report["sameSetAsFirstFeasible"],0)
        self.assertAlmostEqual(sum(r["ngram"]["meanWordEdit"] for r in report["families"])/12, .3033831908831909)
        self.assertAlmostEqual(sum(r["styleThenEdit"]["meanWordEdit"] for r in report["families"])/12, .45267827216356626)
        self.assertFalse(report["naturalnessMeasured"])
        self.assertEqual(report["admittedSources"],0)
        for r, f in zip(report["families"], base["families"]):
            self.assertEqual(len(set(r["trainingSourceSha256"])),11)
            self.assertNotIn(r["sourceSha256"],r["trainingSourceSha256"])
            best = r["ngram"]
            self.assertEqual(best["stylePasses"],f["styleThenEditOptimal"]["stylePasses"])
            self.assertGreaterEqual(best["meanLogProbability"]+1e-12,r["styleThenEdit"]["meanLogProbability"])
            self.assertEqual(len(set(best["planSha256"])),3)
            self.assertTrue(best["passed"])
        self.assertEqual(report,b.evaluate(raw))
        with self.assertRaises(ValueError):
            b.evaluate(raw+b" ")


if __name__ == "__main__":
    unittest.main()
