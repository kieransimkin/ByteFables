import copy
import importlib.util
from pathlib import Path
from types import SimpleNamespace
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-parser-features.py'
spec=importlib.util.spec_from_file_location('parser_features',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def token(i,tag,dep,punct=False):
    return SimpleNamespace(i=i,tag_=tag,dep_=dep,is_space=False,is_punct=punct)


class ParserFeatureTests(unittest.TestCase):
    def test_direction_and_root(self):
        a,b,c,p=token(0,'NN','nsubj'),token(1,'VBZ','ROOT'),token(2,'NN','dobj'),token(3,'.','punct',True)
        a.head=c.head=p.head=b
        b.head=b
        pos,edges=m.parser_features([a,b,c,p])
        self.assertEqual(pos,['p:^ NN','p:NN VBZ','p:VBZ NN','p:NN $',
                              'q:^ NN VBZ','q:NN VBZ NN','q:VBZ NN $'])
        self.assertEqual(edges,['d:VBZ nsubj NN L','r:VBZ ROOT','d:VBZ dobj NN R'])

    def test_empty_and_filtered_head(self):
        self.assertEqual(m.parser_features([]),(['p:^ $'],[]))
        a,p=token(0,'NN','dep'),token(1,'.','ROOT',True)
        a.head=p
        p.head=p
        self.assertEqual(m.parser_features([a])[1],[])

    def test_training_only_vocabulary(self):
        rows=[('a',1,'a'),('b',0,'b'),('c',1,'c')]
        cache=[{'pos-sequence':['p:x']},{'pos-sequence':['p:x']},
               {'pos-sequence':['p:held','p:held']}]
        model=m.fit_features(rows,cache,[0,1],'pos-sequence')
        self.assertEqual(set(model),{'p:x'})

    def test_fold_accounting(self):
        rows=[('a',1,'Foxes sleep.'),('a',0,'Sleep foxes.'),
              ('b',1,'Foxes sleep!'),('b',0,'Hares hop.'),
              ('c',1,'Ravens fly.'),('c',0,'Fly ravens.')]
        prior=m.structural.evaluate(rows)
        prior['schema']='BFL-syntaxfable-structural-features-independent-summary/1'
        prior['matchedControls']=True
        for f in prior['folds']:
            del f['rows']
        cache=[{'pos-sequence':['p:^ NN','p:NN $'],
                'dependency-edges':['r:NN ROOT'],
                'pos-dependency':['p:^ NN','p:NN $','r:NN ROOT'],
                'combined-parser':m.structural.features(t,'combined-structure')+
                                 ['p:^ NN','p:NN $','r:NN ROOT']} for _,_,t in rows]
        result=m.evaluate(rows,cache,prior)
        self.assertTrue(result['matchedControls'])
        self.assertEqual(result['folds'][0]['excludedNormalizedOverlap'],1)
        self.assertEqual(len(result['parserFeatureSha256']),64)
        audit_spec=importlib.util.spec_from_file_location('audit',path.with_name('verify-syntaxfable-parser-features.py'))
        audit=importlib.util.module_from_spec(audit_spec)
        audit_spec.loader.exec_module(audit)
        receipt=audit.verify(result,prior)
        self.assertEqual(receipt['foldArmChecks'],36)
        corrupted=copy.deepcopy(result)
        corrupted['folds'][0]['parserCoverage']['combined-parser']['featureMass']['p']['known']+=1
        with self.assertRaises(ValueError):
            audit.verify(corrupted,prior)
        corrupted=copy.deepcopy(result)
        corrupted['summary']['pos-sequence']['concordant']+=1
        with self.assertRaises(ValueError):
            audit.verify(corrupted,prior)
        for a in m.ARMS:
            self.assertEqual(result['summary'][a]['comparableWithinSourcePairs'],3)


if __name__=='__main__':
    unittest.main()
