import sys
import unittest
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from pretrained_reward import fit_linear, logits, pair_metrics, unit_rows, validate_context, ordinal_metrics

class PretrainedRewardTests(unittest.TestCase):
    def test_pair_fit_and_reciprocal_metric(self):
        x=np.array([[1.,-1.],[-1.,1.]])
        y=np.array([1.,0.])
        head=fit_linear(x,y)
        self.assertEqual(head,fit_linear(x,y))
        m=pair_metrics(logits(head,x),y,["block","block"])
        self.assertEqual(m["accuracy"],1)
        self.assertEqual(m["blockAccuracy"],1)
        self.assertEqual(pair_metrics([0,0],y,["block","block"])["blockAccuracy"],0)
    def test_ties_and_ordinal(self):
        self.assertEqual(pair_metrics([0],[.5])["decisive"],0)
        self.assertIsNone(pair_metrics([0],[.5])["accuracy"])
        self.assertAlmostEqual(pair_metrics([0],[.5])["logLoss"],np.log(2))
        self.assertEqual(ordinal_metrics([10,-10],[1,0])["accuracy"],1)
        with self.assertRaises(ValueError):
            unit_rows([[0,0]])
        with self.assertRaises(ValueError):
            fit_linear([[1,2]],[2])
    def test_lemma_holdout(self):
        def row(v,l,s,choice,block):
            return {"left":"Clerks "+v+" papers.","right":"Clerks "+v+" stones.",
                    "verb":v,"lemma":l,"split":s,"choice":choice,"kind":"reciprocal","block":block}
        d={"schema":"BFL-contextual-contrasts/0","provenance":{"fixture":True},"rows":[
            row("filed","file","train","left","a"),row("weighed","weigh","train","right","a"),
            row("indexed","index","holdout","left","b"),row("measured","measure","holdout","right","b")]}
        self.assertEqual(len(validate_context(d)),4)
        d["rows"][2]["lemma"]="file"
        with self.assertRaisesRegex(ValueError,"leakage"):
            validate_context(d)

if __name__=="__main__":
    unittest.main()
