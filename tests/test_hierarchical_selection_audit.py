import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-hierarchical-selection.py"
spec=importlib.util.spec_from_file_location("audit",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


def batch(i,n=0,s=0):
    return dict(index=i,status="qualified",development={"byWidth":{str(w):dict(nativeDelta=n,sharedDelta=s) for w in a.WIDTHS}})


def cells():
    return [dict(edge=e,strength=k,anchor=0,exposure=[(2*e+j)/10]*2,pool=[batch(0),batch(1)])
            for e in range(4) for j,k in enumerate(a.STRENGTHS)]


class HierarchicalAuditTests(unittest.TestCase):
    def test_policy_separation(self):
        c=cells()
        c[1]["pool"][1]=batch(1,.2)
        c[3]["pool"]=[batch(0,.3),batch(1,.4)]
        c[0]["pool"]=[batch(0,.5),batch(1,.5)]
        c[6]["pool"]=[batch(0,s=.6),batch(1,s=.6)]
        x=a.choices(c)
        self.assertEqual(x["native-edge"],dict(edge=1,strength=256,batch=0))
        self.assertEqual(x["native-batch"],dict(edge=0,strength=256,batch=1))
        self.assertEqual(x["native-edge-batch"],dict(edge=1,strength=256,batch=1))
        self.assertEqual(x["native-strength"],dict(edge=0,strength=64,batch=0))
        self.assertEqual(x["native-hierarchy"],dict(edge=0,strength=64,batch=0))
        self.assertEqual(x["shared-hierarchy"],dict(edge=3,strength=64,batch=0))
        self.assertEqual(x["exposure"],dict(edge=3,strength=256,batch=0))
    def test_missing_and_retention(self):
        c=cells()
        c[1]["pool"]=[dict(index=0,status="rejected"),batch(1,.9)]
        x=a.choices(c)
        self.assertIsNone(x["random"])
        self.assertEqual(x["native-batch"],dict(edge=0,strength=256,batch=1))
        self.assertEqual(x["native-retain"],"reference")
        for cell in c:
            cell["pool"]=[dict(index=i,status="rejected") for i in range(2)]
        x=a.choices(c)
        self.assertTrue(all(x[k] is None for k in a.ARMS if k!="native-retain"))
        self.assertEqual(x["native-retain"],"reference")
    def test_seeded_sampling_and_fixture_domains(self):
        top=[dict(edges=[i]) for i in range(8)]
        for seed in a.SEEDS:
            x=a.sampled_edges(seed,top)
            self.assertEqual(len(x),4)
            self.assertEqual(len({tuple(v) for v in x}),4)
            self.assertEqual(x,a.sampled_edges(seed,top))
        rng=a.random_source(0)
        self.assertEqual(rng(2**32),1013904223)
        self.assertEqual(rng(2**32),1196435762)
        xs=[x for s in a.SEEDS for split,n in (("gate",8),("development",32),("assessment",64)) for x in a.fixtures(s,split,n)]
        self.assertEqual(len(xs),1664)
        self.assertEqual(len(set(xs)),1664)
    def test_aggregate_denominators(self):
        by_width={str(w):{k:0 for k in a.story.METRICS} for w in a.WIDTHS}
        row={"attempts":{arm:dict(choice=None,status="missing") for arm in a.ARMS}}
        row["attempts"]["native-retain"]=dict(choice="reference",status="retained",byWidth=by_width,exposure=[0,0])
        x=a.summarize([row])
        self.assertEqual(x["byArm"]["native-retain"]["retained"],1)
        self.assertEqual(x["byArm"]["native-retain"]["byWidth"]["32"]["nativeDelta"],0)
        self.assertIsNone(x["byArm"]["random"]["byWidth"]["32"])
        self.assertEqual(x["contrasts"]["native-edge-minus-random"]["32"]["n"],0)


if __name__=="__main__":
    unittest.main()
