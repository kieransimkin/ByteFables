import importlib.util
import unittest
from pathlib import Path

path = Path(__file__).resolve().parents[1] / "experiments/mnemonic/audit-objective-evolution.py"
spec = importlib.util.spec_from_file_location("audit", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


def row(ident, coherent, absurd, diligent):
    return {"id":ident,"development":{p:{w:dict(zip(b.HEADS,(coherent,absurd,diligent)))
                                        for w in b.WIDTHS} for p in b.DEV}}


class AuditTests(unittest.TestCase):
    def test_selection_replay_and_ties(self):
        ref=row("ref",.5,.2,.3)
        silly=row("silly",.6,.9,.1)
        careful=row("careful",.7,.3,.8)
        bad=row("bad",.8,1,1)
        bad["development"][b.DEV[1]][b.WIDTHS[1]]["coherent"]=.49
        self.assertEqual(b.select([ref,silly,careful,bad],ref,"absurd")["id"],"silly")
        self.assertEqual(b.select([ref,silly,careful,bad],ref,"diligent")["id"],"careful")
        self.assertEqual(b.select([ref,bad],ref,"coherent")["id"],"ref")
        self.assertEqual(b.select([ref,row("tie",.5,.2,.3)],ref,"coherent")["id"],"ref")

    def test_fixture_coverage(self):
        xs=[x for s in b.SEEDS for p in b.COUNTS for x in b.fixtures(s,p)]
        self.assertEqual(len(xs),len(set(xs)))
        self.assertEqual(len(xs),104)
        self.assertEqual(len(b.base_fixtures()),12)
        self.assertFalse(set(xs)&set(b.base_fixtures()))

    def test_assessment_arithmetic(self):
        scores=dict.fromkeys(b.METRICS,.5)
        q={p:{"rows":{w:[{"storySha256":"a"*64,"scores":dict(scores)} for _ in range(8)]
                        for w in b.WIDTHS},"means":{w:dict(scores) for w in b.WIDTHS}}
           for p in b.HELD}
        b.check_assessment(q)
        q[b.HELD[0]]["means"]["32"]["absurd"]=.6
        with self.assertRaises(ValueError):
            b.check_assessment(q)


if __name__=="__main__":
    unittest.main()
