import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-blimp-transfer.py'
spec=importlib.util.spec_from_file_location('transfer',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class TransferTests(unittest.TestCase):
    def test_frozen_arms(self):
        self.assertEqual(len(m.ARMS),20)
        self.assertEqual(len(set(m.ARMS)),20)
        self.assertEqual(len(m.PARSER_ARMS),12)

    def test_ties_and_strict_accuracy(self):
        rows=[dict(goodScores={'a':1.},badScores={'a':0.}),
              dict(goodScores={'a':0.},badScores={'a':1.}),
              dict(goodScores={'a':1e-13},badScores={'a':0.})]
        r=m.pair_counts(rows,('a',))['a']
        self.assertEqual((r['correct'],r['incorrect'],r['tied']),(1,1,1))
        self.assertEqual(r['strictAccuracy'],1/3)
        self.assertEqual(r['tieHalfAccuracy'],.5)
        self.assertIsNone(m.pair_counts([],('a',))['a']['strictAccuracy'])

    def test_input_identity_and_id_order(self):
        row=dict(UID='fixture',field='syntax',linguistics_term='test',
                 sentence_good='Cats sleep.',sentence_bad='Cats sleeps.')
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'fixture.jsonl'
            p.write_text('\n'.join(json.dumps(dict(row,pairID=i)) for i in (1,0)))
            records,sha=m.load_paradigm(p,2)
            self.assertEqual([r['pairID'] for r in records],[0,1])
            self.assertEqual(sha,m.digest(p.read_bytes()))
            p.write_text('\n'.join(json.dumps(dict(row,pairID=0)) for _ in range(2)))
            with self.assertRaises(ValueError):
                m.load_paradigm(p,2)

    def test_publisher_field_alias_preserves_raw_data(self):
        audit_path=path.with_name('verify-syntaxfable-blimp-transfer.py')
        audit_spec=importlib.util.spec_from_file_location('audit',audit_path)
        audit=importlib.util.module_from_spec(audit_spec)
        audit_spec.loader.exec_module(audit)
        for raw,canonical in [('syntax_semantics','syntax-semantics'),
                              ('syntax-semantics','syntax-semantics'),
                              ('syntax/semantics','syntax-semantics'),
                              ('syntax','syntax'),('semantics','semantics'),
                              ('morphology','morphology')]:
            self.assertEqual(m.canonical_field(raw),canonical)
            self.assertEqual(audit.canonical_field(raw),canonical)
        for raw in ('syntax:semantics','unknown',None,[]):
            with self.assertRaises(ValueError):
                m.canonical_field(raw)
            with self.assertRaises(ValueError):
                audit.canonical_field(raw)
        row=dict(UID='fixture',field='syntax_semantics',linguistics_term='binding',
                 sentence_good='Cats sleep.',sentence_bad='Cats sleeps.',pairID='0')
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'fixture.jsonl'
            p.write_text(json.dumps(row))
            records,sha=m.load_paradigm(p,1)
            self.assertEqual(records[0]['field'],'syntax_semantics')
            self.assertEqual(sha,m.digest(p.read_bytes()))

    def test_preflight_reports_all_offending_files(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'bad.jsonl'
            p.write_text('{}')
            q=Path(d)/'other.jsonl'
            q.write_text('{}')
            with self.assertRaisesRegex(ValueError,'bad.jsonl.*other.jsonl'):
                m.preflight([p,q])

    def test_full_preflight_manifest_and_coverage(self):
        paths=[Path(f'fixture-{i:02d}.jsonl') for i in range(67)]
        fields=['syntax','morphology','semantics','syntax_semantics']
        def loader(p):
            i=paths.index(p)
            return ([dict(field=fields[i%4],linguistics_term=f'category-{i%12}',
                          sentence_good='Cats sleep.',sentence_bad='Cats sleeps.')]*1000,
                    'a'*64)
        with patch.object(m,'load_paradigm',side_effect=loader):
            manifest=m.preflight(paths)
            self.assertEqual(len(manifest),67)
            self.assertEqual(sum(x['pairs'] for x in manifest),67000)
            self.assertEqual(manifest[3]['sourceField'],'syntax_semantics')
            self.assertEqual(manifest[3]['field'],'syntax-semantics')
            with self.assertRaisesRegex(ValueError,'Challenge coverage'):
                m.preflight(paths[:-1])

    def test_identical_source_pair_retained_and_tied(self):
        row=dict(UID='fixture',field='syntax',linguistics_term='argument_structure',
                 sentence_good='Cats sleep.',sentence_bad='Cats sleep.',pairID='0')
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'fixture.jsonl'
            p.write_text(json.dumps(row))
            records,sha=m.load_paradigm(p,1)
            self.assertEqual(records,[row])
            self.assertEqual(sha,m.digest(p.read_bytes()))
        models={'pos-sequence':{'p:one':1.,'p:two':2.}}
        a,b=m.pair_scores('same','same',{'pos-sequence':['p:one']},
                          {'pos-sequence':['p:two']},models)
        self.assertEqual(a,b)
        self.assertIsNot(a,b)
        for arm in a:
            self.assertEqual(m.outcome(a[arm],b[arm]),'tied')
        a,b=m.pair_scores('one','two',{'pos-sequence':['p:one']},
                          {'pos-sequence':['p:two']},models)
        self.assertEqual(m.outcome(a['pos-sequence'],b['pos-sequence']),'incorrect')

    def test_metadata_ledger_and_category_mapping(self):
        ledger_path=path.parents[2]/'docs/research-paper/syntaxfable-blimp-source-metadata-v1.json'
        ledger=json.loads(ledger_path.read_bytes())
        rows=ledger['paradigms']
        self.assertEqual(len(rows),67)
        self.assertEqual(sum(r['pairs'] for r in rows),67000)
        self.assertEqual(sum(r['rawIdentical'] for r in rows),7)
        self.assertEqual(len({r['sourceCategory'] for r in rows}),13)
        self.assertEqual(len({m.canonical_category(r['sourceCategory']) for r in rows}),12)
        self.assertEqual(sum(m.canonical_category(r['sourceCategory'])=='argument_structure'
                             for r in rows),9)
        m.verify_source_metadata(rows,ledger)
        broken=[dict(r) for r in rows]
        broken[0]['rawIdentical']+=1
        with self.assertRaisesRegex(ValueError,'metadata differs'):
            m.verify_source_metadata(broken,ledger)

    def test_model_score_has_no_test_label_input(self):
        result=m.scores('Cats sleep.',{'pos-sequence':['p:^ NNS','q:missing']},
                        {'pos-sequence':{'p:^ NNS':2.}})
        self.assertEqual(result,{'constant':0.,'pos-sequence':2.})
        self.assertEqual(m.scores('Cats sleep.',{'pos-sequence':['p:missing']},
                                 {'pos-sequence':{}})['pos-sequence'],0.)

    def test_macro_and_micro_denominators(self):
        arms=m.ARMS
        row=lambda good,bad:dict(goodScores={a:good for a in arms},
                                 badScores={a:bad for a in arms})
        x=m.pair_counts([row(1.,0.)])
        y=m.pair_counts([row(0.,1.)]*3)
        r=m.aggregate([{'all':x},{'all':y}],'all')['combined-pos']
        self.assertEqual(r['macroStrictAccuracy'],.5)
        self.assertEqual(r['strictAccuracy'],.25)
        self.assertEqual(r['pairs'],4)


if __name__=='__main__':
    unittest.main()
