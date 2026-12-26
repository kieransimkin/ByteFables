import sys
import unittest
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from specialist_ensemble import choose_mixture,groups_and_pairs,fit_ensemble
from pretrained_reward import CRITERIA,unit_rows

class EnsembleTests(unittest.TestCase):
    def test_prefers_accurate_specialist_on_training_oof(self):
        rows=[{"split":"train","group":"a"},{"split":"train","group":"a"}]
        y=np.array([1.,0.])
        surface=np.array([-2.,2.]);transformer=np.array([2.,-2.])
        best,_=choose_mixture(surface,transformer,y,rows,groups_and_pairs(rows))
        self.assertEqual(best["minilmWeight"],1)
        rows[0]["split"]="holdout"
        with self.assertRaisesRegex(ValueError,"training rows only"):
            choose_mixture(surface,transformer,y,rows,groups_and_pairs(rows))

    def test_heldout_ratings_cannot_change_mixture_or_weights(self):
        rows=[]
        for i in range(12):
            for j in range(2):
                rows.append({"text":f"{i}-{j}","group":str(i),"split":"train" if i<10 else "holdout",
                    "ratings":{k:j*4 for k in CRITERIA}})
        original=rows[:-2]
        x=unit_rows([[1.,i%2+1.,i%3+1.] for i in range(len(rows))])
        surface=np.zeros((len(rows),6))
        a,_,_=fit_ensemble(rows,original,x,surface)
        changed=rows[:-2]+[{**r,"ratings":{k:4-r["ratings"][k] for k in CRITERIA}} for r in rows[-2:]]
        b,_,_=fit_ensemble(changed,original,x,surface)
        self.assertEqual(a,b)

if __name__=="__main__":
    unittest.main()
