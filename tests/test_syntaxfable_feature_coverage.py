import importlib.util
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-feature-coverage.py'
spec = importlib.util.spec_from_file_location('coverage', path)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class CoverageTests(unittest.TestCase):
    def test_support_occurrences_and_distinct_sources(self):
        train = [('a', 1, 'fox fox hare'), ('b', 0, 'hare sleeps')]
        counts, sources = m.training_support(train, 'lexical-bigram')
        v = m.coverage('fox hare sleeps raven', 'lexical-bigram', counts, sources)['w']
        self.assertEqual(v, dict(unseen=1, seenOnce=1, knownOneSource=1, knownMultipleSources=1))

    def test_fixed_band_boundaries(self):
        def c(n, shared):
            return {'w': dict(unseen=n-shared, knownMultipleSources=shared)}
        self.assertEqual(m.band(c(0, 0)), 'noFeatures')
        self.assertEqual(m.band(c(3, 1)), 'belowHalf')
        self.assertEqual(m.band(c(4, 2)), 'halfToBelowAll')
        self.assertEqual(m.band(c(3, 3)), 'all')

    def test_fold_exclusion_and_mass_accounting(self):
        rows = [('a', 1, 'Foxes sleep.'), ('a', 0, 'Sleep foxes.'),
                ('b', 1, 'Foxes sleep!'), ('b', 0, 'Hares hop.'),
                ('c', 1, 'Ravens fly.'), ('c', 0, 'Fly ravens.')]
        report = m.evaluate(rows)
        self.assertFalse(report['developmentRead'])
        self.assertEqual(report['folds'][0]['excludedNormalizedOverlap'], 1)
        for f in report['folds']:
            self.assertNotIn(f['source'], f['trainingSources'])
            for a in m.ARMS:
                r = f['byArm'][a]
                self.assertEqual(sum(v['n'] for v in r['byBand'].values()), f['heldRows'])
                for kind in m.KINDS:
                    for s in m.SUPPORT:
                        self.assertEqual(r['mass'][kind][s], sum(
                            v[kind][s] for v in r['massByLabel'].values()))
        for a in m.ARMS:
            r = report['summary'][a]
            self.assertEqual(sum(v['pairs'] for v in r['bands'].values()) +
                             r['excludedCrossBandPairs'], r['totalWithinSourcePairs'])


if __name__ == '__main__':
    unittest.main()
