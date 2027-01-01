import copy
import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-structural-features.py'
spec=importlib.util.spec_from_file_location('structural',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class StructuralTests(unittest.TestCase):
    def test_boundaries_and_distance_two(self):
        fs=m.features('the fox sleeps','class-structure')
        seq=['^','function:the','other','suffix:s','$']
        self.assertEqual([f for f in fs if f.startswith('t:')],
                         ['t:'+ ' '.join(seq[i:i+3]) for i in range(3)])
        self.assertEqual([f for f in fs if f.startswith('s:')],
                         ['s:'+seq[i]+' '+seq[i+2] for i in range(3)])
        self.assertEqual(m.features('','class-structure'),['c:^ $'])

    def test_controls_and_threshold(self):
        rows=[('a',1,'fox sleeps'),('b',0,'fox sleeps'),('b',1,'the fox')]
        for arm in m.CONTROLS:
            self.assertEqual(m.fit(rows,arm),m.b.fit(rows,arm))
        model=m.fit(rows,'class-plus-trigram')
        self.assertIn('t:^ other suffix:s',model)
        self.assertNotIn('t:^ function:the other',model)

    def test_fold_coverage_and_parity(self):
        rows=[('a',1,'Foxes sleep.'),('a',0,'Sleep foxes.'),
              ('b',1,'Foxes sleep!'),('b',0,'Hares hop.'),
              ('c',1,'Ravens fly.'),('c',0,'Fly ravens.')]
        report=m.evaluate(rows)
        self.assertEqual(report['folds'][0]['excludedNormalizedOverlap'],1)
        self.assertFalse(report['developmentRead'])
        for f in report['folds']:
            self.assertNotIn(f['source'],f['trainingSources'])
            for arm in m.NEW:
                for r in f['coverage'][arm].values():
                    self.assertLessEqual(r['known'],r['total'])
        for a in m.ARMS:
            self.assertEqual(report['summary'][a]['comparableWithinSourcePairs'],3)
        report['matchedControls']=True
        ledger=copy.deepcopy(report)
        ledger['schema']='BFL-syntaxfable-structural-features-independent-summary/1'
        for f in ledger['folds']:
            del f['rows']
        self.assertTrue(m.verify_independent(report,ledger))
        ledger['folds'][0]['coverage']['class-structure']['t']['total']+=1
        with self.assertRaises(ValueError):
            m.verify_independent(report,ledger)


if __name__=='__main__':
    unittest.main()
