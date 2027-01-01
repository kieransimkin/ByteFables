import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/analyze-syntaxfable-codec-review.py'
spec=importlib.util.spec_from_file_location('analysis',path)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)


class ReviewAnalysisTests(unittest.TestCase):
    def fixture(self):
        models=[f'g{i}' for i in range(10)]
        arms=['constant']+[f'arm{i}' for i in range(23)]
        joined=[];scores=[]
        for j,g in enumerate(models):
            for w in (32,33):
                for i in range(32):
                    text_hash=m.p.sha(f'{g}:{w}:{i}'.encode())
                    s=dict(genomeId=g,bytes=w,index=i)
                    scores.append(dict(**s,textSha256=text_hash,
                        scores={a:0. if a=='constant' else float(i) for a in arms},
                        historicalProxies={k:i/31 for k in m.PROXIES}))
                    if i<4:
                        joined.append(dict(textSha256=text_hash,slots=[s],
                            ratings=dict(grammar=i+1,coherence=None,absurdity='uncertain',
                                         clarity=5 if j>=2 else 3)))
        return joined,scores,models,arms

    def test_all_dimensions_and_widths(self):
        j,s,g,a=self.fixture()
        r=m.summarize(j,s,g,a)
        for w in ('32','33'):
            self.assertEqual(r[w]['rows'],40)
            self.assertEqual(r[w]['machineAssociations']['grammar']['arm0'],dict(n=40,rho=1.))
            self.assertEqual(r[w]['machineAssociations']['grammar']['constant'],dict(n=40,rho=None))
            self.assertEqual(r[w]['machineAssociations']['coherence']['arm0'],dict(n=0,rho=None))
            self.assertEqual(r[w]['distributions']['g0']['absurdity']['uncertain'],4)
            self.assertEqual(r[w]['distributions']['g0']['coherence']['missing'],4)
            self.assertEqual(r[w]['paired']['g2']['g0']['clarity']['higher'],4)
            self.assertEqual(r[w]['paired']['g2']['g0']['grammar']['equal'],4)
            self.assertEqual(r[w]['paired']['g2']['g0']['absurdity']['numericPairs'],0)
            self.assertEqual(r[w]['paired']['g2']['g0']['absurdity']['candidateUncertain'],4)

    def test_exact_ties_and_missing(self):
        self.assertEqual(m.rank([2,1,2,4]),[2.5,1.,2.5,4.])
        self.assertEqual(m.rho([1,2,2],[3,1,1]),-1.)
        self.assertIsNone(m.rho([1],[1]))
        self.assertIsNone(m.rho([1,1],[2,3]))

    def test_text_and_coverage_guards(self):
        j,s,g,a=self.fixture()
        j[0]['textSha256']='bad'
        with self.assertRaisesRegex(ValueError,'Score text identity'):
            m.summarize(j,s,g,a)
        j,s,g,a=self.fixture()
        with self.assertRaisesRegex(ValueError,'Score coverage'):
            m.summarize(j,s[:-1],g,a)
        j[0]['slots']+=j[1]['slots']
        with self.assertRaisesRegex(ValueError,'80 unique texts'):
            m.summarize(j,s,g,a)

if __name__=='__main__':
    unittest.main()
