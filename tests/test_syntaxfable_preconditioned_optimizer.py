import importlib.util
import math
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-preconditioned-optimizer.py'
spec=importlib.util.spec_from_file_location('optimizer',path)
o=importlib.util.module_from_spec(spec)
spec.loader.exec_module(o)


class PreconditionedTests(unittest.TestCase):
    def rows(self):
        return [('a',1,'Penguins applauded carefully.')]*4+[('b',0,'Carefully applauded penguins.')]*4

    def test_gradient_matches_finite_differences(self):
        rows=self.rows()
        arm='lexical-bigram'
        keys,data,diag=o.prepare(rows,arm,o.d.b.fit(rows,arm))
        theta=[.1]*len(diag)
        loss,grad=o.evaluate(data,theta)
        self.assertTrue(math.isfinite(loss))
        for i in range(len(theta)):
            plus=theta.copy()
            minus=theta.copy()
            plus[i]+=1e-5
            minus[i]-=1e-5
            numerical=(o.evaluate(data,plus,False)[0]-o.evaluate(data,minus,False)[0])/2e-5
            self.assertAlmostEqual(grad[i],numerical,places=7)
        self.assertEqual(diag[-1],.25)

    def test_descent_determinism_and_accounting(self):
        for arm in o.d.FEATURE_ARMS:
            a=o.fit(self.rows(),arm,40)
            self.assertEqual(a,o.fit(self.rows(),arm,40))
            trace=a['trace']
            self.assertLess(trace[-1]['objective'],trace[0]['objective'])
            self.assertLess(trace[-1]['gradientNorm'],trace[0]['gradientNorm'])
            for before,after in zip(trace,trace[1:]):
                self.assertLessEqual(after['objective'],before['objective']+1e-12)
                self.assertEqual(after['gradientCalls'],before['gradientCalls']+1)
                self.assertEqual(after['objectiveCalls'],before['objectiveCalls']+after['backtracks']+2)
            self.assertIn(a['status'],('budget-exhausted','gradient-tolerance'))
        with self.assertRaises(ValueError):
            o.fit(self.rows(),'combined',201)

    def test_initial_stationarity(self):
        rows=[('a',1,'Same words.')]*4+[('b',0,'Same words.')]*4
        result=o.fit(rows,'combined')
        self.assertEqual(result['status'],'gradient-tolerance')
        self.assertEqual(len(result['trace']),1)


if __name__=='__main__':
    unittest.main()
