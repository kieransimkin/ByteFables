import importlib.util
import math
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-source-balanced.py'
spec=importlib.util.spec_from_file_location('balanced',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class BalancedTests(unittest.TestCase):
    def test_equal_mass_and_determinism(self):
        rows=[('large',1,'Penguins applauded.')]*8+[('large',0,'Applauded penguins.')]*4
        rows += [('small',1,'Foxes slept.')]*2+[('small',0,'Slept foxes.')]*2
        arm='lexical-bigram'
        vocab=m.b.fit(rows,arm)
        weights,receipts=m.fit_balanced(rows,arm,vocab)
        self.assertEqual((weights,receipts),m.fit_balanced(rows,arm,vocab))
        self.assertEqual(set(weights),set(vocab))
        self.assertTrue(all(math.isfinite(v) for v in weights.values()))
        for receipt in receipts:
            self.assertEqual(receipt['activeSources'],['large','small'])
            self.assertAlmostEqual(receipt['targetSourceMass']*2,receipt['retainedFeatureMass'])
            self.assertNotEqual(receipt['originalSourceMass']['large'],receipt['originalSourceMass']['small'])

    def test_equal_original_source_mass_matches_baseline(self):
        rows=[('a',1,'Penguins applauded.'),('a',0,'Applauded penguins.'),
              ('b',1,'Penguins applauded.'),('b',0,'Applauded penguins.')]
        for arm in m.FEATURE_ARMS:
            vocab=m.b.fit(rows,arm)
            weights,_=m.fit_balanced(rows,arm,vocab)
            for k in vocab:
                self.assertAlmostEqual(weights[k],vocab[k],places=12)

    def test_holdout_and_duplicate_exclusion(self):
        rows=[('a',1,'Penguins applauded.'),('a',0,'Applauded penguins.'),
              ('b',1,'Penguins applauded!'),('b',0,'Foxes counted.'),('b',1,'Foxes slept.'),
              ('c',1,'Ravens flew.'),('d',0,'Flew ravens.')]
        report=m.evaluate(rows)
        self.assertFalse(report['developmentRead'])
        self.assertIsNone(report['selectedModel'])
        self.assertEqual(sum(f['heldRows'] for f in report['folds']),len(rows))
        self.assertEqual(report['folds'][0]['excludedNormalizedOverlap'],1)
        self.assertEqual(report['folds'][1]['excludedNormalizedOverlap'],1)
        for f in report['folds']:
            self.assertNotIn(f['source'],f['trainingSources'])
            for receipts in f['classMass'].values():
                for r in receipts:
                    self.assertNotIn(f['source'],r['activeSources'])
        self.assertEqual(report['summary']['constant']['macroAuc'],.5)
        self.assertEqual(report['summary']['constant']['comparableWithinSourcePairs'],3)


if __name__=='__main__':
    unittest.main()
