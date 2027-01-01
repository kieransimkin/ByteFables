import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/verify-syntaxfable-blimp-hosted-summary.py'
spec=importlib.util.spec_from_file_location('replay',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class ReplayTests(unittest.TestCase):
    def test_rank_association(self):
        a=m.ranks({'a':3.,'b':2.,'c':1.})
        self.assertEqual(a,{'a':1,'b':2,'c':3})
        self.assertEqual(m.spearman(a,a),1.)
        self.assertEqual(m.spearman(a,{'a':3,'b':2,'c':1}),-1.)
        with self.assertRaises(ValueError):
            m.ranks({'a':1.,'b':1.})

    def test_projection_digest_sensitive_to_counts_and_matrices(self):
        p=dict(uid='fixture',sourceField='syntax',sourceCategory='binding',
               dataSha256='a'*64)
        for s in m.SUBSETS:
            p[s]={'a':dict(correct=1,incorrect=0,tied=0,pairs=1)}
        p['contrasts']={s:[dict(matrix=[0,0,0,0,0,0,0,0,1])] for s in m.SUBSETS}
        q={'paradigms':[p]}
        sha=m.projection_digest(q)
        p['all']['a']['correct']=0
        self.assertNotEqual(m.projection_digest(q),sha)
        p['all']['a']['correct']=1
        p['contrasts']['all'][0]['matrix'][8]=0
        self.assertNotEqual(m.projection_digest(q),sha)

    def test_rank_roster_excludes_constant(self):
        a=[f'arm-{i}' for i in range(19)]
        c={k:dict(macroAuc=i,withinSourcePairWeightedAuc=i) for i,k in enumerate(a)}
        b={k:dict(macroStrictAccuracy=i,macroTieHalfAccuracy=-i) for i,k in enumerate(a)}
        c['constant']=dict(macroAuc=100,withinSourcePairWeightedAuc=100)
        b['constant']=dict(macroStrictAccuracy=100,macroTieHalfAccuracy=100)
        r=m.compare_ranks(c,b)
        self.assertEqual(len(r['ranks']),19)
        self.assertEqual(r['correlations']['colaMacroVsBlimpStrict'],1.)
        self.assertEqual(r['correlations']['colaMacroVsBlimpHalfTie'],-1.)


if __name__=='__main__':
    unittest.main()
