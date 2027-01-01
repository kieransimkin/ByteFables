import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-codec-coverage.py'
spec=importlib.util.spec_from_file_location('coverage',path)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class CoverageTests(unittest.TestCase):
    def test_occurrences_not_unique_types(self):
        r=m.feature_support(['w:cat','w:cat','w:dog','c:noun'],{'w:cat':2.,'c:noun':-1.})
        self.assertEqual((r['known'],r['total'],r['replayScore']),(3,4,1.))
        self.assertEqual(r['byKind'],{'w':{'known':2,'total':3},'c':{'known':1,'total':1}})

    def test_empty_unknown_and_real_zero(self):
        empty=m.feature_support([],{'w:x':0.})
        unknown=m.feature_support(['w:y'],{'w:x':0.})
        known=m.feature_support(['w:x'],{'w:x':0.})
        self.assertEqual([r['replayScore'] for r in (empty,unknown,known)],[0.,0.,0.])
        r=m.aggregate([empty,unknown,known])
        self.assertEqual((r['noGeneratedFeatures'],r['noKnownFeatures'],r['noKnownDespiteGenerated']),(1,2,1))
        self.assertEqual(r['pooledCoverage'],.5)
        self.assertEqual(r['meanStoryCoverage'],.5)
        self.assertIsNone(m.aggregate([empty])['pooledCoverage'])

    def test_pooled_and_macro_distinction(self):
        a=m.feature_support(['w:x'],{'w:x':1.})
        b=m.feature_support(['w:x']+['w:y']*9,{'w:x':1.})
        r=m.aggregate([a,b])
        self.assertAlmostEqual(r['pooledCoverage'],2/11)
        self.assertAlmostEqual(r['meanStoryCoverage'],.55)
        self.assertEqual(r['byKind']['w'],{'known':2,'total':11})

    def test_summary_separates_widths_and_genomes(self):
        rows=[dict(genomeId=g,bytes=w,support={'a':m.feature_support(['w:x'],{'w:x':1.} if g=='g1' else {})})
              for g in ('g1','g2') for w in (32,33)]
        r=m.summarize(rows,['g1','g2'],['a'])
        for w in ('32','33'):
            self.assertEqual(r[w]['all']['a']['pooledCoverage'],.5)
            self.assertEqual(r[w]['g1']['a']['pooledCoverage'],1.)
            self.assertEqual(r[w]['g2']['a']['pooledCoverage'],0.)

if __name__=='__main__':
    unittest.main()
