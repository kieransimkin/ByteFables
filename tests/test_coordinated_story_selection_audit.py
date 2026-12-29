import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-coordinated-story-selection.py"
spec=importlib.util.spec_from_file_location("story_audit",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


def candidate(i, local, native, shared):
    return dict(index=i,status="qualified",localGain=local,
                development=dict(byWidth={str(w):dict(nativeDelta=native[j],sharedDelta=shared[j])
                                          for j,w in enumerate(a.WIDTHS)}))


class StoryAuditTests(unittest.TestCase):
    def test_selector_distinct_policies_and_rejection(self):
        rows=[candidate(0,.8,[.1,-.2],[.3,.3]),candidate(1,.2,[.1,.1],[.2,.2]),
              candidate(2,.1,[.2,.05],[.4,-.1]),dict(index=3,status="rejected",localGain=.9)]
        self.assertEqual(a.choices(rows,3),{"random":None,"local":0,"shared-story":0,
                                            "native-story":1,"native-retain":1})
    def test_ties_and_strict_retention(self):
        rows=[candidate(i,0,[0,0],[0,0]) for i in range(4)]
        self.assertEqual(a.choices(rows,2),{"random":2,"local":2,"shared-story":2,
                                           "native-story":2,"native-retain":-1})
        rows=[dict(index=i,status="rejected") for i in range(4)]
        self.assertEqual(a.choices(rows,2)["native-retain"],-1)
    def test_observation_integrity(self):
        def row(w):
            h=a.sha(str(w).encode())
            return dict(width=w,index=0,nativeDelta=0,sharedDelta=.125,coherenceDelta=0,
                        nativeDistance=0,sharedDistance=0,sharedHit=0,
                        nativeReferenceSha256=h,nativeCandidateSha256=h,sharedReferenceSha256=h,sharedCandidateSha256=h)
        obs=[row(w) for w in a.WIDTHS]
        baseline={}
        self.assertEqual(a.summarize_observations(obs,1,baseline)["32"]["sharedDelta"],.125)
        for key,val in [("sharedHit",1),("nativeDistance",.1),("nativeDelta",2),("index",1)]:
            bad=[dict(obs[0],**{key:val}),obs[1]]
            with self.assertRaises(ValueError):
                a.summarize_observations(bad,1,baseline)
        h="f"*64
        with self.assertRaises(ValueError):
            a.summarize_observations([dict(obs[0],nativeReferenceSha256=h,nativeCandidateSha256=h),obs[1]],1,baseline)
    def test_fixture_disjointness_and_empty_summary(self):
        xs=[x for s in a.SEEDS for split,n in (("gate",8),("development",32),("assessment",64)) for x in a.fixtures(s,split,n)]
        self.assertEqual(len(xs),1664)
        self.assertEqual(len(xs),len(set(xs)))
        self.assertIsNone(a.summarize([dict(strength=64,status="unavailable")])["64"]["byArm"]["random"]["byWidth"]["32"])
    def test_binary64_mean(self):
        self.assertEqual(a.mean([1.0,1e-16,-1.0]),0.0)
        self.assertIsNone(a.mean([]))


if __name__=="__main__":
    unittest.main()
