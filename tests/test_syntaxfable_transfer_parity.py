import copy
import importlib.util
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[1]/'experiments/mnemonic/verify-syntaxfable-preconditioned-transfer.py'
spec = importlib.util.spec_from_file_location('transfer_parity', path)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class TransferParityTests(unittest.TestCase):
    def fixture(self):
        options = {'fixed': {'epochs': 1, 'learningRate': 2},
                   'preconditioned': {'budget': 2, 'gradientTolerance': 1e-5,
                                      'maxBacktracks': 30}}
        trace = [{'step': 0, 'objective': .69, 'gradientNorm': .1,
                  'stepScale': None, 'backtracks': 0, 'gradientCalls': 1,
                  'objectiveCalls': 1},
                 {'step': 1, 'objective': .60, 'gradientNorm': 1e-6,
                  'stepScale': 1, 'backtracks': 0, 'gradientCalls': 2,
                  'objectiveCalls': 3}]
        fold = dict(source='a', trainingRows=2, trainingSources=['b'],
                    excludedNormalizedOverlap=0, heldRows=2,
                    vocabularySizes={a: 1 for a in m.FEATURES},
                    fixedObjectives={a: [.69, .68] for a in m.FEATURES},
                    preconditioned={a: {'status': 'gradient-tolerance', 'trace': copy.deepcopy(trace)}
                                    for a in m.FEATURES},
                    byArm={a: dict(n=2, positive=1, negative=1,
                                   concordant=int(a!='constant'), discordant=0,
                                   tied=int(a=='constant'), auc=.5 if a=='constant' else 1)
                           for a in m.ARMS})
        native = dict(schema='BFL-syntaxfable-preconditioned-transfer/1',
                      modelFamily='SyntaxFable', corpusCommit='fixture', trainingBlob='fixture',
                      trainingRows=2, sources=1, options=options, folds=[fold],
                      summary={}, paired={}, tieTolerance=1e-12,
                      developmentRead=False, selectedModel=None, humanMemorabilityMeasured=False)
        independent = copy.deepcopy(native)
        independent['schema'] = 'BFL-syntaxfable-preconditioned-transfer-independent-summary/1'
        fold['rows'] = [dict(index=i, group='a', label=i, textSha256='a'*64,
                             scores={a: 0 if a=='constant' else i for a in m.ARMS})
                        for i in range(2)]
        native['options']['fixed']['learningRate'] = 2.0
        fold['preconditioned']['combined']['trace'][1]['stepScale'] = 1.0
        return native, independent

    def test_valid_receipt(self):
        a, e = self.fixture()
        self.assertEqual(m.verify(a, e)['foldArmChecks'], 7)
        self.assertEqual(m.verify(a, e)['optimizationChecks'], 2)

    def test_unmatched_trace(self):
        a, e = self.fixture()
        a['folds'][0]['preconditioned']['combined']['trace'][1]['objective'] = .61
        with self.assertRaises(ValueError):
            m.verify(a, e)

    def test_matching_but_invalid_work_counter(self):
        a, e = self.fixture()
        for report in (a, e):
            report['folds'][0]['preconditioned']['combined']['trace'][1]['objectiveCalls'] = 4
        with self.assertRaises(ValueError):
            m.verify(a, e)

    def test_changed_native_score(self):
        a, e = self.fixture()
        a['folds'][0]['rows'][1]['scores']['preconditioned:combined'] = -1
        with self.assertRaises(ValueError):
            m.verify(a, e)


if __name__ == '__main__':
    unittest.main()
