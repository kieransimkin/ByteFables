"""Check normalization and continuation counts without corpus downloads."""
import importlib.util
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-external-kn-holdout.py"
spec = importlib.util.spec_from_file_location("kn_holdout", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class KneserNeyTests(unittest.TestCase):
    def setUp(self):
        self.model = b.KneserNey([("a","b","c"), ("a","b","c"), ("d","b","c"),
                                 ("d","b","e"), ("a","x","c")])

    def test_continuation_counts_are_not_raw_counts(self):
        m = self.model
        self.assertEqual(m.ngrams[2][("b","c")],3)
        self.assertEqual(m.cont[2][("b","c")],2)
        self.assertEqual(m.cont[1][("c",)],2)
        self.assertEqual(m.cont_contexts[("b",)],3)
        self.assertEqual(m.cont_types[("b",)],2)

    def test_exact_bigram_and_trigram_formulas(self):
        m = self.model
        p = m.cont[1][("c",)] / m.cont_total
        self.assertAlmostEqual(m.probability(("a","b"),"c",2),
                               (3-.75+.75*2*p)/4)
        lower = (2-.75+.75*2*p)/3
        self.assertAlmostEqual(m.probability(("a","b"),"c",3),
                               (2-.75+.75*lower)/2)
        self.assertAlmostEqual(m.probability(("unseen","b"),"c",3),lower)

    def test_normalization_and_positive_predictions(self):
        m = self.model
        for history in ((b._external.BOS,b._external.BOS), ("a","b"), ("d","b"),
                        ("absent","b"), ("absent","absent")):
            for order in (1,2,3):
                ps = [m.probability(history,w,order) for w in m.vocab]
                self.assertAlmostEqual(sum(ps),1)
                self.assertTrue(all(p>0 for p in ps))

    def test_no_unknown_mass_rejected(self):
        with self.assertRaises(ValueError):
            b.KneserNey([("a","b"),("a","b")])

    def test_fresh_role_and_fixed_discount(self):
        self.assertEqual(b.DISCOUNT,.75)
        self.assertNotIn(b.FRESH[0],{r[0] for r in b._external.BOOKS.values()})
        self.assertEqual(len(b.ARMS),4)
        self.assertEqual(len(set(b.ARMS)),4)
        with self.assertRaises(ValueError):
            b.load_splits(b"",{})


if __name__ == "__main__":
    unittest.main()
