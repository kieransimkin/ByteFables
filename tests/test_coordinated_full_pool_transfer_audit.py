import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-coordinated-full-pool-transfer.py"
spec=importlib.util.spec_from_file_location("full_pool",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


def width(x):
    return {str(w):dict(nativeDelta=x,sharedDelta=x,sharedHit=0,nativeDistance=.1) for w in a.WIDTHS}


def slot(i,id,gain):
    return dict(index=i,id=id,localGain=gain,status="qualified",development={"byWidth":width(.1)})


class TransferTests(unittest.TestCase):
    def test_coverage_and_duplicate_slots(self):
        l=dict(seed=1,strength=64,status="proposed",pool=[slot(0,"a",.1),slot(1,"a",.2),slot(2,"b",.3),dict(status="rejected")],
               choices=dict(random=1,local=-1))
        rows=a.collect([l])
        self.assertEqual([r["slots"] for r in rows],[[0,1],[2]])
        self.assertEqual([r["selected"] for r in rows],[True,False])
        self.assertEqual(rows[0]["localGain"],.1)
        l["pool"][1]["development"]["byWidth"]=width(.2)
        with self.assertRaises(ValueError):
            a.collect([l])
    def test_fixtures(self):
        xs=[x for p in a.PANELS for x in a.fixtures(p)]
        self.assertEqual(len(xs),128)
        self.assertEqual(len(set(xs)),128)
        self.assertEqual([len(x) for x in a.fixtures("fresh-a")],[64]*32+[66]*32)
    def test_associations_and_nulls(self):
        rows=[dict(seed=i//2,strength=64,selected=i%2==0,slots=[i],localGain=i,
                   development=width(i),fresh={p:{"byWidth":width(i)} for p in a.PANELS}) for i in range(4)]
        s=a.summarize(rows)
        self.assertAlmostEqual(s["64:all"]["byWidth"]["32"]["localToFreshNative"]["withinPool"],1)
        self.assertIsNone(s["64:selected"]["byWidth"]["32"]["localToFreshNative"]["withinPool"])
        self.assertIsNone(s["256:all"]["byWidth"]["32"]["nativeMean"])
        self.assertIsNone(a.corr([1,1],[0,1]))
        self.assertAlmostEqual(a.corr([1,2,3],[3,2,1]),-1)
    def test_between_pool_offsets_removed(self):
        rows=[dict(seed=1,strength=64,x=1,y=3),dict(seed=1,strength=64,x=2,y=2),
              dict(seed=2,strength=64,x=101,y=103),dict(seed=2,strength=64,x=102,y=102)]
        r=a.association(rows,lambda r:r["x"],lambda r:r["y"])
        self.assertGreater(r["pooled"],.99)
        self.assertAlmostEqual(r["withinPool"],-1)


if __name__=="__main__":
    unittest.main()
