import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[2]/"experiments/mnemonic/glimmerfable-native-statistical-transfer.py"
spec=importlib.util.spec_from_file_location("transfer",path)
b=importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class TransferTests(unittest.TestCase):
    def test_rank_ties_and_undefined(self):
        self.assertEqual(b.average_ranks([4,2,2,8]),[3,1.5,1.5,4])
        self.assertAlmostEqual(b.spearman([1,2,3],[3,2,1]),-1)
        self.assertAlmostEqual(b.spearman([1,2,2],[1,2,2]),1)
        self.assertIsNone(b.spearman([1,1],[1,2]))
        with self.assertRaises(ValueError):
            b.spearman([1],[1,2])

    def test_reference_tie_and_matched_proxy_deltas(self):
        ids=["reference","candidate"]
        rows=[]
        for panel in b.PANELS:
            for width in b.WIDTHS:
                for index in range(b.N):
                    for i,ident in enumerate(ids):
                        rows.append(dict(id=ident,panel=panel,width=width,index=index,
                            proxies={g:.25+.25*i for g in b.GOALS},
                            arms={a:{"meanLogProbability":(-2+i if index else -2)}
                                  for a in b._ranker.PILOT_ARMS}))
        d=b.summarize(rows,ids)
        for arm in d.values():
            for group in arm.values():
                self.assertEqual(group["referenceRetained"],1)
                self.assertEqual(group["fixtures"][0]["topTies"],2)
                self.assertEqual(group["definedCorrelations"]["coherent"],3)
                self.assertAlmostEqual(group["meanProxyDelta"]["coherent"],.1875)
        with self.assertRaises(ValueError):
            b.summarize(rows[:-1],ids)

    def test_shard_commitment_rejected(self):
        with self.assertRaises(ValueError):
            b.validate({},b"{}")


if __name__=="__main__":
    unittest.main()
