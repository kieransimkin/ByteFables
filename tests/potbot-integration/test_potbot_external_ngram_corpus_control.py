"""Synthetic tests of corpus custody and normalized conditional distributions."""
import importlib.util
import math
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-external-ngram-corpus-control.py"
spec = importlib.util.spec_from_file_location("external_control", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class ExternalControlTests(unittest.TestCase):
    def test_boundaries_and_encoding(self):
        raw = (b"License header.\r\n*** START OF THIS PROJECT GUTENBERG EBOOK TEST ***\r\n"
               b"The cat sleeps. A dog barks!\r\n*** END OF THIS PROJECT GUTENBERG EBOOK TEST ***\r\nFooter.")
        self.assertEqual(b.segments(raw, "ascii"), [("the","cat","sleeps"),("a","dog","barks")])
        with self.assertRaises(ValueError):
            b.segments(b"missing markers", "ascii")
        with self.assertRaises(ValueError):
            b.load_book("train", raw)

    def test_git_blob_identity(self):
        self.assertEqual(b.git_blob(b""), "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391")

    def test_probability_mass_and_unseen_context(self):
        model = b.LM([("the","cat"),("the","dog"),("cat","sleeps")])
        self.assertEqual(model.vocab, {"the","cat",b.EOS,b.UNK})
        for ctx in ((b.BOS,b.BOS),("the","cat"),("absent","absent")):
            for n in b.ORDERS:
                p = [model.probability(ctx,w,n) for w in model.vocab]
                self.assertAlmostEqual(sum(p),1)
                self.assertTrue(all(x>0 for x in p))
        self.assertEqual(model.probability(("absent","absent"),"cat",3),
                         model.probability(("absent","absent"),"cat",1))

    def test_all_smoothing_methods_normalize_and_back_off(self):
        for scheme in b.SMOOTHING:
            model = b.LM([("the","cat"),("the","cat"),("the","dog"),("cat","sleeps")],
                         smoothing=scheme)
            for ctx in ((b.BOS,b.BOS), ("the","cat"), ("absent","absent")):
                for order in b.ORDERS:
                    self.assertAlmostEqual(sum(model.probability(ctx,w,order) for w in model.vocab),1)
                    self.assertTrue(all(model.probability(ctx,w,order)>0 for w in model.vocab))
            self.assertAlmostEqual(model.probability(("absent","absent"),"cat",3),
                                   model.probability(("absent","absent"),"cat",1))
        with self.assertRaises(ValueError):
            b.LM([("a",)], smoothing="invented")

    def test_continuation_type_counts_and_formulas(self):
        training = [("a","b"),("a","b"),("a","c"),("c","b")]
        for scheme in ("witten-bell","absolute-discount"):
            model = b.LM(training,smoothing=scheme)
            self.assertEqual(model.types[2][("a",)],2)
            self.assertEqual(model.contexts[2][("a",)],3)
            p = model.probability((b.BOS,"a"),"b",1)
            expected = ((2 + 2*p)/5 if scheme == "witten-bell" else (1.25 + 1.5*p)/3)
            self.assertAlmostEqual(model.probability((b.BOS,"a"),"b",2),expected)

    def test_same_prediction_denominator_for_all_orders(self):
        model = b.LM([("the","cat"),("the","cat")])
        rows = [b.corpus_score(model,[("the","dog"),("cat",)],n) for n in b.ORDERS]
        for row in rows:
            self.assertEqual((row["segments"],row["predictedTokens"],row["unknownTokens"]),(2,5,1))
            self.assertAlmostEqual(math.exp(row["crossEntropyNats"]),row["perplexity"])
            self.assertGreater(row["perplexity"],1)

    def test_fixed_corpus_roles(self):
        self.assertEqual(set(b.BOOKS), {"train","development","test"})
        self.assertEqual(len({r[0] for r in b.BOOKS.values()}),3)
        self.assertEqual(len({r[4] for r in b.BOOKS.values()}),3)


if __name__ == "__main__":
    unittest.main()
