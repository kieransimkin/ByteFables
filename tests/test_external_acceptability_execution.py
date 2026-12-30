import importlib.util
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[1]/'experiments/mnemonic/verify-external-acceptability-execution.py'
spec=importlib.util.spec_from_file_location('verify',path)
v=importlib.util.module_from_spec(spec)
spec.loader.exec_module(v)


class HostedOrderingTests(unittest.TestCase):
    def ledger(self):
        def row(n,c,d,t):
            return {'comparablePairs':n,'concordant':c,'discordant':d,'tied':t,'auc':(c+.5*t)/n}
        def summary():
            pooled={**row(57348,28034,29176,138),'definedSources':6,'macroWithinSourceAuc':.5}
            groups={'swb04':{'class-direction':row(10205,4935,5210,60)}}
            groups.update({str(i):{'class-direction':{'auc':.5}} for i in range(5)})
            return {'byArm':{'class-direction':pooled,'frozen':{'auc':.5}},'byGroup':groups}
        return {'splits':{'out_of_domain_dev':{'overlaps':0,'all':summary(),
                                                'withoutKnownIllustrativeOverlap':summary()}}}

    def test_pinned_delta_is_narrow_and_nonmutating(self):
        ledger=self.ledger()
        actual=v.hosted_expectation(ledger)
        for key in ('all','withoutKnownIllustrativeOverlap'):
            before=ledger['splits']['out_of_domain_dev'][key]
            after=actual['splits']['out_of_domain_dev'][key]
            self.assertEqual(before['byArm']['class-direction']['concordant'],28034)
            self.assertEqual(after['byArm']['class-direction']['concordant'],28033)
            self.assertEqual(after['byArm']['class-direction']['tied'],139)
            self.assertEqual(after['byArm']['class-direction']['auc'],(28033+.5*139)/57348)
            self.assertEqual(after['byGroup']['swb04']['class-direction']['concordant'],4934)
            self.assertEqual(after['byArm']['frozen'],before['byArm']['frozen'])
        ledger['splits']['out_of_domain_dev']['all']['byArm']['class-direction']['concordant']-=2
        with self.assertRaisesRegex(ValueError,'Historical V8 count mismatch'):
            v.hosted_expectation(ledger)

    def test_exact_and_near_tie_counts(self):
        rows=[{'label':1,'scores':{'a':1+2e-16}},
              {'label':0,'scores':{'a':1.0}},
              {'label':0,'scores':{'a':2.0}}]
        self.assertEqual(v.row_order(rows,'a'),{'comparablePairs':2,'concordant':1,'discordant':1,'tied':0,'auc':.5})
        self.assertEqual(v.row_order(rows,'a',1e-12),{'comparablePairs':2,'concordant':0,'discordant':1,'tied':1,'auc':.25})
        self.assertIsNone(v.row_order(rows[:1],'a')['auc'])

    def test_other_count_changes_still_fail(self):
        with self.assertRaises(ValueError):
            v.compare({'concordant':3},{'concordant':4},'counts')
        with self.assertRaises(ValueError):
            v.compare({'auc':.6},{'auc':.5},'auc')


if __name__=='__main__':
    unittest.main()
