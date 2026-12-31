import copy
import importlib.util
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[1]/'experiments/mnemonic/verify-syntaxfable-source-balanced.py'
spec = importlib.util.spec_from_file_location('verify', path)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class ParityTests(unittest.TestCase):
    def reports(self):
        fold = dict(source='a', trainingRows=2, trainingSources=['b'],
                    excludedNormalizedOverlap=0, heldRows=2,
                    vocabularySizes={'combined': 1}, classMass={},
                    byArm={'constant': dict(n=2, positive=1, negative=1,
                                            concordant=0, discordant=0, tied=1, auc=.5),
                           'count:combined': dict(n=2, positive=1, negative=1,
                                                  concordant=1, discordant=0, tied=0, auc=1)})
        native = dict(schema='BFL-syntaxfable-source-balanced/1',
                      modelFamily='SyntaxFable', corpusCommit='fixture', trainingBlob='fixture',
                      trainingRows=2, sources=1, folds=[fold], summary={}, paired={},
                      tieTolerance=1e-12, developmentRead=False, selectedModel=None,
                      humanMemorabilityMeasured=False)
        independent = copy.deepcopy(native)
        independent['schema'] = 'BFL-syntaxfable-source-balanced-independent-summary/1'
        fold['rows'] = [dict(index=i, group='a', label=i, textSha256='a'*64,
                             scores={'constant': 0.0, 'count:combined': float(i)})
                        for i in range(2)]
        return native, independent

    def test_parity(self):
        a, e = self.reports()
        self.assertEqual(m.verify(a, e)['foldArmChecks'], 2)
        m.compare(2.0, 2, 'fold.targetSourceMass')
        with self.assertRaises(ValueError):
            m.compare(2.0, 2, 'fold.trainingRows')

    def test_detect_changed_count(self):
        a, e = self.reports()
        a['folds'][0]['byArm']['constant']['tied'] = 0
        with self.assertRaises(ValueError):
            m.verify(a, e)

    def test_detect_score_corruption_even_with_matching_summary(self):
        a, e = self.reports()
        a['folds'][0]['rows'][1]['scores']['count:combined'] = -1.0
        with self.assertRaises(ValueError):
            m.verify(a, e)

    def test_detect_scope_change_and_nonfinite(self):
        a, e = self.reports()
        a['developmentRead'] = True
        with self.assertRaises(ValueError):
            m.verify(a, e)
        a, e = self.reports()
        a['folds'][0]['rows'][0]['scores']['count:combined'] = float('nan')
        with self.assertRaises(ValueError):
            m.verify(a, e)


if __name__ == '__main__':
    unittest.main()
