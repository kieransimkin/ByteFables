import copy
import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-source-influence.py'
spec=importlib.util.spec_from_file_location('influence',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def fixture():
    folds=[]
    for source,score in [('a',1.),('b',-1.),('c',1.)]:
        rows=[{'index':0,'group':source,'label':1,'textSha256':'a'*64,
               'scores':{'constant':0.,'model':score}},
              {'index':1,'group':source,'label':0,'textSha256':'b'*64,
               'scores':{'constant':0.,'model':0.}}]
        counts=lambda c,d,t:dict(n=2,positive=1,negative=1,concordant=c,
                                  discordant=d,tied=t,auc=c+.5*t)
        folds.append(dict(source=source,trainingSources=[s for s in 'abc' if s!=source],
                          heldRows=2,rows=rows,byArm={'constant':counts(0,0,1),
                          'model':counts(int(score>0),int(score<0),0)}))
    summary=lambda c,d,t:dict(definedSources=3,comparableWithinSourcePairs=3,
        concordant=c,discordant=d,tied=t,macroAuc=(c+.5*t)/3,
        withinSourcePairWeightedAuc=(c+.5*t)/3)
    return dict(modelFamily='SyntaxFable',tieTolerance=1e-12,developmentRead=False,
                selectedModel=None,humanMemorabilityMeasured=False,sources=3,
                trainingRows=6,folds=folds,summary={'constant':summary(0,0,3),
                'model':summary(2,1,0)},paired={})


class InfluenceTests(unittest.TestCase):
    def test_verified_counts(self):
        r=fixture()
        self.assertEqual(m.verify(r)['pairComparisons'],6)
        self.assertEqual(m.verify(r)['foldArmChecks'],6)

    def test_corruption_rejected(self):
        r=fixture()
        r['folds'][0]['byArm']['model']['concordant']=0
        with self.assertRaises(ValueError):
            m.verify(r)

    def test_omission_and_tied_winners(self):
        s=m.sensitivity(fixture())
        self.assertEqual(s['macroWinnerCounts'],{'constant':2,'model':3})
        x=s['contrasts'][0]
        self.assertEqual((x['positive'],x['negative'],x['tied']),(0,1,2))
        self.assertAlmostEqual(x['minOmittedDelta'],-.5)
        self.assertEqual(x['maxOmittedDelta'],0.)

    def test_digest_detects_count_mutation(self):
        r=fixture()
        d=m.fold_digest(r)
        r['folds'][0]['byArm']['model']['tied']=1
        self.assertNotEqual(d,m.fold_digest(r))


if __name__=='__main__':
    unittest.main()
