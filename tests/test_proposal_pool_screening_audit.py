import importlib.util
from copy import deepcopy
from pathlib import Path
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/audit-proposal-pool-screening.py'
spec=importlib.util.spec_from_file_location('audit',path)
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


def row(id,c,v):
    return {'id':id,'development':{p:{w:{'coherent':c,'absurd':v,'diligent':.5}
        for w in a.WIDTHS} for p in a.DEV}}


class ScreeningAuditTests(unittest.TestCase):
    def test_bounded_mean_and_reference_ties(self):
        ref=row('ref',.5,.5)
        good=row('good',.49,.6)
        bad=row('bad',.47,.9)
        self.assertEqual(a.choose([bad,good],ref,'absurd')['id'],'good')
        self.assertEqual(a.choose([row('tie',.5,.5)],ref,'absurd')['id'],'ref')
        self.assertEqual(a.choose([good],ref,'diligent')['id'],'ref')

    def test_edit_identity_and_restoration_on_failure(self):
        parent={'resources':{'sentences':[{'graph':{'nodes':{
            'a':{'edges':[{'to':'c','words':['one','two','red']}]},
            'b':{'edges':[{'to':'c','words':['one','two','blue']}]}
        }}}]}}
        proposal={'samples':[{'x':'red','y':'blue'}],'shared':2,'union':4}
        row={'index':0,'edit':{'changedRanks':2,'to':'c','shared':2,'union':4,'edges':[
            {'sentence':0,'node':'a','index':0,'rank':2,'before':'red','after':'blue','words':3},
            {'sentence':0,'node':'b','index':0,'rank':2,'before':'blue','after':'red','words':3}]}}
        original=deepcopy(parent); candidate=deepcopy(parent)
        nodes=candidate['resources']['sentences'][0]['graph']['nodes']
        nodes['a']['edges'][0]['words'][2]='blue'
        nodes['b']['edges'][0]['words'][2]='red'
        row['id']=a.sha(a.canonical(candidate))
        a.check_edit(parent,row,proposal)
        self.assertEqual(parent,original)
        row['id']='0'*64
        with self.assertRaisesRegex(ValueError,'Sample genome identity'):
            a.check_edit(parent,row,proposal)
        self.assertEqual(parent,original)

    def test_assessment_arithmetic_rejects_tampering(self):
        q={p:{'means':{w:dict.fromkeys(a.METRICS,.5) for w in a.WIDTHS},
             'rows':{w:[{'storySha256':'a'*64,'scores':dict.fromkeys(a.METRICS,.5)}
                       for _ in range(8)] for w in a.WIDTHS}} for p in a.HELD}
        a.assessment(q)
        q[a.HELD[0]]['means']['32']['coherent']=.6
        with self.assertRaisesRegex(ValueError,'Assessment mean'):
            a.assessment(q)


if __name__=='__main__':
    unittest.main()
