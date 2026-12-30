import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-preconditioned-transfer.py'
spec=importlib.util.spec_from_file_location('transfer',path)
t=importlib.util.module_from_spec(spec)
spec.loader.exec_module(t)


class TransferTests(unittest.TestCase):
    def test_matched_folds_and_controls(self):
        rows=[('a',1,'Penguins applauded.'),('a',0,'Applauded penguins.'),
              ('b',1,'Penguins applauded!'),('b',0,'Foxes counted.'),('b',1,'Foxes slept.'),
              ('c',1,'Ravens flew.'),('d',0,'Flew ravens.')]
        result=t.evaluate(rows)
        self.assertEqual(result['sources'],4)
        self.assertEqual(sum(f['heldRows'] for f in result['folds']),len(rows))
        self.assertFalse(result['developmentRead'])
        self.assertIsNone(result['selectedModel'])
        self.assertEqual(result['folds'][0]['excludedNormalizedOverlap'],1)
        self.assertEqual(result['folds'][1]['excludedNormalizedOverlap'],1)
        for f in result['folds']:
            self.assertNotIn(f['source'],f['trainingSources'])
            for a in t.FEATURE_ARMS:
                trace=f['preconditioned'][a]['trace']
                self.assertAlmostEqual(trace[0]['objective'],f['fixedObjectives'][a][0],places=12)
                self.assertLessEqual(trace[-1]['objective'],trace[0]['objective']+1e-12)
                self.assertTrue(all(set(r['scores'])==set(t.ARMS) for r in f['rows']))
        for m in result['summary'].values():
            self.assertEqual(m['definedSources'],2)
            self.assertEqual(m['comparableWithinSourcePairs'],3)
        self.assertEqual(result['summary']['constant']['macroAuc'],.5)
        for contrasts in result['paired'].values():
            for p in contrasts.values():
                self.assertEqual(p['improved']+p['worsened']+p['tied'],2)


if __name__=='__main__':
    unittest.main()
