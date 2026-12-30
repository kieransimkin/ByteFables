"""Synthetic checks of the shared statistical ranker and frozen-pilot binding."""
import importlib.util
import math
import os
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/glimmerfable-statistical-ranker.py"
spec = importlib.util.spec_from_file_location("ranker", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class RankerTests(unittest.TestCase):
    def setUp(self):
        self.train = [("the","cat","walking"),("the","cat","walked"),
                      ("the","dog","slowly"),("the","dog","jumping"),
                      ("to","run"),("to","hop")]
        self.model = b.Ranker(self.train)

    def test_shared_denominator_and_zero_merge(self):
        sentence = [("the","cat","walking","walking")]
        results = {arm:b.aggregate(self.model.score_segments(sentence,arm),arm)
                   for arm in b.ARMS}
        for arm,row in results.items():
            self.assertEqual((row["predictedTokens"],row["rareTokens"],row["rareCharacters"]),(5,2,14))
            self.assertEqual(row["eventSpace"],"coarse-unk" if arm == "coarse" else "actual-normalized-word")
        self.assertAlmostEqual(results["char-1"]["wordCrossEntropyNats"],
                               results["piece-0"]["wordCrossEntropyNats"])
        self.assertIsNone(results["coarse"]["rareSpellingNatsPerWord"])

    def test_existing_adapters_agree_token_by_token(self):
        sentence = ("the","cat","walking","walking")
        old = self.model.base.scores(sentence)
        for i,arm in enumerate(("char-1","char-2","char-3")):
            self.assertEqual(list(self.model.score_segments([sentence],arm)),
                             [(base,extra[i],rare,length) for base,extra,rare,length in old])
        context = self.model.context.scores(sentence)
        for i,arm in enumerate(("shuffled-context","observed-context"),1):
            self.assertEqual(list(self.model.score_segments([sentence],arm)),
                             [(base,extra[i],rare,length) for base,extra,rare,length,_ in context])

    def test_reset_and_scope(self):
        sentence = [("walking","walking")]
        local = list(self.model.score_segments(sentence,"local-cache"))
        self.assertEqual(local,list(self.model.score_segments(sentence,"rolling-cache")))
        list(self.model.score_segments([("walking",)*20],"rolling-cache"))
        self.assertEqual(local,list(self.model.score_segments(sentence,"local-cache")))
        with self.assertRaises(ValueError):
            self.model.candidate_scores([],"rolling-cache")
        with self.assertRaises(ValueError):
            list(self.model.score_segments(sentence,"missing"))
        with self.assertRaises(ValueError):
            b.aggregate([],"char-3")

    def test_frozen_packet_selection_and_binding(self):
        raw = Path(os.environ["BFL_TYPED_REVIEW_EXPORT"]).read_bytes()
        data = b._ext._base._audit.load(raw)
        b._ext._base._audit.audit(data)
        packet = data["packets"][0]["packet"]
        ledger = b._ext._base.enumerate_packet(packet)
        for arm in b.PILOT_ARMS:
            row = self.model.rank_packet(packet,ledger,arm)
            self.assertTrue(row["passed"])
            self.assertEqual(len(set(row["planSha256"])),3)
            self.assertTrue(math.isfinite(row["meanLogProbability"]))
            self.assertEqual(row,self.model.rank_packet(packet,ledger,arm))
            self.assertIn(row["indices"],[r["indices"] for r in ledger["triples"] if r["passed"]])
        with self.assertRaises(ValueError):
            self.model.rank_packet(packet,{**ledger,"packetSha256":"wrong"},"char-3")


if __name__ == "__main__":
    unittest.main()
