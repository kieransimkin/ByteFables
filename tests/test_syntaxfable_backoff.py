import importlib.util
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-backoff.py'
spec = importlib.util.spec_from_file_location('backoff', path)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class BackoffTests(unittest.TestCase):
    def test_aligned_fallback_and_zero_slots(self):
        text = 'fox sleeps'
        lex = [f for f in m.b.features(text, 'lexical-bigram') if f.startswith('b:')]
        shape = m.b.features(text, 'class-bigram')
        self.assertEqual(len(lex), 3)
        score, tiers = m.backoff(text, {lex[0]: 3.0}, {shape[1]: 6.0},
                                 {lex[0]: {'a'}}, 1)
        self.assertEqual(score, 3.0)
        self.assertEqual(tiers, dict(lexical=1, **{'class': 1}, missing=1))

    def test_shared_support_gate(self):
        text = 'fox sleeps'
        lex = [f for f in m.b.features(text, 'lexical-bigram') if f.startswith('b:')]
        shape = m.b.features(text, 'class-bigram')
        known, _ = m.backoff(text, {lex[0]: 6.0}, {shape[0]: 3.0}, {lex[0]: {'a'}}, 1)
        shared, tiers = m.backoff(text, {lex[0]: 6.0}, {shape[0]: 3.0}, {lex[0]: {'a'}}, 2)
        self.assertEqual((known, shared), (2.0, 1.0))
        self.assertEqual(tiers['lexical'], 0)

    def test_fold_accounting(self):
        rows = [('a', 1, 'Foxes sleep.'), ('a', 0, 'Sleep foxes.'),
                ('b', 1, 'Foxes sleep!'), ('b', 0, 'Hares hop.'),
                ('c', 1, 'Ravens fly.'), ('c', 0, 'Fly ravens.')]
        r = m.evaluate(rows)
        self.assertFalse(r['developmentRead'])
        self.assertEqual(r['folds'][0]['excludedNormalizedOverlap'], 1)
        for f in r['folds']:
            self.assertNotIn(f['source'], f['trainingSources'])
            for arm in m.BACKOFF:
                self.assertEqual(sum(f['tiers'][arm].values()),
                                 sum(sum(v['tiers'][arm].values()) for v in f['rows']))
            self.assertLessEqual(f['tiers']['backoff-shared']['lexical'],
                                 f['tiers']['backoff-known']['lexical'])
        for a in m.ARMS:
            self.assertEqual(r['summary'][a]['comparableWithinSourcePairs'], 3)


if __name__ == '__main__':
    unittest.main()
