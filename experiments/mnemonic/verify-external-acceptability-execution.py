"""Compare hosted CoLA summaries with the pinned V8-adapter evaluation.

This comparison checks execution consistency, not an independent linguistic test.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LEDGER = ROOT / 'docs/research-paper/glimmerfable-external-acceptability-local-summary-v1.json'


def need(ok, context):
    if not ok:
        raise ValueError(context)


def compare(actual, expected, path):
    if isinstance(expected, dict):
        need(isinstance(actual, dict) and actual.keys() == expected.keys(), path + ': keys')
        for key in expected:
            compare(actual[key], expected[key], path + '.' + key)
    elif isinstance(expected, list):
        need(isinstance(actual, list) and len(actual) == len(expected), path + ': length')
        for i, (a, b) in enumerate(zip(actual, expected)):
            compare(a, b, path + '[' + str(i) + ']')
    elif type(expected) is float:
        need(type(actual) in (int, float) and math.isfinite(actual)
             and math.isclose(actual, expected, rel_tol=0, abs_tol=1e-12), path + ': value')
    else:
        need(type(actual) is type(expected) and actual == expected, path + ': value')


def verify(report, ledger):
    need(ledger['schema'] == 'BFL-external-acceptability-local-summary/1', 'Ledger schema')
    need(report['schema'] == 'BFL-glimmerfable-external-acceptability/1', 'Report schema')
    for key in ('corpusCommit', 'labelsSha256', 'selectedModel'):
        compare(report[key], ledger[key], key)
    need(report['selectedModel'] is None and report['trainedOnExternalCorpus'] is False
         and report['humanMemorabilityMeasured'] is False, 'Evaluation-only scope')
    need(report['arms'] == ['frozen', 'bias', 'symmetric', 'directional', 'class-direction', 'constant'], 'Arms')
    need(set(report['splits']) == set(ledger['splits']) == {'in_domain_dev', 'out_of_domain_dev'}, 'Splits')
    total = 0
    for split, expected in ledger['splits'].items():
        result = report['splits'][split]
        for key in ('source', 'overlaps', 'all', 'withoutKnownIllustrativeOverlap'):
            compare(result[key], expected[key], split + '.' + key)
        rows = result['rows']
        need(len(rows) == expected['source']['n'] and [r['index'] for r in rows] == list(range(len(rows))), 'Row coverage')
        need(sum(r['overlap'] is True for r in rows) == expected['overlaps'], 'Overlap count')
        total += len(rows)
    need(total == 1043, 'Corpus count')
    return {'schema': 'BFL-external-acceptability-execution-check/1', 'rows': total,
            'sourceCommit': ledger['sourceCommit'], 'allSummaryFieldsMatched': True,
            'selectedModel': None}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('report', type=Path)
    args = p.parse_args()
    raw = LEDGER.read_bytes()
    ledger = json.loads(raw)
    for name, expected in ledger['sourceBlobs'].items():
        need(Path(name).name == name, 'Invalid source name')
        source = (ROOT / 'experiments/mnemonic' / name).read_bytes()
        blob = hashlib.sha1(('blob ' + str(len(source)) + '\0').encode() + source).hexdigest()
        need(blob == expected, 'Historical source mismatch: ' + name)
    report = args.report.read_bytes()
    receipt = verify(json.loads(report), ledger)
    receipt['reportSha256'] = hashlib.sha256(report).hexdigest()
    receipt['ledgerSha256'] = hashlib.sha256(raw).hexdigest()
    print(json.dumps(receipt, sort_keys=True, indent=2))


if __name__ == '__main__':
    main()
