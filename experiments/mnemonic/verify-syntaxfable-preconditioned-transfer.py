"""Reconcile native safeguarded transfer with the independent research ledger."""
import argparse
import hashlib
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    'source_parity', Path(__file__).with_name('verify-syntaxfable-source-balanced.py'))
p = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(p)
SHARED = p.SHARED + ('options',)
FOLD_KEYS = tuple(k for k in p.FOLD_KEYS if k != 'classMass') + (
    'fixedObjectives', 'preconditioned')
FEATURES = ('lexical-bigram', 'combined')
ARMS = {f'{method}:{a}' for a in FEATURES
        for method in ('count', 'fixed40', 'preconditioned')} | {'constant'}


def normalize_metrics(value, key=None):
    """Allow JSON integer spelling only for explicitly continuous fields."""
    if isinstance(value, dict):
        return {k: normalize_metrics(v, k) for k, v in value.items()}
    if isinstance(value, list):
        return [normalize_metrics(v, key) for v in value]
    if key in {'learningRate', 'stepScale', 'objective', 'gradientNorm',
               'fixedObjectives', 'l2', 'armijo', 'gradientTolerance'} and type(value) in (int, float):
        return float(value)
    return value


def audit_trace(fold, options):
    for arm in FEATURES:
        fixed = fold['fixedObjectives'][arm]
        fitted = fold['preconditioned'][arm]
        trace = fitted['trace']
        cfg = options['preconditioned']
        p.require(len(fixed) == options['fixed']['epochs'] + 1 and
                  all(math.isfinite(v) for v in fixed) and
                  all(b <= a + 1e-12 for a, b in zip(fixed, fixed[1:])),
                  'Invalid fixed objective trace')
        p.require(bool(trace) and len(trace) <= cfg['budget'] + 1,
                  'Invalid safeguarded trace length')
        p.require(abs(trace[0]['objective'] - fixed[0]) <= 1e-12,
                  'Unmatched initial objective')
        for i, row in enumerate(trace):
            p.require(row['step'] == i and row['gradientCalls'] == i + 1 and
                      math.isfinite(row['objective']) and
                      math.isfinite(row['gradientNorm']) and row['gradientNorm'] >= 0,
                      'Invalid trace row')
            if i == 0:
                p.require(row['stepScale'] is None and row['backtracks'] == 0 and
                          row['objectiveCalls'] == 1, 'Invalid initial trace')
            else:
                prev = trace[i-1]
                n = row['backtracks']
                p.require(type(n) is int and 0 <= n <= cfg['maxBacktracks'] and
                          row['stepScale'] == 2.0**(-n) and
                          row['objectiveCalls'] == prev['objectiveCalls'] + n + 2 and
                          row['objective'] <= prev['objective'] + 1e-12,
                          'Invalid accepted step')
        p.require(fitted['status'] == 'gradient-tolerance' and
                  trace[-1]['gradientNorm'] <= cfg['gradientTolerance'] and
                  trace[-1]['objective'] < fixed[-1], 'Unreproduced optimization result')


def verify(native, independent):
    p.require(native['schema'] == 'BFL-syntaxfable-preconditioned-transfer/1' and
              independent['schema'] == 'BFL-syntaxfable-preconditioned-transfer-independent-summary/1',
              'Unexpected schema')
    for report in (native, independent):
        p.require(report['tieTolerance'] == 1e-12 and report['developmentRead'] is False and
                  report['selectedModel'] is None and report['humanMemorabilityMeasured'] is False,
                  'Unexpected evaluation scope')
    p.require(len(native['folds']) == native['sources'] and
              len({f['source'] for f in native['folds']}) == native['sources'] and
              sum(f['heldRows'] for f in native['folds']) == native['trainingRows'],
              'Incomplete held coverage')
    projected = {k: native[k] for k in SHARED}
    projected['folds'] = []
    for fold in native['folds']:
        p.require(set(fold) == set(FOLD_KEYS) | {'rows'} and
                  set(fold['byArm']) == ARMS, 'Unexpected native fold structure')
        projected['folds'].append({k: fold[k] for k in FOLD_KEYS})
    p.compare(normalize_metrics(projected),
              normalize_metrics({k: independent[k] for k in SHARED}))
    for fold in native['folds']:
        p.audit_rows(fold, native['tieTolerance'])
        audit_trace(fold, native['options'])
    return {'schema': 'BFL-syntaxfable-transfer-parity/1',
            'sources': native['sources'], 'heldRows': native['trainingRows'],
            'foldArmChecks': sum(len(f['byArm']) for f in native['folds']),
            'optimizationChecks': len(native['folds'])*len(FEATURES),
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
