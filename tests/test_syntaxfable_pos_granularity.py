import importlib.util
from pathlib import Path
from types import SimpleNamespace
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-pos-granularity.py'
spec=importlib.util.spec_from_file_location('granularity',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class GranularityTests(unittest.TestCase):
    def test_boundaries_and_empty(self):
        self.assertEqual(m.sequence([],('u','v')),['u:^ $'])
        self.assertEqual(m.sequence(['NOUN'],('u','v')),
                         ['u:^ NOUN','u:NOUN $','v:^ NOUN $'])

    def test_coarse_morph_and_filter(self):
        doc=[SimpleNamespace(pos_='NOUN',morph='Number=Plur|Case=Nom',is_space=False,is_punct=False),
             SimpleNamespace(pos_='VERB',morph='',is_space=False,is_punct=False),
             SimpleNamespace(pos_='PUNCT',morph='',is_space=False,is_punct=True)]
        coarse,morph=m.coarse_features(doc)
        self.assertIn('u:NOUN VERB',coarse)
        self.assertIn('m:NOUN|Case=Nom|Number=Plur VERB|_',morph)
        self.assertEqual(len(coarse),len(morph))
        self.assertFalse(any('PUNCT' in f for f in coarse+morph))

    def test_missing_pos_fails(self):
        doc=[SimpleNamespace(pos_='',morph='',is_space=False,is_punct=False)]
        with self.assertRaises(ValueError):
            m.coarse_features(doc)

    def test_prior_digest_ignores_new_arm_and_detects_count_changes(self):
        arm=m.PREVIOUS[0]
        counts=dict(n=2,positive=1,negative=1,concordant=1,discordant=0,tied=0)
        report={'folds':[{'source':'a','byArm':{arm:counts}}]}
        digest=m.prior_digest(report)
        report['folds'][0]['byArm'][m.NEW[0]]=dict(counts)
        self.assertEqual(m.prior_digest(report),digest)
        counts['concordant']=0
        counts['discordant']=1
        self.assertNotEqual(m.prior_digest(report),digest)


if __name__=='__main__':
    unittest.main()
