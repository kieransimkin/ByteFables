import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]/'experiments/mnemonic'
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/(name+'.py'))
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

m=load('syntaxfable-matched-signal-agreement')
a=load('verify-syntaxfable-matched-signal-agreement')
IDS=[str(i) for i in range(10)]


class MatchedAgreementTests(unittest.TestCase):
    def test_same_and_reversed_order(self):
        x=list(range(10))*32
        same=m.compare(x,x,IDS)
        self.assertEqual(same['allMatchedPairs']['strictAgree'],1440)
        self.assertEqual(same['baselineFinalistPairs']['strictAgree'],512)
        self.assertEqual(same['meanWithinFixtureSpearman'],1.)
        opposite=m.compare(x,[-v for v in x],IDS)
        self.assertEqual(opposite['allMatchedPairs']['strictDisagree'],1440)
        self.assertEqual(opposite['meanWithinFixtureSpearman'],-1.)

    def test_constant_and_ties(self):
        x=list(range(10))*32
        r=m.compare(x,[0]*320,IDS)
        self.assertIsNone(r['pooledSpearman'])
        self.assertEqual(r['definedFixtures'],0)
        self.assertIsNone(r['allMatchedPairs']['strictAgreement'])
        self.assertEqual(r['allMatchedPairs']['rightTiedOnly'],1440)
        self.assertEqual(m.compare([0]*320,[0]*320,IDS)['allMatchedPairs']['bothTied'],1440)

    def test_pooled_can_disagree_with_within_payload(self):
        x=[100*i+j for i in range(32) for j in range(10)]
        y=[100*i-j for i in range(32) for j in range(10)]
        r=m.compare(x,y,IDS)
        self.assertGreater(r['pooledSpearman'],.99)
        self.assertEqual(r['meanWithinFixtureSpearman'],-1.)
        self.assertEqual(r['allMatchedPairs']['strictAgreement'],0.)
        self.assertEqual(r['definedFixtures'],32)

    def test_midranks_and_matrix_auditor(self):
        self.assertAlmostEqual(a.rho([1,2,2,3],[4,1,1,0]),-1.)
        self.assertIsNone(a.rho([1,1],[1,2]))
        obs=[(0,0),(2,0),(1,1),(0,1),(1,2)]
        record=m.pair_summary([[1,1,0],[0,1,1],[1,0,0]])
        self.assertEqual(a.check_matrix(record,obs),5)
        record['strictAgree']=3
        with self.assertRaises(ValueError):
            a.check_matrix(record,obs)


if __name__=='__main__':
    unittest.main()
