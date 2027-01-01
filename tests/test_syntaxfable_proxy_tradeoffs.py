import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]/'experiments/mnemonic'
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/(name+'.py'))
    m=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m

m=load('syntaxfable-proxy-tradeoffs')
a=load('verify-syntaxfable-proxy-tradeoffs')


def row(values,score):
    return dict(historicalProxies=dict(zip(m.PROXIES,values)),
                scores={'arm':score,'constant':0})


class TradeoffTests(unittest.TestCase):
    def test_exhaustive_patterns(self):
        self.assertEqual(len(m.PATTERNS),27)
        counts={c:sum(m.classify(p)[0]==c for p in m.PATTERNS) for c in m.CATEGORIES}
        self.assertEqual(counts,dict(unanimous=2,nonconflicting_with_ties=12,conflict=12,all_tied=1))

    def test_direction_tolerance(self):
        self.assertEqual(m.direction(1e-13,0),'0')
        self.assertEqual(m.direction(2e-12,0),'+')
        self.assertEqual(m.direction(0,2e-12),'-')

    def test_all_categories_and_conditionals(self):
        right=row([.5,.5,.5],0)
        pairs=[(row([.6,.6,.6],1),right),(row([.4,.4,.4],1),right),
               (row([.6,.5,.5],0),right),(row([.6,.4,.5],1),right),
               (row([.5,.5,.5],1),right)]
        arms=['arm','constant']
        r=m.summarize(pairs,arms)
        self.assertEqual(r['categories'],dict(unanimous=2,nonconflicting_with_ties=1,conflict=1,all_tied=1))
        self.assertEqual(r['signals']['arm']['conditional']['unanimous'],
                         dict(agree=1,oppose=1,tied=0,strictAgreement=.5))
        self.assertIsNone(r['signals']['arm']['conditional']['nonconflicting_with_ties']['strictAgreement'])
        self.assertEqual(r['signals']['constant']['conditional']['unanimous']['tied'],2)
        self.assertEqual(a.check_group(r,pairs,arms),5)
        r['signals']['arm']['patternDirections']['+++']['+']=2
        with self.assertRaises(ValueError):
            a.check_group(r,pairs,arms)

    def test_empty_group(self):
        r=m.summarize([],['constant'])
        self.assertEqual(r['pairs'],0)
        self.assertIsNone(r['signals']['constant']['conditional']['unanimous']['strictAgreement'])
        self.assertEqual(a.check_group(r,[],['constant']),0)


if __name__=='__main__':
    unittest.main()
