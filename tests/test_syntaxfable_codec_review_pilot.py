import copy
import importlib.util
import json
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-codec-review-pilot.py'
spec=importlib.util.spec_from_file_location('pilot',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class ReviewPilotTests(unittest.TestCase):
    def setUp(self):
        self.rubric={'schema':'fixture','dimensions':list(m.DIMENSIONS)}
        self.groups={}
        for i in range(80):
            text=f'Public synthetic story {i}.'
            self.groups[m.sha(text.encode())]=dict(text=text,slots=[
                dict(genomeId=f'g{i//8}',bytes=32+(i%8)//4,index=i%4)])
        self.approval=dict(schema='BFL-codec-review-approval/2',panelSha256='a'*64,
            rubricSha256=m.sha(m.canonical(self.rubric)),scoreReportSha256='b'*64,
            analysisPlanSha256='c'*64,ownerApproved=True,
            consentProcessApproved=True,governanceApproved=True,
            screeningPolicy='include-all-or-stop',approvalReference='fabricated fixture only')
        self.key=b'k'*32

    def packet(self):
        return m.make_packet(self.groups,self.key,'a'*64,self.rubric,self.approval,'b'*64,'c'*64)

    def test_masking_and_separate_order(self):
        p,manifest=self.packet()
        self.assertEqual(len(p['items']),80)
        self.assertEqual(manifest['slots'],80)
        self.assertTrue(all(set(x)=={'itemId','text','ratings'} for x in p['items']))
        self.assertTrue(all(all(v is None for v in x['ratings'].values()) for x in p['items']))
        self.assertEqual((p,manifest),self.packet())
        other,_=m.make_packet(self.groups,b'z'*32,'a'*64,self.rubric,self.approval,'b'*64,'c'*64)
        self.assertTrue({x['itemId'] for x in p['items']}.isdisjoint(x['itemId'] for x in other['items']))
        self.assertNotEqual([x['text'] for x in p['items']],[x['text'] for x in other['items']])

    def test_approval_gate(self):
        for key in ('ownerApproved','consentProcessApproved','governanceApproved'):
            broken={**self.approval,key:False}
            with self.assertRaises(ValueError):
                m.make_packet(self.groups,self.key,'a'*64,self.rubric,broken,'b'*64,'c'*64)
        with self.assertRaises(ValueError):
            m.make_packet(self.groups,b'short','a'*64,self.rubric,self.approval,'b'*64,'c'*64)

    def test_approval_scope_rejects_changed_plan_scores_and_legacy_schema(self):
        for key,value in [('analysisPlanSha256','d'*64),('scoreReportSha256','d'*64),
                          ('schema','BFL-codec-review-approval/1')]:
            broken={**self.approval,key:value}
            with self.assertRaisesRegex(ValueError,'Approval scope'):
                m.make_packet(self.groups,self.key,'a'*64,self.rubric,broken,'b'*64,'c'*64)
        packet,manifest=self.packet()
        self.assertEqual(manifest['analysisPlanSha256'],'c'*64)
        self.assertEqual(manifest['scoreReportSha256'],'b'*64)
        self.assertNotIn('analysisPlanSha256',packet)

    def test_missing_uncertain_and_duplicate_slots(self):
        # One text now occupies two original slots; it is rated only once.
        first,last=list(self.groups)[0],list(self.groups)[-1]
        self.groups[first]['slots']+=self.groups.pop(last)['slots']
        p,manifest=self.packet()
        self.assertEqual(len(p['items']),79)
        response=copy.deepcopy(p)
        response['items'][0]['ratings'].update(grammar=5,coherence='uncertain',absurdity=4)
        joined=m.read_packet(response,p,manifest)
        self.assertEqual(sum(len(x['slots']) for x in joined),80)
        self.assertEqual(joined[0]['ratings'],dict(grammar=5,coherence='uncertain',absurdity=4,clarity=None))

    def test_tampering_and_invalid_values(self):
        p,manifest=self.packet()
        for key,value in [('text','edited'),('itemId','forged')]:
            response=copy.deepcopy(p)
            response['items'][0][key]=value
            with self.assertRaises(ValueError):
                m.read_packet(response,p,manifest)
        for value in (0,6,True,3.5,'3'):
            response=copy.deepcopy(p)
            response['items'][0]['ratings']['grammar']=value
            with self.assertRaises(ValueError):
                m.read_packet(response,p,manifest)
        response=copy.deepcopy(p)
        response['items'].pop()
        with self.assertRaises(ValueError):
            m.read_packet(response,p,manifest)

    def test_frozen_selection_and_duplicate_rejection(self):
        source=dict(reportSha256='r',lockSha256='l',fixtureDigest='f')
        ids=[f'g{i}' for i in range(10)]
        catalogue={'families':[{'versions':[{'genomeId':i} for i in ids[:2]]}]}
        ledger={'source':source,'candidates':[{'id':i} for i in ids[2:]]}
        models=[dict(id=g,family='NubFable' if j<2 else 'GlimmerFable',
                     role='fixture') for j,g in enumerate(ids)]
        rows=[]
        for v in models:
            for w in (32,33):
                for i in range(32):
                    text=f"{v['id']} {w} {i}"
                    rows.append(dict(genomeId=v['id'],family=v['family'],role=v['role'],
                        bytes=w,index=i,fixture=f'{w}:{i}',text=text,
                        textSha256=m.sha(text.encode()),words=3))
        panel=dict(schema='BFL-syntaxfable-codec-panel/1',source=source,models=models,rows=rows)
        groups=m.select(panel,ledger,catalogue)
        self.assertEqual(len(groups),80)
        self.assertTrue(all(s['index']<4 for v in groups.values() for s in v['slots']))
        panel_raw=m.canonical(panel)
        scores_raw=m.canonical(dict(schema='BFL-syntaxfable-codec-panel-scores/1',
            panelSha256=m.sha(panel_raw),selectedModel=None,humanAcceptabilityMeasured=False,
            arms=[f'arm-{i}' for i in range(24)],rows=[{}]*640))
        audit_raw=m.canonical(dict(schema='BFL-syntaxfable-codec-panel-audit/1',
            panelSha256=m.sha(panel_raw),reportSha256=m.sha(scores_raw),
            scoreArithmeticMatched=True,sourceRowsMatched=640,finiteScoreChecks=15360,
            armModelWidthSummaries=480,pairedSummaries=960,proxyCorrelations=144))
        hosted=dict(panelSha256=m.sha(panel_raw),reportSha256=m.sha(scores_raw),auditSha256=m.sha(audit_raw))
        plan=m.canonical(dict(schema='BFL-codec-review-analysis/1'))
        receipt=m.readiness(panel_raw,scores_raw,audit_raw,hosted,ledger,catalogue,self.rubric,plan)
        self.assertTrue(receipt['technicalInputsVerified'])
        self.assertFalse(receipt['approvalGranted'])
        self.assertFalse(receipt['packetGenerated'])
        self.assertFalse(receipt['ratingsCollected'])
        self.assertEqual(receipt['distinctPilotStories'],80)
        with self.assertRaises(ValueError):
            m.approval_check(receipt['approvalTemplate'],receipt['scope'])
        with self.assertRaisesRegex(ValueError,'Exact audited public artifacts'):
            m.readiness(panel_raw,scores_raw+b' ',audit_raw,hosted,ledger,catalogue,self.rubric,plan)
        panel['rows'][-1]=panel['rows'][0]
        with self.assertRaises(ValueError):
            m.select(panel,ledger,catalogue)


if __name__=='__main__':
    unittest.main()
