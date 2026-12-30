"""Synthetic controls for contextual spelling distributions."""
import importlib.util
import math
from collections import Counter
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-contextual-rare-spelling-control.py"
spec = importlib.util.spec_from_file_location("contextual", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class ContextualTests(unittest.TestCase):
    def setUp(self):
        self.train = [("the","cat","walked"),("the","cat","running"),
                      ("to","jump"),("to","hop"),("may","swim"),("may","rest")]

    def test_singleton_contexts_and_labels(self):
        r = b.singleton_contexts(self.train)
        self.assertEqual(r["jump"],"to")
        self.assertEqual(r["swim"],"modal")
        self.assertEqual(r["walked"],"other")
        self.assertNotIn("cat",r)
        self.assertEqual(b.bucket(b._ext.BOS),"start")
        self.assertEqual(b.bucket("the"),"determiner")
        q = b.shuffle_labels(r)
        self.assertEqual(set(q),set(r))
        self.assertEqual(Counter(q.values()),Counter(r.values()))
        self.assertEqual(q,b.shuffle_labels(dict(reversed(list(r.items())))))

    def test_mixture_is_probability_space_not_log_space(self):
        self.assertAlmostEqual(math.exp(b.logmix(math.log(.1),math.log(.7),.25)),.25)
        self.assertEqual(b.logmix(-3,-2,0),-3)
        self.assertEqual(b.logmix(-3,-2,1),-2)

    def test_experts_share_support_and_counts(self):
        m = b.Contextual(self.train,min_types=1)
        self.assertEqual(m.counts["observed-context"],m.counts["shuffled-context"])
        for group,expert in m.experts["observed-context"].items():
            self.assertEqual(expert.known,m.global_model.known)
            self.assertGreater(m.counts["observed-context"][group],0)
            logs = m.spelling_logs("jumping",group)
            weight = m.counts["observed-context"][group]/(m.counts["observed-context"][group]+100)
            self.assertAlmostEqual(math.exp(logs[2]),(1-weight)*math.exp(logs[0])+
                                   weight*math.exp(expert.unknown_log("jumping")))

    def test_global_fallback_and_common_denominator(self):
        m = b.Contextual(self.train,min_types=100)
        self.assertEqual(m.experts,{"observed-context":{},"shuffled-context":{}})
        r = b.aggregate(m.scores(("the","cat","jumping")))
        self.assertEqual((r["predictedTokens"],r["rareTokens"],r["rareCharacters"]),(4,1,7))
        self.assertEqual(r["arms"]["global"],r["arms"]["observed-context"])
        self.assertEqual(r["arms"]["global"],r["arms"]["shuffled-context"])
        self.assertEqual(sum(x["rareTokens"] for x in r["byContext"].values()),1)

    def test_known_tokens_and_no_rare_case(self):
        m = b.Contextual(self.train,min_types=1)
        r = b.aggregate(m.scores(("the","cat")))
        self.assertEqual(r["rareTokens"],0)
        for a in r["arms"].values():
            self.assertIsNone(a["rareSpellingNatsPerWord"])
            self.assertEqual(a["wordCrossEntropyNats"],r["coarseCrossEntropyNats"])
        with self.assertRaises(ValueError):
            b.aggregate([])


if __name__=="__main__":
    unittest.main()
