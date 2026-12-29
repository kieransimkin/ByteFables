import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-shared-rank-fitness.py"
spec=importlib.util.spec_from_file_location("shared_audit",path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


def rows(w=32, shared_gain=0):
    out=[]
    for i in range(32):
        h=a.digest(f"ref-{w}-{i}".encode())
        q=a.digest(f"candidate-{w}-{i}".encode())
        out.append(dict(width=w,index=i,nativeReference=.5,nativeCandidate=.75 if i%2 else .25,
                        sharedReference=.5,sharedCandidate=.5+shared_gain,nativeReferenceSha256=h,nativeCandidateSha256=q,
                        sharedReferenceSha256=h,sharedCandidateSha256=h,nativeDistance=1/(23 if w==32 else 24),sharedDistance=0))
    return out


class SharedRankAuditTests(unittest.TestCase):
    def test_variance_and_zero_ratio(self):
        s=a.summarize(rows())
        self.assertEqual(s["nativeMean"],0)
        self.assertEqual(s["sharedMean"],0)
        self.assertAlmostEqual(s["nativeVariance"],2/31)
        self.assertEqual(s["varianceRatio"],0)
        self.assertEqual(s["sharedUnchanged"],32)
        self.assertEqual(s["nativePositive"],16)

    def test_null_ratio(self):
        r=rows()
        for x in r:
            x["nativeCandidate"]=.5
        s=a.summarize(r)
        self.assertIsNone(s["varianceRatio"])
        self.assertIsNone(a.group([s])["pooledVarianceRatio"])

    def test_invalid_receipts(self):
        for key,value in [("index",1),("sharedDistance",1/23),("nativeDistance",.1),
                          ("nativeReference",float("nan")),("sharedCandidateSha256","invalid"),
                          ("width",33)]:
            r=rows()
            r[0][key]=value
            with self.subTest(key=key), self.assertRaises(ValueError):
                a.summarize(r)

    def test_pool_prediction_and_pooled_ratio(self):
        # Aggregate unequal native variances as a ratio of means, not mean of ratios.
        x=a.summarize(rows())
        y=dict(x,nativeMean=.1,sharedMean=.2,nativeVariance=.2,sharedVariance=.1,varianceRatio=.5)
        z=dict(x,nativeMean=-.1,sharedMean=-.2,nativeVariance=.4,sharedVariance=.1,varianceRatio=.25)
        result=a.summarize_pool([dict(localGain=.2,byPanel={p:{"32":y,"33":y} for p in a.PANELS}),
                                 dict(localGain=-.2,byPanel={p:{"32":z,"33":z} for p in a.PANELS})])["32"]
        self.assertAlmostEqual(result["sharedDevelopmentToNativeAssessment"],1)
        self.assertAlmostEqual(result["development"]["pooledVarianceRatio"],1/3)
        self.assertNotAlmostEqual(result["development"]["pooledVarianceRatio"],.375)
        self.assertEqual(result["assessment"]["observations"],64)
        self.assertIsNone(a.summarize_pool([dict(localGain=0,byPanel={p:{"32":x,"33":x} for p in a.PANELS})])["32"]["sharedDevelopmentToNativeAssessment"])

    def test_fixture_and_tag_receipts(self):
        f,t=a.fixture_receipts()
        self.assertEqual(set(f),set(a.PANELS))
        self.assertEqual(set(t),set(a.PANELS))
        self.assertEqual(len(set(f.values())|set(t.values())),4)
        self.assertEqual((f,t),a.fixture_receipts())


if __name__=="__main__":
    unittest.main()
