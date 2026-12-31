"""Check native SyntaxFable source-balanced results against the independent ledger."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re

SHARED = ('modelFamily', 'corpusCommit', 'trainingBlob', 'trainingRows',
          'sources', 'folds', 'summary', 'paired', 'tieTolerance',
          'developmentRead', 'selectedModel', 'humanMemorabilityMeasured')
FOLD_KEYS = ('source', 'trainingRows', 'trainingSources', 'excludedNormalizedOverlap',
             'heldRows', 'vocabularySizes', 'classMass', 'byArm')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def compare(actual, expected, path='report'):
    """Exact structure, counts and booleans; tight tolerance for decimal metrics."""
    if isinstance(expected, dict):
        require(isinstance(actual, dict) and actual.keys() == expected.keys(),
                f'{path}: different keys')
        for k in expected:
            compare(actual[k], expected[k], f'{path}.{k}')
    elif isinstance(expected, list):
        require(isinstance(actual, list) and len(actual) == len(expected),
                f'{path}: different list length')
        for i, (a, e) in enumerate(zip(actual, expected)):
            compare(a, e, f'{path}[{i}]')
    elif type(expected) is float:
        require(type(actual) in (int, float) and math.isfinite(actual) and
                math.isclose(actual, expected, rel_tol=0, abs_tol=1e-12),
                f'{path}: metric mismatch {actual!r} vs {expected!r}')
    elif type(expected) is int and path.rsplit('.', 1)[-1] in {
            'targetSourceMass', 'auc', 'macroAuc', 'withinSourcePairWeightedAuc',
            'delta', 'macroDelta'}:
        # JSON.stringify omits the decimal point for integral JavaScript metrics.
        require(type(actual) in (int, float) and actual == expected,
                f'{path}: integral metric mismatch')
    else:
        require(type(actual) is type(expected) and actual == expected,
                f'{path}: mismatch {actual!r} vs {expected!r}')


def audit_rows(fold, tolerance):
    rows = fold['rows']
    arms = fold['byArm']
    require(len(rows) == fold['heldRows'], 'Held row count mismatch')
    for i, row in enumerate(rows):
        require(type(row['index']) is int and row['index'] == i and
                row['group'] == fold['source'], 'Held row identity mismatch')
        require(type(row['label']) is int and row['label'] in (0, 1),
                'Invalid held label')
        require(isinstance(row['textSha256'], str) and
                re.fullmatch(r'[0-9a-f]{64}', row['textSha256']) is not None,
                'Invalid text hash')
        require(row['scores'].keys() == arms.keys() and
                all(type(x) in (int, float) and math.isfinite(x)
                    for x in row['scores'].values()), 'Invalid score vector')
        require(row['scores']['constant'] == 0, 'Nonzero constant control')
    for arm, recorded in arms.items():
        positive = [r['scores'][arm] for r in rows if r['label'] == 1]
        negative = [r['scores'][arm] for r in rows if r['label'] == 0]
        c = d = t = 0
        for p in positive:
            for n in negative:
                gap = p - n
                if gap > tolerance:
                    c += 1
                elif gap < -tolerance:
                    d += 1
                else:
                    t += 1
        pairs = len(positive) * len(negative)
        computed = dict(n=len(rows), positive=len(positive), negative=len(negative),
                        concordant=c, discordant=d, tied=t,
                        auc=(c + .5*t)/pairs if pairs else None)
        compare(computed, recorded, f"{fold['source']}.{arm}")


def verify(native, independent):
    require(native['schema'] == 'BFL-syntaxfable-source-balanced/1',
            'Unexpected native schema')
    require(independent['schema'] == 'BFL-syntaxfable-source-balanced-independent-summary/1',
            'Unexpected independent schema')
    for report in (native, independent):
        require(report['tieTolerance'] == 1e-12 and
                report['developmentRead'] is False and report['selectedModel'] is None and
                report['humanMemorabilityMeasured'] is False, 'Unexpected evaluation scope')
    require(len(native['folds']) == native['sources'], 'Source count mismatch')
    require(len({f['source'] for f in native['folds']}) == native['sources'],
            'Repeated source')
    projected = {k: native[k] for k in SHARED}
    projected['folds'] = []
    for fold in native['folds']:
        require(set(fold) == set(FOLD_KEYS) | {'rows'}, 'Unexpected native fold keys')
        projected['folds'].append({k: fold[k] for k in FOLD_KEYS})
    compare(projected, {k: independent[k] for k in SHARED})
    require(sum(f['heldRows'] for f in native['folds']) == native['trainingRows'],
            'Incomplete held coverage')
    for fold in native['folds']:
        audit_rows(fold, native['tieTolerance'])
    return {'schema': 'BFL-syntaxfable-source-balanced-parity/1',
            'sources': native['sources'], 'heldRows': native['trainingRows'],
            'foldArmChecks': sum(len(f['byArm']) for f in native['folds']),
            'sharedSummaryMatched': True, 'rowPairCountsMatched': True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('native', type=Path)
    parser.add_argument('independent', type=Path)
    args = parser.parse_args()
    native, independent = args.native.read_bytes(), args.independent.read_bytes()
    result = verify(json.loads(native), json.loads(independent))
    result.update(nativeSha256=hashlib.sha256(native).hexdigest(),
                  independentSha256=hashlib.sha256(independent).hexdigest())
    print(json.dumps(result, sort_keys=True, indent=2))


if __name__ == '__main__':
    main()
