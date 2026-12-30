"""Compare hosted CoLA summaries with the pinned V8-adapter evaluation.

This comparison checks execution consistency, not an independent linguistic test.
"""
import argparse
from copy import deepcopy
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



HOSTED_RUN = 52849502139
HOSTED_ARTIFACT = 18281753572
HOSTED_ARCHIVE_SHA = '974fe0f66a50810b3166211f2f455f418061d0a9e04e170486e57e053a54cedc'
HOSTED_REPORT_SHA = '68c457a2ed377033c516eef7ab66643761bb0397eec0f46aa27869c8a20524ef'
EPS = 1e-12


def hosted_expectation(ledger):
    """Apply only the independently observed historical Node count differences.

    Do not relax the comparison of other arms, sources, counts or metrics.
    The original V8 ledger is preserved; unknown discrepancies still fail.
    """
    expected = deepcopy(ledger)
    for summary_name in ('all', 'withoutKnownIllustrativeOverlap'):
        summary = expected['splits']['out_of_domain_dev'][summary_name]
        need(expected['splits']['out_of_domain_dev']['overlaps'] == 0, 'Historical overlap scope')
        pooled = summary['byArm']['class-direction']
        group = summary['byGroup']['swb04']['class-direction']
        for metric, n, c, d, t in ((pooled,57348,28034,29176,138), (group,10205,4935,5210,60)):
            need((metric['comparablePairs'],metric['concordant'],metric['discordant'],metric['tied']) == (n,c,d,t),
                 'Historical V8 count mismatch')
            metric['concordant'] -= 1
            metric['tied'] += 1
            metric['auc'] = (metric['concordant'] + .5*metric['tied'])/n
        need(pooled['definedSources'] == 6, 'Historical source count')
        aucs = [v['class-direction']['auc'] for v in summary['byGroup'].values()
                if v['class-direction']['auc'] is not None]
        pooled['macroWithinSourceAuc'] = sum(aucs)/len(aucs)
    return expected


def row_order(rows, arm, tolerance=0):
    positives = [r['scores'][arm] for r in rows if r['label'] == 1]
    negatives = [r['scores'][arm] for r in rows if r['label'] == 0]
    need(len(positives)+len(negatives) == len(rows), 'Binary row labels')
    need(all(type(x) in (int,float) and math.isfinite(x) for x in positives+negatives), 'Invalid row score')
    c = d = t = 0
    for a in positives:
        for b in negatives:
            delta = a-b
            if delta > tolerance:
                c += 1
            elif delta < -tolerance:
                d += 1
            else:
                t += 1
    n = c+d+t
    return {'comparablePairs':n,'concordant':c,'discordant':d,'tied':t,
            'auc':(c+.5*t)/n if n else None}


def audit_order(rows, summary, arms, context):
    """Reconcile all stored exact AUC counts with the hosted row scores."""
    groups = summary['byGroup']
    need(set(groups) == {r['group'] for r in rows}, context + ': group coverage')
    for arm in arms:
        for subset, stored in [(rows, summary['byArm'][arm])] + [
                ([r for r in rows if r['group'] == g], v[arm]) for g,v in groups.items()]:
            exact = row_order(subset,arm)
            for k,v in exact.items():
                compare(stored[k],v,context+'.'+arm+'.'+k)
    # Supplemental sensitivity only; do not change historical exact-tie metrics.
    return {'pooled':row_order(rows,'class-direction',EPS),
            'bySource':{g:row_order([r for r in rows if r['group']==g],'class-direction',EPS) for g in groups}}

def verify(report, ledger):
    need(ledger['schema'] == 'BFL-external-acceptability-local-summary/1', 'Ledger schema')
    need(report['schema'] == 'BFL-glimmerfable-external-acceptability/1', 'Report schema')
    for key in ('corpusCommit', 'labelsSha256', 'selectedModel'):
        compare(report[key], ledger[key], key)
    need(report['selectedModel'] is None and report['trainedOnExternalCorpus'] is False
         and report['humanMemorabilityMeasured'] is False, 'Evaluation-only scope')
    need(report['arms'] == ['frozen', 'bias', 'symmetric', 'directional', 'class-direction', 'constant'], 'Arms')
    need(set(report['splits']) == set(ledger['splits']) == {'in_domain_dev', 'out_of_domain_dev'}, 'Splits')
    expected_hosted = hosted_expectation(ledger)
    total = 0
    sensitivity = {}
    for split, expected in expected_hosted['splits'].items():
        result = report['splits'][split]
        for key in ('source', 'overlaps', 'all', 'withoutKnownIllustrativeOverlap'):
            compare(result[key], expected[key], split + '.' + key)
        rows = result['rows']
        need(len(rows) == expected['source']['n'] and [r['index'] for r in rows] == list(range(len(rows))), 'Row coverage')
        need(sum(r['overlap'] is True for r in rows) == expected['overlaps'], 'Overlap count')
        sensitivity[split] = audit_order(rows,result['all'],report['arms'],split)
        audit_order([r for r in rows if not r['overlap']],result['withoutKnownIllustrativeOverlap'],report['arms'],split+'.noOverlap')
        total += len(rows)
    need(total == 1043, 'Corpus count')
    return {'schema': 'BFL-external-acceptability-execution-check/1', 'rows': total,
            'sourceCommit': ledger['sourceCommit'], 'allHostedExpectationFieldsMatched': True,
            'allOriginalAdapterSummaryFieldsMatched': False,
            'historicalHostedRun': HOSTED_RUN, 'historicalHostedArtifact': HOSTED_ARTIFACT,
            'historicalHostedArchiveSha256': HOSTED_ARCHIVE_SHA, 'historicalHostedReportSha256': HOSTED_REPORT_SHA,
            'knownDifference': 'out-of-domain class-direction: one concordant pair becomes tied, within swb04 and pooled',
            'nearTieSensitivityTolerance': EPS, 'classDirectionNearTieSensitivity': sensitivity,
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
