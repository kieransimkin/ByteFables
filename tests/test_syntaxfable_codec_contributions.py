import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-codec-contributions.py'
spec=importlib.util.spec_from_file_location('contributions',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class ContributionTests(unittest.TestCase):
    def test_signed_contributions_and_omission(self):
        s,p=m.breakdown(['w:a','w:a','b:b','b:unknown'],{'w:a':2.,'b:b':-1.})
        self.assertEqual(s['replayScore'],1.)
        self.assertAlmostEqual(p['w']['knownShare'],2/3)
        self.assertAlmostEqual(p['w']['contribution'],4/3)
        self.assertAlmostEqual(p['b']['contribution'],-1/3)
        self.assertEqual(p['w']['withoutKindScore'],-1.)
        self.assertEqual(p['w']['omissionDelta'],-2.)
        self.assertEqual(p['b']['withoutKindScore'],2.)

    def test_zero_weight_unknown_and_fallback(self):
        s,p=m.breakdown(['w:a','b:unknown'],{'w:a':0.})
        self.assertEqual(s['known'],1)
        self.assertEqual(p['w']['meanKnownWeight'],0.)
        self.assertIsNone(p['b']['meanKnownWeight'])
        self.assertTrue(p['w']['omissionFallback'])
        self.assertFalse(p['b']['omissionFallback'])
        self.assertEqual(p['b']['contribution'],0.)
        s,p=m.breakdown(['w:x'],{})
        self.assertIsNone(p['w']['knownShare'])
        self.assertTrue(p['w']['omissionFallback'])
        self.assertEqual(m.breakdown([],{}),(m.c.feature_support([],{}),{}))

    def test_absent_namespace_counts_as_zero_in_cohort(self):
        rows=[]
        for f,model in [(['w:a','b:b'],{'w:a':2.,'b:b':-2.}),(['w:a'],{'w:a':2.})]:
            s,p=m.breakdown(f,model)
            rows.append(dict(support={'a':s},contributions={'a':p}))
        r=m.summarize_group(rows,'a')
        self.assertEqual(r['meanScore'],1.)
        self.assertEqual(r['byKind']['b']['storiesGenerated'],1)
        self.assertEqual(r['byKind']['b']['meanContribution'],-.5)
        self.assertEqual(r['byKind']['b']['meanAbsoluteContribution'],.5)
        self.assertEqual(r['byKind']['b']['meanOmissionDelta'],1.)
        self.assertEqual(r['byKind']['w']['omissionCreatesFallback'],1)
        self.assertEqual(r['byKind']['w']['pooledKnownShare'],2/3)
        self.assertEqual(sum(x['meanContribution'] for x in r['byKind'].values()),r['meanScore'])

    def test_projection_ignores_new_values_and_replay_score(self):
        s,p=m.breakdown(['w:a'],{'w:a':2.})
        row=dict(genomeId='g',bytes=32,index=0,textSha256='x',support={'a':s},contributions={'a':p})
        original=m.canonical_sha(m.projection([row]))
        p['w']['contribution']=3.
        s['replayScore']=3.
        self.assertEqual(m.canonical_sha(m.projection([row])),original)
        s['known']=0
        self.assertNotEqual(m.canonical_sha(m.projection([row])),original)


if __name__=='__main__':
    unittest.main()
