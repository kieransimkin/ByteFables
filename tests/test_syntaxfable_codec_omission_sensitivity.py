import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]/'experiments/mnemonic'
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/(name+'.py'))
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

m=load('syntaxfable-codec-omission-sensitivity')
a=load('verify-syntaxfable-codec-omission-sensitivity')


class OmissionTests(unittest.TestCase):
    def test_rank_ties_and_constant(self):
        self.assertEqual(m.ranks([2,1,2,4]),[2.5,1.,2.5,4.])
        self.assertEqual(m.rho([1,2,2],[3,1,1]),-1.)
        self.assertIsNone(m.rho([1,1],[1,2]))
        self.assertEqual(m.rho([1,2,2,3],[4,2,2,1]),a.association([1,2,2,3],[4,2,2,1]))

    def test_transition_orientation_and_tolerance(self):
        x=[1.,0.,0.,0.,0.,0.]
        y=[0.,1.,1.,0.,1e-13,0.]
        pairs=[(0,1),(2,3),(4,5)]
        r=m.transitions(pairs,x,y)
        self.assertEqual(r['matrix'],[[0,0,0],[0,1,1],[1,0,0]])
        self.assertEqual(r['reversedStrict'],1)
        self.assertEqual(r['tieToStrict'],1)
        self.assertEqual(r,a.pair_matrix((x[i],x[j],y[i],y[j]) for i,j in pairs))

    def test_matched_payload_diagnostic(self):
        ids=[f'g{i}' for i in range(10)]
        rows=[]
        for j,g in enumerate(ids):
            for i in range(32):
                rows.append(dict(genomeId=g,index=i,
                    support={'a':dict(replayScore=float(j),known=1)},
                    contributions={'a':{'w':dict(withoutKindScore=float(-j),omissionFallback=False)}},
                    historicalProxies={k:j/9 for k in m.PROXIES}))
        r=m.diagnostic(rows,ids,'a','w')
        self.assertEqual(r['allMatchedPairs']['pairs'],1440)
        self.assertEqual(r['allMatchedPairs']['reversedStrict'],1440)
        self.assertEqual(r['byFinalist']['g2']['g0']['reversedStrict'],32)
        self.assertEqual(r['fullOmittedSpearman'],-1.)
        self.assertEqual(r['proxyAssociations']['coherent']['delta'],-2.)
        self.assertEqual(r['generatedStories'],320)
        self.assertEqual(r['newlyFallback'],0)

    def test_absent_namespace_and_fallback(self):
        ids=[f'g{i}' for i in range(10)]
        rows=[]
        for j,g in enumerate(ids):
            for i in range(32):
                rows.append(dict(genomeId=g,index=i,
                    support={'a':dict(replayScore=1.,known=1)},
                    contributions={'a':{'w':dict(withoutKindScore=0.,omissionFallback=True)} if j==0 else {}},
                    historicalProxies={k:1. for k in m.PROXIES}))
        r=m.diagnostic(rows,ids,'a','w')
        self.assertEqual(r['generatedStories'],32)
        self.assertEqual(r['newlyFallback'],32)
        self.assertEqual(r['allMatchedPairs']['tieToStrict'],288)
        self.assertAlmostEqual(r['meanAbsoluteScoreChange'],.1)
        self.assertIsNone(r['fullOmittedSpearman'])


if __name__=='__main__':
    unittest.main()
