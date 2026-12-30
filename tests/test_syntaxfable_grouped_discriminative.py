import importlib.util
import math
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-grouped-discriminative.py'
spec=importlib.util.spec_from_file_location('experiment',path)
d=importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)


class DiscriminativeTests(unittest.TestCase):
    def test_fit_is_deterministic_and_order_sensitive(self):
        forward='Penguins applauded carefully.'
        reverse='Carefully applauded penguins.'
        rows=[('a',1,forward)]*4+[('a',0,reverse)]*4
        for arm in d.FEATURE_ARMS:
            vocab=d.b.fit(rows,arm)
            model=d.fit_logistic(rows,arm,vocab)
            self.assertEqual(model,d.fit_logistic(rows,arm,vocab))
            self.assertGreater(d.predict(model,forward,arm),d.predict(model,reverse,arm))
            self.assertEqual(len(model['trainingObjective']),41)
            self.assertLess(model['trainingObjective'][-1],model['trainingObjective'][0])
            self.assertEqual(set(model['keys']),set(vocab))
            x=d.vector(forward,arm,model['keys'])
            self.assertAlmostEqual(sum(v*v for _,v in x),1)
            self.assertTrue(math.isfinite(d.predict(model,'Zyzzyva','lexical-bigram')))

    def test_matched_folds_and_duplicate_exclusion(self):
        rows=[('a',1,'Penguins applauded.'),('a',0,'Applauded penguins.'),
              ('b',1,'Penguins applauded!'),('b',0,'Foxes counted.'),('b',1,'Foxes slept.'),
              ('c',1,'Ravens flew.'),('d',0,'Flew ravens.')]
        report=d.evaluate(rows)
        self.assertFalse(report['developmentRead'])
        self.assertIsNone(report['selectedModel'])
        self.assertEqual(sum(f['heldRows'] for f in report['folds']),len(rows))
        self.assertEqual(report['folds'][0]['excludedNormalizedOverlap'],1)
        self.assertEqual(report['folds'][1]['excludedNormalizedOverlap'],1)
        for fold in report['folds']:
            self.assertNotIn(fold['source'],fold['trainingSources'])
        self.assertEqual(report['summary']['constant']['macroAuc'],.5)
        self.assertEqual(report['summary']['constant']['comparableWithinSourcePairs'],3)
        self.assertEqual(report['summary']['constant']['definedSources'],2)
        for p in report['paired'].values():
            self.assertEqual(p['improved']+p['worsened']+p['tied'],2)


if __name__=='__main__':
    unittest.main()
