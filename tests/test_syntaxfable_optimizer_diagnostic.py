import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-optimizer-diagnostic.py'
spec=importlib.util.spec_from_file_location('diagnostic',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class OptimizerDiagnosticTests(unittest.TestCase):
    def test_training_only_trace_and_gradient(self):
        rows=[('a',1,'Penguins applauded carefully.')]*4+[('b',0,'Carefully applauded penguins.')]*4
        report=m.inspect(rows)
        self.assertEqual(report['budgets'],[40,200])
        self.assertFalse(report['heldoutScored'])
        self.assertFalse(report['developmentRead'])
        self.assertIsNone(report['selectedModel'])
        for arm in report['arms'].values():
            self.assertTrue(arm['prefixIdentical'])
            self.assertEqual(len(arm['objectiveTrace']),201)
            self.assertGreater(arm['initialGradient']['l2Norm'],0)
            self.assertLess(arm['checkpoints']['200']['objective'],arm['checkpoints']['40']['objective'])
            self.assertLess(arm['checkpoints']['200']['gradient']['l2Norm'],arm['initialGradient']['l2Norm'])
            self.assertGreater(arm['parameterDisplacement'],0)
        with self.assertRaisesRegex(ValueError,'Fixed optimizer budgets'):
            m.inspect(rows,(1,2))


if __name__=='__main__':
    unittest.main()
