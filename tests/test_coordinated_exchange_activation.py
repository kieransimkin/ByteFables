import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/coordinated-exchange-activation.py"
spec=importlib.util.spec_from_file_location("activation",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)

class AccountingTests(unittest.TestCase):
    def test_identity_and_same_text_nonzero(self):
        result=a.accounting([{"d":.25},{"d":-.125},{"d":.5}],"d",[0,0,1])
        self.assertEqual(result["strata"]["unchanged"]["nonzero"],2)
        self.assertAlmostEqual(result["strata"]["unchanged"]["meanDelta"],.0625)
        self.assertAlmostEqual(sum(v["contribution"] for v in result["strata"].values()),result["overallMean"])
    def test_empty_and_all_unchanged(self):
        x=a.accounting([],"d",[])
        self.assertIsNone(x["overallMean"])
        self.assertIsNone(x["strata"]["changed"]["contribution"])
        y=a.accounting([{"d":.2}],"d",[0])
        self.assertIsNone(y["strata"]["changed"]["meanDelta"])
        self.assertEqual(y["strata"]["changed"]["contribution"],0)
        with self.assertRaises(ValueError):
            a.accounting([{"d":.1}],"d",[2])
    def test_paired_activation_categories(self):
        def attempt(label,flags,score):
            return {"id":label,"obs":[dict(width=32,index=i,sharedHits=flags[i%4],
                      sharedDelta=score[i%4],sharedReferenceSha256=str(i)) for i in range(a.N)]}
        r=attempt("r",[0,1,0,1],[0,.25,.125,.5])
        s=attempt("s",[0,0,1,1],[.125,0,.25,.75])
        x=a.paired(r,s,32)
        self.assertTrue(all(v["n"]==16 for v in x["strata"].values()))
        self.assertAlmostEqual(x["meanDifference"],.0625)
        self.assertAlmostEqual(sum(v["contribution"] for v in x["strata"].values()),x["meanDifference"])
    def test_missing_group(self):
        g=a.group([])
        self.assertEqual(g["qualified"],0)
        self.assertIsNone(g["shared"]["overallMean"])
        self.assertIsNone(g["meanFullRankExposure"])

if __name__=="__main__":
    unittest.main()
