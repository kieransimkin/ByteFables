import importlib.util
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-soft-interpolation.py'
spec = importlib.util.spec_from_file_location('soft', path)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class InterpolationTests(unittest.TestCase):
    def test_weight_rules_and_alignment(self):
        t = 'fox sleeps'
        l = [f for f in m.b.features(t, 'lexical-bigram') if f.startswith('b:')]
        c = m.b.features(t, 'class-bigram')
        for arm, alpha in [('soft-equal', .5), ('soft-occurrence', .8), ('soft-source', .75)]:
            score, tiers, weight = m.interpolate(t, {l[0]: 6.}, {c[0]: 2., c[1]: 3.},
                                               {l[0]: {'a','b','c'}}, {l[0]: 8}, arm)
            self.assertAlmostEqual(score, (alpha*6+(1-alpha)*2+3)/3)
            self.assertAlmostEqual(weight, alpha)
            self.assertEqual(tiers, dict(both=1, lexicalOnly=0, classOnly=1, missing=1))

    def test_lexical_only_and_no_evidence(self):
        for arm in m.SOFT:
            score, tiers, weight = m.interpolate('', {'b:^ $': 4.}, {}, {}, {}, arm)
            self.assertEqual((score, weight), (4., 1.))
            self.assertEqual(tiers['lexicalOnly'], 1)
            score, tiers, weight = m.interpolate('', {}, {}, {}, {}, arm)
            self.assertEqual((score, weight, tiers['missing']), (0., 0., 1))

    def test_matched_fold_controls(self):
        rows = [('a',1,'Foxes sleep.'), ('a',0,'Sleep foxes.'),
                ('b',1,'Foxes sleep!'), ('b',0,'Hares hop.'),
                ('c',1,'Ravens fly.'), ('c',0,'Fly ravens.')]
        prior = m.hard.evaluate(rows)
        prior['schema'] = 'BFL-syntaxfable-backoff-independent-summary/1'
        prior['matchedControls'] = True
        for f in prior['folds']:
            del f['rows']
        r = m.evaluate(rows, prior)
        self.assertFalse(r['developmentRead'])
        for f, p in zip(r['folds'], prior['folds']):
            for a in m.hard.ARMS:
                self.assertEqual(f['byArm'][a], p['byArm'][a])
            for a in m.SOFT:
                self.assertEqual(sum(f['softTiers'][a]['slots'].values()),
                                 sum(f['tiers']['backoff-known'].values()))
        for a in m.ARMS:
            self.assertEqual(r['summary'][a]['comparableWithinSourcePairs'], 3)


if __name__ == '__main__':
    unittest.main()
