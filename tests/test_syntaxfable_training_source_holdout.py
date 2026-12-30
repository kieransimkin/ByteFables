import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-training-source-holdout.py'
spec=importlib.util.spec_from_file_location('grouped',path)
g=importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)


class SourceHoldoutTests(unittest.TestCase):
    def test_overlap_removed_and_single_label_retained(self):
        rows=[('a',1,'Penguins applauded.'),('a',0,'Applauded penguins.'),
              ('b',1,'Penguins applauded!'),('b',0,'Foxes counted.'),('b',1,'Foxes slept.'),
              ('c',1,'Ravens flew.'),('d',0,'Flew ravens.')]
        report=g.evaluate(rows)
        self.assertEqual(report['sources'],4)
        self.assertEqual(sum(f['heldRows'] for f in report['folds']),len(rows))
        self.assertFalse(report['developmentRead'])
        for f in report['folds']:
            self.assertNotIn(f['source'],f['trainingSources'])
        self.assertEqual(report['folds'][0]['excludedNormalizedOverlap'],1)
        self.assertEqual(report['folds'][1]['excludedNormalizedOverlap'],1)
        self.assertIsNone(report['folds'][2]['byArm']['constant']['auc'])
        self.assertEqual(report['summary']['constant']['definedSources'],2)
        self.assertEqual(report['summary']['constant']['macroAuc'],.5)
        self.assertEqual(report['summary']['constant']['withinSourcePairWeightedAuc'],.5)
        self.assertEqual(report['summary']['constant']['comparableWithinSourcePairs'],3)

if __name__=='__main__':
    unittest.main()
