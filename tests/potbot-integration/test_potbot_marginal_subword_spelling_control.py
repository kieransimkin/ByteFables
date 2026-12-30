"""Synthetic tests of deterministic training, marginalization and support."""
import importlib.util
import math
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-marginal-subword-spelling-control.py"
spec = importlib.util.spec_from_file_location("subword_control", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class MarginalSubwordTests(unittest.TestCase):
    def test_nonoverlapping_merge_and_deterministic_ties(self):
        self.assertEqual(b.merge(tuple("aaaaa"),("a","a")),("aa","aa","a"))
        a=b.learn(["ab","abc","xy","xyz"],(0,1,2))
        self.assertEqual(a,b.learn(["xyz","xy","abc","ab"],(0,1,2)))
        self.assertEqual(a[1][2],(("a","b"),))
        self.assertEqual(a[2][2],(("a","b"),("x","y")))
        self.assertEqual(len(a[2][0]),len(b._char.CHARS)+2)
        self.assertTrue(all("".join(s)==w for s,w in zip(a[2][1],sorted(["ab","abc","xy","xyz"]))))

    def test_marginal_matches_explicit_segmentation_sum(self):
        m=b.Pieces(b.learn(["aaaa","aaab"],(0,1))[1],[])
        # The only learned unit is aa; aaa has exactly three segmentations.
        expected=math.exp(m.later[b._char.END])*sum(math.exp(m.first[s[0]]+
                    sum(m.later[p] for p in s[1:])) for s in
                    [("a","a","a"),("aa","a"),("a","aa")])
        self.assertAlmostEqual(math.exp(m.raw_log("aaa")),expected)
        self.assertGreater(math.exp(m.raw_log("aaa")),
                           math.exp(m.first["aa"]+m.later["a"]+m.later[b._char.END]))

    def test_piece_probabilities_normalized_and_known_mass_removed(self):
        m=b.Pieces(b.learn(["aaaa","aaab"],(0,1))[1],["aa","b"])
        self.assertAlmostEqual(sum(math.exp(x) for x in m.first.values()),1)
        self.assertAlmostEqual(sum(math.exp(x) for x in m.later.values()),1)
        self.assertGreater(math.exp(m.later[b._char.END]),0)
        self.assertAlmostEqual(m.known_mass,sum(math.exp(m.raw_log(w)) for w in ["aa","b"]))
        self.assertAlmostEqual(math.exp(m.unknown_log("aaa"))*(1-m.known_mass),
                               math.exp(m.raw_log("aaa")))
        self.assertTrue(math.isfinite(m.unknown_log("z9")))
        with self.assertRaises(ValueError):
            m.unknown_log("aa")
        with self.assertRaises(ValueError):
            m.raw_log("")

    def test_zero_merge_matches_character_unigram(self):
        rare=["aaaa","aaab","walking","slowly","7"]
        known=["cat","dog"]
        p=b.Pieces(b.learn(rare,(0,))[0],known)
        c=b._char.Spelling(rare,known,1)
        self.assertAlmostEqual(p.known_mass,c.known_mass)
        for word in ["aaa","walking","z9","talking"]:
            self.assertAlmostEqual(p.unknown_log(word),c.unknown_log(word))

    def test_hybrid_word_denominator_and_all_arms(self):
        m=b.Hybrid([("the","cat","walked"),("the","cat","walking"),
                    ("the","dog","slowly"),("the","dog","7")])
        r=b.aggregate(m.scores(("the","cat","talking")))
        self.assertEqual((r["predictedTokens"],r["rareTokens"],r["rareCharacters"]),(4,1,7))
        self.assertEqual(set(r["arms"]),set(b.ARMS))
        self.assertAlmostEqual(r["arms"]["char-1"]["wordPerplexity"],
                               r["arms"]["piece-0"]["wordPerplexity"])
        for a in r["arms"].values():
            self.assertAlmostEqual(a["wordCrossEntropyNats"],
                                   r["coarseCrossEntropyNats"]+a["rareSpellingNatsPerWord"]/4)
        for a in b.aggregate(m.scores(("the","cat")))["arms"].values():
            self.assertIsNone(a["rareSpellingNatsPerWord"])


if __name__=="__main__":
    unittest.main()
