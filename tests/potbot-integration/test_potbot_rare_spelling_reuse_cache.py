"""Synthetic cache lifecycle, support and prefix-only tests."""
import importlib.util
import math
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-rare-spelling-reuse-cache.py"
spec = importlib.util.spec_from_file_location("reuse", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class CacheTests(unittest.TestCase):
    def test_window_counts_actual_words_and_evicts(self):
        c=b.Cache({"the"},window=3)
        c.observe("fox")
        c.observe("fox")
        c.observe("the")
        self.assertEqual(c.counts,{"fox":2})
        c.observe("wolf")
        self.assertEqual(c.counts,{"fox":1,"wolf":1})
        c.observe("the")
        self.assertEqual(c.counts,{"wolf":1})
        self.assertEqual(c.total,1)
        with self.assertRaises(ValueError):
            c.observe(b._ext.EOS)

    def test_normalized_mixture_and_empty_fallback(self):
        c=b.Cache(set())
        self.assertEqual(c.log_probability("fox",math.log(.2)),math.log(.2))
        c.observe("fox")
        c.observe("fox")
        c.observe("wolf")
        distribution={"fox":.2,"wolf":.3,"cat":.5}
        values={w:math.exp(c.log_probability(w,math.log(p))) for w,p in distribution.items()}
        self.assertAlmostEqual(sum(values.values()),1)
        self.assertAlmostEqual(values["fox"],(20*.2+2)/23)
        self.assertAlmostEqual(values["cat"],20*.5/23)

    def test_prefix_only_reset_and_rolling_scope(self):
        m=b.Reuse([("the","cat","walked"),("the","cat","running")])
        r=list(m.score_segments([("fox","fox"),("fox",)]))
        self.assertEqual(r[0][4],(False,False))
        self.assertEqual(r[0][1],(r[0][1][0],)*3)
        self.assertEqual(r[1][4],(True,True))
        self.assertEqual(r[3][4],(False,True))
        self.assertEqual(r[3][1][0],r[3][1][1])
        self.assertGreater(r[3][1][2],r[3][1][0])
        self.assertEqual(list(m.score_segments([("fox",)]))[0],r[0])

    def test_prefix_does_not_depend_on_future_suffix(self):
        m=b.Reuse([("the","cat","walked"),("the","cat","running")])
        prefix=list(m.score_segments([("fox","wolf","fox")]))
        longer=list(m.score_segments([("fox","wolf","fox","wolf","wolf")]))
        self.assertEqual(prefix[:3],longer[:3])

    def test_hit_miss_decomposition_and_denominators(self):
        m=b.Reuse([("the","cat","walked"),("the","cat","running")])
        d=b.aggregate(list(m.score_segments([("fox","fox","the","wolf"),("fox",)])))
        self.assertEqual((d["predictedTokens"],d["rareTokens"],d["rareCharacters"]),(7,4,13))
        for arm in b.ARMS[1:]:
            a=d["arms"][arm]
            self.assertEqual(a["cacheHits"]+a["cacheMisses"],4)
            delta=a["cacheHits"]*a["meanHitDeltaNats"]+a["cacheMisses"]*a["meanMissDeltaNats"]
            self.assertAlmostEqual(a["wordCrossEntropyNats"]-d["arms"]["global"]["wordCrossEntropyNats"],delta/7)
        no=b.aggregate(list(m.score_segments([("the","cat")])))
        self.assertIsNone(no["arms"]["rolling-cache"]["meanHitDeltaNats"])
        with self.assertRaises(ValueError):
            b.aggregate([])


if __name__=="__main__":
    unittest.main()
