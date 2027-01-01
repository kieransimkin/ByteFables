import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-blimp-paired-results.py'
spec=importlib.util.spec_from_file_location('paired',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class PairedResultsTests(unittest.TestCase):
    def test_matrix_margins_and_strict_delta(self):
        r=m.matrix_metrics([1,2,3,4,5,6,7,8,9])
        self.assertEqual(r['pairs'],45)
        self.assertEqual(r['armOutcomes'],dict(incorrect=6,tied=15,correct=24))
        self.assertEqual(r['controlOutcomes'],dict(incorrect=12,tied=15,correct=18))
        self.assertEqual((r['armOnlyCorrect'],r['controlOnlyCorrect'],r['bothCorrect'],r['neitherCorrect']),
                         (15,9,9,12))
        self.assertAlmostEqual(r['strictDelta'],6/45)
        self.assertEqual(m.matrix_metrics([0]*9)['strictDelta'],None)

    def test_tie_tolerance_and_nonfinite(self):
        self.assertEqual(m.decision(1e-12,0),1)
        self.assertEqual(m.decision(2e-12,0),2)
        self.assertEqual(m.decision(-2e-12,0),0)
        with self.assertRaises(ValueError):
            m.decision(float('nan'),0.)

    def fixture(self):
        rows=[dict(pairID=i,trainOverlap=i==2,
                   goodScores={'a':a,'b':b},badScores={'a':0,'b':0})
              for i,(a,b) in enumerate([(1,0),(-1,1),(1,-1),(0,0)])]
        counts=lambda c,d,t:dict(correct=c,incorrect=d,tied=t,pairs=c+d+t)
        return dict(rows=rows,pairs=4,
                    all={'a':counts(2,1,1),'b':counts(1,1,2)},
                    withoutTrainOverlap={'a':counts(1,1,1),'b':counts(1,0,2)})

    def test_overlap_and_margins(self):
        r=m.paradigm_matrices(self.fixture(),('a','b'))
        self.assertEqual(r['all'][0]['matrix'],[0,0,1,0,1,0,1,1,0])
        self.assertEqual(r['withoutTrainOverlap'][0]['matrix'],[0,0,1,0,1,0,0,1,0])
        self.assertAlmostEqual(r['all'][0]['strictDelta'],.25)
        self.assertEqual(r['withoutTrainOverlap'][0]['strictDelta'],0)
        corrupt=self.fixture()
        corrupt['all']['a']['correct']=3
        with self.assertRaisesRegex(ValueError,'margins'):
            m.paradigm_matrices(corrupt,('a','b'))

    def test_macro_and_micro(self):
        r=m.paradigm_matrices(self.fixture(),('a','b'))
        z=m.matrix_metrics([0,0,0,0,0,0,0,0,1])
        z.update(arm='a',control='b')
        result=m.aggregate([{'contrasts':r},{'contrasts':{s:[z] for s in m.SUBSETS}}],('a','b'))
        a=result['all'][0]
        self.assertEqual(a['pairs'],5)
        self.assertAlmostEqual(a['strictDelta'],.2)
        self.assertAlmostEqual(a['macroStrictDelta'],.125)
        self.assertEqual((a['strictParadigmsBetter'],a['strictParadigmsWorse'],a['strictParadigmsTied']),
                         (1,0,1))

    def test_report_receipt_hash_guard(self):
        with self.assertRaisesRegex(ValueError,'digest'):
            m.verify_receipt({'schema':'BFL-syntaxfable-blimp-transfer/1'},
                             {'schema':'BFL-syntaxfable-blimp-audit/1','reportSha256':'a'*64},
                             'b'*64)


if __name__=='__main__':
    unittest.main()
