import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/run-syntaxfable-review-session.py'
spec=importlib.util.spec_from_file_location('session',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class SessionTests(unittest.TestCase):
    def setUp(self):
        models=[f'g{i}' for i in range(10)]
        arms=['constant']+[f'arm{i}' for i in range(23)]
        groups={}; rows=[]
        for j,g in enumerate(models):
            for w in (32,33):
                for i in range(32):
                    text=f'Fabricated fixture {j} {w} {i}.'
                    digest=m.p.sha(text.encode())
                    slot=dict(genomeId=g,bytes=w,index=i)
                    rows.append(dict(**slot,textSha256=digest,
                        scores={a:0. if a=='constant' else float(i) for a in arms},
                        historicalProxies={k:i/31 for k in m.analysis.PROXIES}))
                    if i<4:
                        groups[digest]=dict(text=text,slots=[slot])
        rubric=m.read(m.DOC/'syntaxfable-codec-review-rubric-v1.json')
        scope=m.p.review_scope('a'*64,rubric,'b'*64,'c'*64)
        self.inputs=dict(groups=groups,rubric=rubric,scope=scope,
                         models=models,scores=dict(arms=arms,rows=rows))
        self.approval=dict(schema='BFL-codec-review-approval/2',**scope,
            ownerApproved=True,consentProcessApproved=True,governanceApproved=True,
            screeningPolicy='include-all-or-stop',approvalReference='FABRICATED TEST ONLY')

    def test_approval_before_key_or_files(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(m,'load_inputs',return_value=self.inputs), \
             patch.object(m.secrets,'token_bytes') as key:
            target=Path(tmp)/'session'
            with self.assertRaises(ValueError):
                m.prepare(b'fixture',{**self.approval,'ownerApproved':False},target)
            key.assert_not_called()
            self.assertFalse(target.exists())

    def test_session_separation_and_private_analysis(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(m,'load_inputs',return_value=self.inputs):
            target=Path(tmp)/'session'
            receipt=m.prepare(b'fixture',self.approval,target)
            self.assertEqual(receipt['items'],80)
            self.assertFalse(receipt['consentVerified'])
            self.assertEqual({p.name for p in (target/'reviewer').iterdir()},
                             {'codec-review.html','reviewer-packet.json'})
            private=target/'private'
            self.assertEqual(len((private/'reviewer-key.bin').read_bytes()),32)
            self.assertEqual((private/'original-packet.json').read_bytes(),
                             (target/'reviewer/reviewer-packet.json').read_bytes())
            packet=m.read(private/'original-packet.json')
            packet['items'][0]['ratings'].update(grammar=4,clarity='uncertain')
            raw=json.dumps(packet).encode()
            self.assertTrue(m.analyze_session(target,raw,'draft')['privateResultSaved'])
            result=private/'results/draft'
            self.assertEqual((result/'response.json').read_bytes(),raw)
            r=m.read(result/'receipt.json')
            self.assertEqual((r['numericRatings'],r['uncertainRatings'],r['missingRatings']),(1,1,318))
            self.assertIsNone(m.read(result/'analysis.json')['selectedModel'])
            with self.assertRaises(FileExistsError):
                m.analyze_session(target,raw,'draft')
            self.assertTrue(m.analyze_session(target,raw,'second')['privateResultSaved'])
            with self.assertRaises(FileExistsError):
                m.prepare(b'fixture',self.approval,target)

    def test_tampering_and_path_rejection(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(m,'load_inputs',return_value=self.inputs):
            target=Path(tmp)/'session'
            m.prepare(b'fixture',self.approval,target)
            private=target/'private'
            packet=m.read(private/'original-packet.json')
            raw=json.dumps(packet).encode()
            with self.assertRaisesRegex(ValueError,'Invalid result label'):
                m.analyze_session(target,raw,'../outside')
            altered=copy.deepcopy(packet)
            altered['items'][0]['text']+=' changed'
            with self.assertRaises(ValueError):
                m.analyze_session(target,json.dumps(altered).encode(),'invalid')
            manifest=m.read(private/'private-manifest.json')
            manifest['items'].reverse()
            (private/'private-manifest.json').write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError,'mapping changed'):
                m.analyze_session(target,raw,'invalid')
            self.assertEqual(list((private/'results').iterdir()),[])
        with self.assertRaisesRegex(ValueError,'outside the repository'):
            m.local_session(m.ROOT/'private-review')

if __name__=='__main__':
    unittest.main()
