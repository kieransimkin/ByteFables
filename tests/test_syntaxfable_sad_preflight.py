import importlib.util
import json
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-sad-preflight.py'
spec=importlib.util.spec_from_file_location('sad',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class SADPreflightTests(unittest.TestCase):
    def fixture(self, raw):
        return {'dataset':{'gitBlob':m.git_blob(raw),'expectedRows':3,
                           'expectedJournalRows':2,'journalSource':'journal'}}

    def test_decimal_and_duplicate_eligibility(self):
        raw=b'1\t0\t1,5\t0,0833\t\tjournal\tCats sleep.\n2\t1\t6.1\t0.85\t1\tjournal\tCats sleep!\n3\t1\t5\t0.67\t\ttextbook\tDogs run.\n'
        p=self.fixture(raw)
        rows=m.read_sad(raw,p)
        self.assertEqual(str(rows[0]['mean']),'1.5')
        self.assertEqual(rows[0]['binary'],None)
        eligible,unique,flags=m.eligibility(rows,set(),set(),'journal')
        self.assertEqual((len(eligible),len(unique)),(2,1))
        self.assertEqual(unique[0]['id'],1)
        receipt=m.preflight(rows,set(),set(),p)
        self.assertEqual(receipt['duplicateEligibleRows'],1)
        self.assertFalse(receipt['modelScoresComputed'])
        self.assertNotIn('rowsData',receipt)

    def test_overlap_union(self):
        rows=[dict(id=i,source='journal',text=t) for i,t in enumerate(
            ['One.','Two.','Three.','Four.'],1)]
        eligible,unique,flags=m.eligibility(rows,{'one','three'},{'two','three'},'journal')
        self.assertEqual([r['id'] for r in eligible],[4])
        self.assertEqual(flags,{'trainOverlap':2,'blimpOverlap':2,'bothOverlap':1})

    def test_pinned_blob_and_malformed_rating(self):
        raw=b'1\t0\tNaN\t0.1\t\tjournal\tExample.\n'
        p=self.fixture(raw)
        with self.assertRaisesRegex(ValueError,'Rating range'):
            m.read_sad(raw,p)
        with self.assertRaisesRegex(ValueError,'blob identity'):
            m.read_sad(raw+b' ',p)

    def test_frozen_protocol_scope(self):
        p=json.loads(m.PROTOCOL.read_bytes())
        self.assertEqual(p['dataset']['expectedJournalRows'],500)
        self.assertEqual(p['primary'],'journalWithoutTrainOrBlimpOverlap.spearmanMeanRating')
        self.assertFalse(p['scope']['sadFitted'])
        self.assertIsNone(p['scope']['selectedModel'])


if __name__=='__main__':
    unittest.main()
