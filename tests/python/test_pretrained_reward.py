import sys
import unittest
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from pretrained_reward import fit_linear, logits, pair_metrics, unit_rows, validate_context, ordinal_metrics
from benchmark_pretrained_rewards import lemma_summary,context_benchmark,quality_benchmark
from pretrained_reward import CRITERIA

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

    def test_equal_lemma_macro_does_not_overweight_frequent_verb(self):
        m=lemma_summary([1,1,1,-1],[1,1,1,1],[{"lemma":"a"}]*3+[{"lemma":"b"}])
        self.assertEqual(m["lemmas"],2)
        self.assertEqual(m["macroAccuracy"],.5)
        self.assertEqual(m,lemma_summary([1,1,1,-1],[1,1,1,1],[{"lemma":"a"}]*3+[{"lemma":"b"}]))

    def test_holdout_label_changes_do_not_modify_learned_heads(self):
        class Encoder:
            def encode(self,texts,*,target=False):
                # Deliberately synthetic deterministic feature fixture,
                # never used as a substitute for actual pretrained inference.
                a=unit_rows([[1.,len(t)%7+1.,sum(map(ord,t))%11+1.] for t in texts])
                return {"sentence":a,**({"contextual-target":a[:,::-1]} if target else {})}
        def pair(v,s,c,b):
            return {"left":"Clerks "+v+" papers.","right":"Clerks "+v+" stones.",
                    "verb":v,"lemma":v,"split":s,"choice":c,"kind":"reciprocal","block":b}
        rows=[pair("filed","train","left","a"),pair("weighed","train","right","a"),
              pair("indexed","holdout","left","b"),pair("measured","holdout","right","b")]
        heads,_,_,review=context_benchmark(rows,Encoder())
        changed=[{**r,"choice":"right" if r["choice"]=="left" else "left"} if r["split"]=="holdout" else r for r in rows]
        self.assertEqual(heads,context_benchmark(changed,Encoder())[0])
        self.assertTrue(all(r["split"]=="train" for r in review))
        def label(t,s,g,y):
            return {"text":t,"split":s,"group":g,"source":"fixture","ratings":{k:y for k in CRITERIA}}
        original=[label("Training good.","train","a",4),label("Training bad.","train","a",0),
                  label("Original good.","holdout","b",4),label("Original bad.","holdout","b",0)]
        expanded=original+[label("Added good.","holdout","c",4),label("Added bad.","holdout","c",0)]
        h,_=quality_benchmark(expanded,original,Encoder())
        updated=original+[label("Added good.","holdout","c",0),label("Added bad.","holdout","c",4)]
        self.assertEqual(h,quality_benchmark(updated,original,Encoder())[0])

if __name__=="__main__":
    unittest.main()
