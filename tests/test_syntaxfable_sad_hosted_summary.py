import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/verify-syntaxfable-sad-hosted-summary.py'
spec=importlib.util.spec_from_file_location('replay',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class SADReplayTests(unittest.TestCase):
    def test_shared_nonconstant_ranks(self):
        a={'a':1.,'b':2.,'c':3.,'constant':0.,'missing':4.}
        b={'a':3.,'b':2.,'c':1.,'constant':None}
        self.assertEqual(m.rank_association(a,b),{'arms':3,'rho':-1.})
        self.assertEqual(m.rank_association(a,a)['rho'],1.)
        with self.assertRaisesRegex(ValueError,'rank tie'):
            m.rank_association(a,{'a':1.,'b':1.})

    def test_metric_comparison(self):
        m.same({'auc':.5,'n':3,'rho':None},{'auc':.5+1e-14,'n':3,'rho':None})
        with self.assertRaises(ValueError):
            m.same({'n':3.},{'n':3})
        with self.assertRaises(ValueError):
            m.same({'rho':0.},{'rho':None})

    def test_integer_projection_sensitive(self):
        row={k:None for k in m.ROW_KEYS}
        row['id']=1
        counts={k:dict(concordant=1,discordant=0,tied=0,pairs=1,positive=1,negative=1,auc=1.) for k in m.AUC_KEYS}
        report={'rows':[row],'summary':{'subset':{'arm':dict(rows=1,distinctScores=1,**counts)}}}
        h=m.digest(report)
        row['id']=2
        self.assertNotEqual(m.digest(report),h)
        row['id']=1
        counts['grammaticalityAuc']['auc']=0.
        self.assertEqual(m.digest(report),h)
        counts['grammaticalityAuc']['concordant']=0
        self.assertNotEqual(m.digest(report),h)

if __name__=='__main__':
    unittest.main()
