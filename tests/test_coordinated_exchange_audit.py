import importlib.util
from pathlib import Path
import unittest
from copy import deepcopy

path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-coordinated-exchange.py"
spec=importlib.util.spec_from_file_location("audit",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)

def toy():
    return {"resources":{"sentences":[{"graph":{"start":"s","nodes":{
        "s":{"accept":False,"edges":[{"words":["a"],"to":"x"},{"words":["b"],"to":"y"}]},
        "x":{"accept":False,"edges":[{"words":["c","e","f"],"to":"z"}]},
        "y":{"accept":False,"edges":[{"words":["d","e","f"],"to":"z"}]},
        "z":{"accept":True,"edges":[{"words":["g"],"to":"end"}]},
        "end":{"accept":True,"edges":[]}}}}]},"program":{}}

def edits():
    return [dict(sentence=0,node=n,index=0,rank=0,before=x,after=y)
            for n,x,y in [("x","c","d"),("y","d","c")]]

def observations():
    out=[]
    for w in a.WIDTHS:
        for i in range(a.N):
            r=dict(width=w,index=i,nativeDelta=.25,sharedDelta=-.125,
                   coherenceDelta=0,nativeDistance=1/(23 if w==32 else 24),sharedDistance=0,sharedHits=0)
            for mode in ("native","shared"):
                r[mode+"ReferenceSha256"]=a.sha(f"{mode}/{w}/{i}".encode())
                r[mode+"CandidateSha256"]=a.sha(f"candidate/{w}/{i}".encode()) if mode=="native" else r[mode+"ReferenceSha256"]
            out.append(r)
    return out

class AuditTests(unittest.TestCase):
    def test_inverse_and_exact_counts(self):
        ref=toy()
        g,counts=a.reconstruct(ref,edits(),1)
        self.assertEqual(a.edge_at(g,(0,"x",0))["words"],["d","e","f"])
        self.assertEqual(a.edge_at(ref,(0,"x",0))["words"],["c","e","f"])
        self.assertEqual(a.clause_counts(ref,{}),(6,6))
        self.assertEqual(a.clause_counts(ref,counts),(4,4))
        self.assertEqual(a.capacity(6,6,5),72)
    def test_reject_duplicate_nonreciprocal_or_collision(self):
        for bad in ([edits()[0]]*2,[edits()[0],dict(edits()[1],after="q")],
                    [dict(edits()[0],after="e"),edits()[1]]):
            with self.assertRaises(ValueError):
                a.reconstruct(toy(),bad,1)
    def test_observations_and_missing(self):
        base={}
        s=a.summarize_observations(observations(),base)
        self.assertEqual(s["32"]["nativeDelta"],.25)
        self.assertEqual(s["33"]["sharedHits"],0)
        for key,val in [("sharedHits",1),("nativeDistance",.1),("index",1),("nativeDelta",2)]:
            obs=observations()
            obs[0][key]=val
            with self.assertRaises(ValueError):
                a.summarize_observations(obs,base)
        obs=observations()
        obs[0]["nativeReferenceSha256"]="f"*64
        with self.assertRaises(ValueError):
            a.summarize_observations(obs,base)
        summary=a.summarize([dict(strength=64,status="unavailable")])
        self.assertIsNone(summary["64"]["paired"]["32"]["semanticMinusRandomNative"])
    def test_fixtures_disjoint(self):
        xs=[x for s in a.SEEDS for p,n in (("gate",8),("assessment",64)) for x in a.fixtures(s,p,n)]
        self.assertEqual(len(xs),len(set(xs)))
        self.assertEqual(len(xs),1152)

if __name__=="__main__":
    unittest.main()
