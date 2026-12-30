import importlib.util
from pathlib import Path
import unittest
path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-exposure-budget-selection.py"
spec=importlib.util.spec_from_file_location("audit",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)

def cells(allocation):
    return [dict(edge=e,strength=256,anchor=0,exposure=[(8-e)/10]*2,pool=[
        dict(index=i,status="qualified",development={"byWidth":{str(w):dict(nativeDelta=e/10+i/100,sharedDelta=-e/10) for w in a.WIDTHS}})
        for i in range(2)]) for e in a.union(allocation)]

class ExposureBudgetAuditTests(unittest.TestCase):
    def test_allocation_and_fixtures(self):
        for seed in a.SEEDS:
            al=a.allocate(seed)
            self.assertEqual(set(al["targeted"]),set(range(4)))
            self.assertEqual(len(set(al["uniform"])),4)
            self.assertEqual(al,a.allocate(seed))
        xs=[x for s in a.SEEDS for split,n in (("gate",8),("development",32),("assessment",64)) for x in a.fixtures(s,split,n)]
        self.assertEqual(len(xs),1664)
        self.assertEqual(len(set(xs)),1664)
    def test_policy_budget_replay(self):
        al=dict(uniform=[4,5,6,7],targeted=[2,0,1,3])
        x,b=a.choices(al,cells(al))
        self.assertEqual(x["targeted-anchor"],dict(edge=2,strength=256,batch=0))
        self.assertEqual(x["targeted-exposure"],dict(edge=0,strength=256,batch=0))
        self.assertEqual(x["targeted-native"],dict(edge=3,strength=256,batch=1))
        self.assertEqual(x["uniform-native"],dict(edge=7,strength=256,batch=1))
        self.assertEqual(x["targeted-shared"],dict(edge=0,strength=256,batch=0))
        self.assertEqual(b["uniform"],b["targeted"])
        self.assertEqual(b["targeted"]["developmentPairs"],512)
    def test_overlap_and_missing_anchor(self):
        al=dict(uniform=[0,1,4,5],targeted=[2,0,1,3])
        c=cells(al)
        self.assertEqual(len(c),6)
        c[0]["pool"][0]=dict(index=0,status="rejected")
        x,b=a.choices(al,c)
        self.assertIsNone(x["targeted-exposure"])
        self.assertIsNone(x["uniform-exposure"])
        self.assertEqual(b["uniform"]["qualified"],7)
        self.assertEqual(b["targeted"]["completeCells"],3)
    def test_empty_summary(self):
        s=a.summarize([])
        self.assertEqual(len(s["byArm"]),8)
        self.assertEqual(len(s["contrasts"]),12)
        self.assertIsNone(s["byArm"]["targeted-native"]["byWidth"]["32"])
        self.assertEqual(s["byArm"]["targeted-native"]["budget"]["decisionSemanticScores"],0)

if __name__=="__main__":
    unittest.main()
