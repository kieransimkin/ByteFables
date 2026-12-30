import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-exposure-coherence-transfer.py"
spec=importlib.util.spec_from_file_location("audit",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)

def row(seed,id,dev,x,y,selected=True):
    return dict(seed=seed,id=id,slots=[0],selected=selected,development={str(w):{"coherenceDelta":dev} for w in a.WIDTHS},
        fresh={p:{"obs":[dict(width=w,index=i,coherenceDelta=v) for w in a.WIDTHS for i in range(a.N)]} for p,v in zip(a.PANELS,(x,y))})

class CoherenceTransferAuditTests(unittest.TestCase):
    def test_fixture_count_and_widths(self):
        xs=[x for p in a.PANELS for x in a.fixtures(p)]
        self.assertEqual(len(xs),256)
        self.assertEqual(len(set(xs)),256)
        self.assertEqual([len(x) for x in a.fixtures(a.PANELS[0])],[64]*64+[66]*64)
    def test_centering_and_empty_strata(self):
        rows=[row(1,"a",.1,.1,.3),row(1,"b",.2,.2,.2),row(2,"c",.7,.7,.9),row(2,"d",.8,.8,.8)]
        s=a.summarize(rows)
        self.assertGreater(s["all"]["byWidth"]["32"]["prefixToPanelB"]["64"]["pooled"],.9)
        self.assertAlmostEqual(s["all"]["byWidth"]["32"]["prefixToPanelB"]["64"]["withinSeed"],-1)
        self.assertIsNone(s["unselected"]["byWidth"]["32"]["freshMean"])
    def test_signs_and_null(self):
        rows=[row(1,"a",.1,.1,-.1),row(1,"b",-.1,-.1,.1),row(1,"c",0,0,0,False),row(1,"d",-.2,-.2,-.2,False)]
        s=a.summarize(rows)
        self.assertEqual(s["all"]["jointPrefixSigns"]["32"],dict(bothPass=1,predictedPassOnly=1,freshPassOnly=1,bothFail=1))
        self.assertIsNone(a.corr([0,0],[1,2]))
    def test_duplicate_slots(self):
        p=lambda i,id:dict(index=i,id=id,status="qualified",development={"byWidth":{"32":{"coherenceDelta":0},"33":{"coherenceDelta":0}}})
        locks=[dict(seed=1,choices={"exposure":1,"anchor-retain":-1},pool=[p(0,"a"),p(1,"a"),p(2,"b"),dict(index=3,status="rejected")])]
        rows=a.collect(locks)
        self.assertEqual([r["slots"] for r in rows],[[0,1],[2]])
        self.assertEqual([r["selected"] for r in rows],[True,False])

if __name__=="__main__":
    unittest.main()
