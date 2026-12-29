import importlib.util
import math
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/"experiments/mnemonic/audit-full-pool-transfer.py"
spec=importlib.util.spec_from_file_location("audit",path)
audit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


def panel():
    return [{"width":32 if i<32 else 33,"index":i%32,
             "storySha256":audit.digest(str(i).encode()),
             "scores":{k:.5 for k in audit.GOALS}} for i in range(64)]


class AuditTests(unittest.TestCase):
    def test_paired_variance(self):
        base,other=panel(),panel()
        for i in range(32):
            other[i]["scores"]["semanticDistinctiveness"]=.75 if i%2 else .25
        x=audit.panel_stats(base,other,32)
        self.assertEqual(x["delta"]["semanticDistinctiveness"],0)
        self.assertEqual(x["semanticPositive"],16)
        self.assertEqual(x["semanticNegative"],16)
        self.assertAlmostEqual(x["semanticPairedSampleVariance"],2/31)
        self.assertAlmostEqual(x["semanticPairedStandardError"],math.sqrt(2/31/32))
        self.assertEqual(audit.panel_stats(base,base,33)["semanticPairedStandardError"],0)

    def test_invalid_observations(self):
        p=panel()
        p[0]["index"]=1
        with self.assertRaises(ValueError):
            audit.validate_panel(p)
        p=panel()
        p[0]["scores"]["coherent"]=float("nan")
        with self.assertRaises(ValueError):
            audit.validate_panel(p)
        p=panel()
        p[0]["scores"]["coherent"]=True
        with self.assertRaises(ValueError):
            audit.validate_panel(p)

    def test_correlations_and_receipts(self):
        self.assertAlmostEqual(audit.corr([1,2,3],[3,2,1]),-1)
        self.assertIsNone(audit.corr([1,1],[1,2]))
        self.assertEqual(len(set(audit.fixture_hashes().values())),2)
        audit.equal({"x":-0.0},{"x":0})
        for a,b in [({"x":.1},{"x":.2}),({"x":1},{"x":True}),({"x":1},{"y":1})]:
            with self.assertRaises(ValueError):
                audit.equal(a,b)


if __name__=="__main__":
    unittest.main()
