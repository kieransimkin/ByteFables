"""Synthetic probability and finite-known-lexicon exclusion checks."""
import importlib.util
import math
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-open-vocabulary-character-control.py"
spec = importlib.util.spec_from_file_location("char_control", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class CharacterControlTests(unittest.TestCase):
    def setUp(self):
        self.model = b.Hybrid([("the","cat","walked"),("the","cat","running"),
                               ("the","dog","slowly"),("the","dog","7")])

    def test_normalization_and_positive_end_probability(self):
        for model in self.model.spelling.values():
            self.assertAlmostEqual(sum((model.starts[c]+1)/(model.start_total+len(b.CHARS))
                                       for c in b.CHARS),1)
            for history in ("^a","ab","zz","^7"):
                probs = [model.conditional(history,c) for c in (*b.CHARS,b.END)]
                self.assertAlmostEqual(sum(probs),1)
                self.assertTrue(all(p>0 for p in probs))

    def test_exclusion_and_renormalization(self):
        for model in self.model.spelling.values():
            self.assertAlmostEqual(model.known_mass,sum(math.exp(model.raw_log(w))
                                                       for w in self.model.known))
            self.assertAlmostEqual(math.exp(model.unknown_log("walking"))*(1-model.known_mass),
                                   math.exp(model.raw_log("walking")))
            with self.assertRaises(ValueError):
                model.unknown_log("cat")
            with self.assertRaises(ValueError):
                model.raw_log("")
            with self.assertRaises(ValueError):
                model.raw_log("cat!")

    def test_hybrid_decomposition_and_word_distinction(self):
        a = self.model.scores(("the","cat","walking"))
        c = self.model.scores(("the","cat","talking"))
        self.assertEqual(len(a),4)
        self.assertEqual(a[2][0],c[2][0])
        self.assertNotEqual(a[2][1],c[2][1])
        self.assertEqual(a[0][1],(0.0,)*3)
        report = b.aggregate(a)
        self.assertEqual(report["rareTokens"],1)
        self.assertEqual(report["rareCharacters"],7)
        for order in b.ORDERS:
            row=report["spellingOrders"][str(order)]
            self.assertAlmostEqual(row["wordCrossEntropyNats"],
                                   report["coarseCrossEntropyNats"]+row["rareSpellingNatsPerWord"]/4)

    def test_no_rare_tokens(self):
        report=b.aggregate(self.model.scores(("the","cat")))
        self.assertEqual(report["rareTokens"],0)
        for row in report["spellingOrders"].values():
            self.assertIsNone(row["rareSpellingNatsPerWord"])
            self.assertEqual(row["wordPerplexity"],report["coarsePerplexity"])
        with self.assertRaises(ValueError):
            b.aggregate([])


if __name__=="__main__":
    unittest.main()
