import importlib.util
from pathlib import Path
from types import SimpleNamespace
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-factorized-morphology.py'
spec=importlib.util.spec_from_file_location('factor',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def tok(i,pos,dep,values,head=None,punct=False,space=False):
    t=SimpleNamespace(i=i,pos_=pos,dep_=dep,morph=SimpleNamespace(to_dict=lambda:values),
                      is_punct=punct,is_space=space)
    t.head=t if head is None else head
    return t


class FactorTests(unittest.TestCase):
    def test_factorized_windows_and_direction(self):
        verb=tok(1,'VERB','ROOT',{'Tense':'Pres','Number':'Plur'})
        noun=tok(0,'NOUN','nsubj',{'Number':'Plur'},verb)
        local,edges=m.factor_features([noun,verb])
        self.assertIn('x:Number ^|_ NOUN|Plur',local)
        self.assertIn('x:Number NOUN|Plur VERB|Plur',local)
        self.assertIn('y:Tense ^|_ NOUN|_ VERB|Pres',local)
        self.assertIn('z:Number VERB|Plur nsubj NOUN|Plur L',edges)
        self.assertIn('z:Tense VERB|Pres nsubj NOUN|_ L',edges)
        self.assertFalse(any('Person' in f for f in local+edges))

    def test_filtered_head_and_root(self):
        root=tok(1,'VERB','ROOT',{'VerbForm':'Fin'})
        punct=tok(2,'PUNCT','punct',{},root,punct=True)
        child=tok(0,'NOUN','dep',{'Number':'Sing'},punct)
        local,edges=m.factor_features([child,root,punct])
        self.assertEqual(edges,[])
        self.assertFalse(any('PUNCT' in f for f in local))

    def test_canonical_multivalue_and_unused_attribute(self):
        t=tok(0,'NOUN','ROOT',{'Number':'Sing,Plur','Typo':'Yes'})
        self.assertEqual(m.morph_values(t),{'Number':'Plur,Sing'})

    def test_empty_and_missing(self):
        self.assertEqual(m.factor_features([]),([],[]))
        with self.assertRaises(ValueError):
            m.factor_features([tok(0,'','ROOT',{})])

    def test_roster(self):
        self.assertEqual(len(m.PREVIOUS),20)
        self.assertEqual(len(set(m.PREVIOUS+m.NEW)),24)
        self.assertEqual(m.BASE,'combined-coarse-morph')


if __name__=='__main__':
    unittest.main()
