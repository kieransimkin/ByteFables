"""Synthetic normalization, class distinction and score decomposition checks."""
import importlib.util
import math
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-rare-token-signature-control.py"
spec = importlib.util.spec_from_file_location("sig", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class RareSignatureTests(unittest.TestCase):
    def setUp(self):
        self.model = b.SignatureBigram([("the","cat","walked"),("the","cat","running"),
                                       ("the","dog","slowly"),("the","dog","7")])

    def test_signature_precedence_and_vocabulary(self):
        self.assertEqual(b.signature("walking"),"<rare-ing>")
        self.assertEqual(b.signature("kindness"),"<rare-ness>")
        self.assertEqual(b.signature("b2s"),"<rare-digit>")
        self.assertEqual(b.signature("red"),"<rare-other>")
        self.assertEqual(self.model.map("cat"),"cat")
        self.assertEqual(self.model.map("walking"),"<rare-ing>")
        self.assertEqual(self.model.coarse_map("walking"),b._ext.UNK)
        self.assertEqual(len(self.model.alphabet)-len(self.model.coarse.vocab),11)

    def test_normalization_unseen_context_and_absent_class(self):
        m = self.model
        for history in (b._ext.BOS,"the","<rare-ing>","unseen"):
            self.assertAlmostEqual(sum(m.probability(history,t) for t in m.alphabet),1)
            self.assertTrue(all(m.probability(history,t)>0 for t in m.alphabet))
        self.assertAlmostEqual(sum(m.prior(t) for t in b.CLASSES),1)
        self.assertGreater(m.prior("<rare-ness>"),0)

    def test_common_alphabet_and_conditional_decomposition(self):
        m = self.model
        rows = m.scores(("the","cat","walking"))
        self.assertEqual(len(rows),4)
        self.assertEqual(sum(r[4] for r in rows),1)
        for r in rows:
            self.assertLessEqual(r[2],r[0])
            self.assertLessEqual(r[3],r[1])
            if not r[4]:
                self.assertEqual(r[0],r[2])
                self.assertEqual(r[1],r[3])
        report = b.aggregate(rows)
        self.assertEqual(report["rareTokens"],1)
        self.assertEqual(report["rareClassCounts"]["<rare-ing>"],1)
        self.assertAlmostEqual(report["rareConditionalClassCrossEntropyNats"]["baselinePrior"],
                               -math.log(m.prior("<rare-ing>")))
        self.assertEqual(report["predictedTokens"],4)

    def test_no_rare_tokens_and_invalid_empty_scores(self):
        report = b.aggregate(self.model.scores(("the","cat")))
        self.assertEqual(report["rareTokens"],0)
        self.assertIsNone(report["rareConditionalClassCrossEntropyNats"]["signatureContext"])
        with self.assertRaises(ValueError):
            b.aggregate([])


if __name__ == "__main__":
    unittest.main()
