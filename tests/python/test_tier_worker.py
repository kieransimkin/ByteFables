"""Tier worker request protocol checks without downloads."""
import sys
import unittest
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from tier_worker import evaluate,validate_texts
from pretrained_reward import CRITERIA

class EncoderFixture:
    def encode(self,texts):
        return {"sentence":np.ones((len(texts),384))/np.sqrt(384)}
class TierWorkerTests(unittest.TestCase):
    def test_bounded_sorted_batches(self):
        self.assertEqual(validate_texts(["Cats watched birds."],True),["Cats watched birds."])
        for bad in [["Zebra.","Ant."],["Cats.","Cats."],["invalid"],["A "+"a"*512+"."],["Cats watched." ]]:
            with self.assertRaises(ValueError):
                validate_texts(bad,True)
    def test_identity_and_finite_scores(self):
        ensemble={"heads":{k:{"minilm":{"weights":[0.]*384,"bias":.25}} for k in CRITERIA}}
        request={"schema":"BFL-tier-request/0","id":1,"sentences":["Cats watched birds."],"triples":[]}
        result=evaluate(request,EncoderFixture(),ensemble)
        self.assertEqual(result["id"],1)
        self.assertEqual(result["minilm"],[[.25]*6])
        self.assertEqual(result["masked"],[])
        with self.assertRaisesRegex(ValueError,"not enabled"):
            evaluate({**request,"triples":["Cats watched birds."]},EncoderFixture(),ensemble)

if __name__=="__main__":
    unittest.main()
