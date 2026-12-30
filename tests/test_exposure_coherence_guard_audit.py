import importlib.util
from pathlib import Path
import unittest
path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-exposure-coherence-guard.py"
spec=importlib.util.spec_from_file_location("audit",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)

def pool(xs):
    return [dict(index=i,status="rejected") if x is None else dict(index=i,status="qualified",development={"byWidth":{str(w):{"coherenceDelta":v} for w,v in zip(a.WIDTHS,x)}}) for i,x in enumerate(xs)]

class GuardAuditTests(unittest.TestCase):
    def test_cyclic_and_cost(self):
        x,b=a.choices(pool([[.2,.1],[.3,-.1],[.1,.4],[.2,.2]]),1)
        self.assertEqual(x,{"exposure":1,"anchor-retain":-1,"first-feasible":2,"best-feasible":3})
        self.assertEqual(b["first-feasible"]["decisionCoherenceScores"],128)
        self.assertEqual(b["best-feasible"]["decisionCoherenceScores"],256)
        self.assertTrue(all(v["decisionSemanticScores"]==0 for v in b.values()))
    def test_missing_and_retained(self):
        x,b=a.choices(pool([None,[-.1,0],None,[0,-.1]]),0)
        self.assertEqual(x,{"exposure":None,"anchor-retain":-1,"first-feasible":-1,"best-feasible":-1})
        self.assertEqual(b["first-feasible"]["decisionCoherenceScores"],128)
        x,_=a.choices(pool([[0,0],None,[0,0],[-.1,-.1]]),2)
        self.assertTrue(all(v==2 for v in x.values()))
    def test_coherence_only(self):
        rows=[dict(width=w,index=0,nativeReferenceSha256="a"*64,nativeCandidateSha256="b"*64,coherenceDelta=.1) for w in a.WIDTHS]
        self.assertEqual(a.coherence_summary(rows,1,{}),{"32":{"coherenceDelta":.1},"33":{"coherenceDelta":.1}})
        rows[0]["nativeDelta"]=.1
        with self.assertRaises(ValueError):
            a.coherence_summary(rows,1,{})
    def test_fixtures_and_empty(self):
        xs=[x for s in a.SEEDS for split,n in (("gate",8),("development",32),("assessment",64)) for x in a.fixtures(s,split,n)]
        self.assertEqual(len(xs),1664)
        self.assertEqual(len(set(xs)),1664)
        self.assertIsNone(a.summarize([])["byArm"]["exposure"]["byWidth"]["32"])

if __name__=="__main__":
    unittest.main()
