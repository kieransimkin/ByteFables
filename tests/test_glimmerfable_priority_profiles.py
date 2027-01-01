import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]/'experiments/mnemonic'
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/(name+'.py'))
    m=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m

m=load('glimmerfable-priority-profiles')
a=load('verify-glimmerfable-priority-profiles')


class PriorityTests(unittest.TestCase):
    def test_all_orders_and_exact_ties(self):
        self.assertEqual(len(m.ORDERS),24)
        v=[(.8,.5,.5,-24),(.7,.9,.5,-23),(.7,.9,.5,-23)]
        self.assertEqual(m.preference(v,(0,1,2,3)),[0])
        self.assertEqual(m.preference(v,(3,0,1,2)),[1,2])
        self.assertEqual(m.front(v),[0,1,2])

    def test_word_objective_changes_front(self):
        v=[(.8,.8,.8,-24),(.7,.7,.7,-23)]
        self.assertEqual(m.front([x[:3] for x in v]),[0])
        self.assertEqual(m.front(v),[0,1])

    def test_fixture_and_auditor(self):
        ids=['a','b','c']
        rows=[dict(index=0,historicalProxies=dict(zip(m.PROXIES,v)),words=w)
              for v,w in [((.8,.5,.6),24),((.7,.9,.7),23),((.7,.9,.7),23)]]
        f=m.fixture(rows,ids)
        self.assertEqual(f['distinctWinnerIds'],ids)
        a.audit_fixture(f,dict(zip(ids,rows)),ids)
        s=m.aggregate([f],ids)
        self.assertEqual(s['maxDistinctWinners'],3)
        self.assertEqual(s['firstObjective']['compactness']['meanWords'],23)
        f['profiles'][next(iter(f['profiles']))]['ids']=['b']
        with self.assertRaises(ValueError):
            a.audit_fixture(f,dict(zip(ids,rows)),ids)

    def test_all_equal(self):
        v=[(.5,.5,.5,-23)]*3
        self.assertTrue(all(m.preference(v,o)==[0,1,2] for o in m.ORDERS))


if __name__=='__main__':
    unittest.main()
