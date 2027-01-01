import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]/'experiments/mnemonic'
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/(name+'.py'))
    m=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m

m=load('syntaxfable-proxy-pareto-fronts')
a=load('verify-syntaxfable-proxy-pareto-fronts')


class ParetoTests(unittest.TestCase):
    def test_layers_ties_and_tradeoffs(self):
        v=[(1,1,0),(1,0,1),(1,1,0),(.5,.5,0),(0,0,0)]
        self.assertEqual(m.layers(v),[[0,1,2],[3],[4]])
        self.assertFalse(m.dominates(v[0],v[2]))
        self.assertFalse(m.dominates(v[0],v[1]))

    def test_exact_dominance_not_tolerance(self):
        self.assertTrue(m.dominates((.5+1e-13,.5,.5),(.5,.5,.5)))
        self.assertFalse(m.dominates((.5+1e-13,.5-1e-13,.5),(.5,.5,.5)))

    def test_fixture_and_independent_audit(self):
        ids=[f'g{i}' for i in range(10)]
        arms=['constant','strict','near']
        rows=[dict(index=0,historicalProxies=dict.fromkeys(m.PROXIES,i/9),
                   scores=dict(constant=0,strict=-i,near=1 if i==9 else 1-1e-13 if i==8 else 0))
              for i in range(10)]
        r=m.fixture(rows,ids,arms)
        self.assertEqual(r['layers'],[[g] for g in reversed(ids)])
        self.assertEqual(r['exactDominancePairs'],45)
        self.assertEqual(r['tops']['constant']['frontFraction'],.1)
        self.assertEqual(r['tops']['strict']['dominatedTopCount'],1)
        self.assertEqual(r['tops']['near']['topIds'],['g8','g9'])
        self.assertEqual(r['tops']['near']['frontFraction'],.5)
        self.assertEqual(a.audit_fixture(r,dict(zip(ids,rows)),ids,arms),r)
        summary=m.aggregate([r],ids,arms)
        self.assertAlmostEqual(summary['byArm']['near']['meanUniformDifference'],.4)
        r['tops']['near']['frontTopCount']=0
        with self.assertRaises(ValueError):
            a.audit_fixture(r,dict(zip(ids,rows)),ids,arms)

    def test_all_tied(self):
        ids=[f'g{i}' for i in range(10)]
        rows=[dict(index=0,historicalProxies=dict.fromkeys(m.PROXIES,.5),
                   scores={'constant':0}) for _ in ids]
        r=m.fixture(rows,ids,['constant'])
        self.assertEqual(r['layers'],[ids])
        self.assertEqual(r['exactDominancePairs'],0)
        self.assertEqual(r['tops']['constant']['frontFraction'],1)
        self.assertEqual(a.audit_fixture(r,dict(zip(ids,rows)),ids,['constant']),r)


if __name__=='__main__':
    unittest.main()
