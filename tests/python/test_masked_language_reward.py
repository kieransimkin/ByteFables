import sys
import unittest
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from masked_language_reward import word_spans,masked_variants,selected_logprobs,summarize_scores
from benchmark_masked_rewards import features_for,evaluate

class MaskedRewardTests(unittest.TestCase):
    def test_rightward_subtokens_hidden(self):
        # "Cats astonished." -> "cats", "aston", "##ished", "."
        groups=word_spans("Cats astonished.",[(0,0),(0,4),(5,10),(10,15),(15,16),(0,0)])
        self.assertEqual(groups,[[1],[2,3]])
        variants=list(masked_variants([101,5,6,7,8,102],groups,99))
        self.assertEqual(variants[1],([101,5,99,99,8,102],2,6,1))
        self.assertEqual(variants[2],([101,5,6,99,8,102],3,7,1))
        with self.assertRaises(ValueError):
            word_spans("Cats.",[(0,0),(0,2),(0,0)])

    def test_logprob_normalisation(self):
        x=np.array([[[10000,9999],[0,0]],[[0,0],[-10000,-10001]]])
        a=selected_logprobs(x,[0,1],[0,1])
        self.assertAlmostEqual(a[0],-np.log1p(np.exp(-1)))
        self.assertAlmostEqual(a[1],-1-np.log1p(np.exp(-1)))
        self.assertEqual(summarize_scores([{"logprob":-4,"pieces":2},{"logprob":-1,"pieces":1}])["targetMean"],-1)

    def test_context_lift_and_neutral_actor(self):
        class Fixture:
            def score(self,texts,target_only=False):
                return [[{"pieces":1,"logprob":-5 if t.startswith("The ") else -2}] if target_only else
                    [{"pieces":1,"logprob":-1},{"pieces":1,"logprob":-2},{"pieces":1,"logprob":-3}] for t in texts]
        out=features_for(["Kettles startled mice."],Fixture())[0]
        self.assertEqual(out["actualContextLift"],2)
        self.assertEqual(out["genericContextLift"],3)

if __name__=="__main__":
    unittest.main()
