import importlib.util
from decimal import Decimal
from pathlib import Path
import unittest
from unittest.mock import patch

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-sad-transfer.py'
spec=importlib.util.spec_from_file_location('sad_transfer',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class SADTransferTests(unittest.TestCase):
    def test_roster_and_feature_digest(self):
        self.assertEqual(len(m.ARMS),24)
        self.assertEqual(len(set(m.ARMS)),24)
        self.assertEqual(len(m.PARSER_ARMS),16)
        cache=[{k:[k] for k in ('pos-sequence','dependency-edges','coarse-pos',
                               'coarse-morph','factor-morph-sequence','factor-morph-edge')}]
        original=m.feature_digests(cache)
        cache[0]['factor-morph-edge'].append('extra')
        changed=m.feature_digests(cache)
        self.assertEqual(original['parserFeatureSha256'],changed['parserFeatureSha256'])
        self.assertNotEqual(original['factorFeatureSha256'],changed['factorFeatureSha256'])

    def test_exact_midranks_and_constant(self):
        self.assertEqual(m.ranks([3,1,1,2]),[4.,1.5,1.5,3.])
        self.assertAlmostEqual(m.spearman([1,2,2],[3,1,1]),-1.)
        self.assertIsNone(m.spearman([0,0],[1,2]))
        self.assertIsNone(m.spearman([],[]))
        self.assertIsNone(m.spearman([1],[2]))
        self.assertEqual(m.ranks([Decimal('1.10'),Decimal('1.1'),Decimal('2')]),[1.5,1.5,3.])

    def test_auc_and_tolerance(self):
        v=m.auc([1.,0.,1e-13,-1.],[1,0,1,1])
        self.assertEqual((v['concordant'],v['discordant'],v['tied']),(1,1,1))
        self.assertEqual(v['auc'],.5)
        self.assertIsNone(m.auc([0.],[1])['auc'])

    def test_midpoint_binary_rule(self):
        self.assertEqual(m.binary_rule(Decimal('.500'),1),1)
        self.assertEqual(m.binary_rule(Decimal('.500'),0),0)
        self.assertEqual(m.binary_rule(Decimal('.5001'),0),1)
        self.assertEqual(m.binary_rule(Decimal('.4999'),1),0)

    def test_metrics_and_label_separation(self):
        rows=[dict(scores={'constant':0.,'a':float(i)},meanRating=str(i+1),
                   normalizedRating=str(i/2),grammaticality=int(i>0),ruleBinaryRating=int(i>0))
              for i in range(3)]
        r=m.metrics(rows,('constant','a'))
        self.assertEqual(r['a']['spearmanMeanRating'],1.)
        self.assertIsNone(r['constant']['spearmanMeanRating'])
        self.assertEqual(r['constant']['grammaticalityAuc']['auc'],.5)
        self.assertEqual(r['a']['grammaticalityAuc']['auc'],1.)

    def test_evaluation_only_passes_dummy_labels(self):
        rows=[dict(id=2,source='journal',text='Cats sleep.',grammar=1,mean=Decimal(6),
                   norm=Decimal('.8'),binary=1),
              dict(id=1,source='journal',text='Cats sleep!',grammar=0,mean=Decimal(2),
                   norm=Decimal('.2'),binary=0),
              dict(id=3,source='textbook',text='Dogs run.',grammar=1,mean=Decimal(5),
                   norm=Decimal('.7'),binary=1)]
        with patch.object(m.f,'cache_features',return_value=[{},{}]) as cache, \
             patch.object(m.g.ab,'extend_cache',side_effect=lambda inputs,c:c), \
             patch.object(m,'score',return_value={a:0. for a in m.ARMS}):
            result=m.evaluate(rows,{},None,set(),set(),{'dataset':{'journalSource':'journal'}})
        self.assertEqual(cache.call_args.args[0],[('external',0,'Cats sleep!'),('external',0,'Cats sleep.')])
        self.assertEqual([r['id'] for r in result['rows']],[1,2])
        self.assertEqual([r['uniqueEligible'] for r in result['rows']],[True,False])
        self.assertNotIn('text',result['rows'][0])
        self.assertEqual(result['summary']['exactDuplicateSensitivity']['constant']['rows'],1)


if __name__=='__main__':
    unittest.main()
