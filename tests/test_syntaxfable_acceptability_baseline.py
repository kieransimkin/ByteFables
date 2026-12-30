import hashlib
import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-acceptability-baseline.py'
spec=importlib.util.spec_from_file_location('syntaxfable',path)
s=importlib.util.module_from_spec(spec)
spec.loader.exec_module(s)


class SyntaxFableTests(unittest.TestCase):
    def test_pinned_rows(self):
        raw=b'a\t1\t\tPenguins applauded.\nb\t0\t*\tApplauded penguins.'
        blob=hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()
        self.assertEqual(len(s.parse(raw,(blob,2,1,2))),2)
        with self.assertRaisesRegex(ValueError,'blob'):
            s.parse(raw+b'\n',(blob,2,1,2))

    def test_directional_features_and_training_only_vocabulary(self):
        rows=[('train',1,'Penguins applauded carefully.')]*3+[('train',0,'Carefully applauded penguins.')]*3
        f='Penguins applauded carefully.'
        r='Carefully applauded penguins.'
        self.assertEqual(sorted(s.features(f,'lexical-unigram')),sorted(s.features(r,'lexical-unigram')))
        self.assertNotEqual(sorted(s.features(f,'lexical-bigram')),sorted(s.features(r,'lexical-bigram')))
        for arm in ('lexical-bigram','class-bigram','combined'):
            weights=s.fit(rows,arm)
            self.assertGreater(s.predict(weights,f,arm),s.predict(weights,r,arm))
            self.assertNotIn('w:unseen',weights)
        unigram=s.fit(rows,'lexical-unigram')
        self.assertEqual(s.predict(unigram,f,'lexical-unigram'),s.predict(unigram,r,'lexical-unigram'))
        self.assertEqual(s.predict(unigram,'Unseen','lexical-unigram'),0)

    def test_auc_and_single_label_groups(self):
        rows=[{'group':'a','label':1,'scores':{'a':1+1e-14}},
              {'group':'a','label':0,'scores':{'a':1.0}},
              {'group':'b','label':0,'scores':{'a':0.0}}]
        self.assertEqual(s.auc(rows,'a')['auc'],.75)
        self.assertEqual(s.auc(rows,'a')['tied'],1)
        self.assertIsNone(s.auc(rows[2:],'a')['auc'])


if __name__=='__main__':
    unittest.main()
