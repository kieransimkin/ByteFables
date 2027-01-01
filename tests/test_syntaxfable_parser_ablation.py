import importlib.util
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-parser-ablation.py'
spec=importlib.util.spec_from_file_location('ablation',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class AblationTests(unittest.TestCase):
    def test_disjoint_feature_families(self):
        rows=[('a',1,'Cats chase mice.')]
        pos=['p:^ NNS','q:^ NNS VBP']
        dep=['r:VBP ROOT']
        cache=[{'pos-sequence':pos,'dependency-edges':dep}]
        c=m.extend_cache(rows,cache)[0]
        base=m.original.structural.features(rows[0][2],m.BASE)
        self.assertEqual(c['combined-pos'],base+pos)
        self.assertEqual(c['combined-dependency'],base+dep)
        self.assertEqual(c['pos-bigram'],pos[:1])
        self.assertEqual(c['pos-trigram'],pos[1:])

    def test_fold_digest_sensitive_to_count_and_source(self):
        arm=m.original.ARMS[0]
        record=dict(n=2,positive=1,negative=1,concordant=1,discordant=0,tied=0)
        report={'folds':[{'source':'a','byArm':{arm:record}}]}
        digest=m.fold_counts_sha256(report)
        self.assertEqual(len(digest),64)
        record['concordant']=0
        record['discordant']=1
        self.assertNotEqual(m.fold_counts_sha256(report),digest)

    def test_fold_digest_ignores_added_arms(self):
        a=m.original.ARMS[0]
        record=dict(n=2,positive=1,negative=1,concordant=1,discordant=0,tied=0)
        report={'folds':[{'source':'a','byArm':{a:record}}]}
        digest=m.fold_counts_sha256(report)
        report['folds'][0]['byArm']['combined-pos']=record
        self.assertEqual(m.fold_counts_sha256(report),digest)


if __name__=='__main__':
    unittest.main()
