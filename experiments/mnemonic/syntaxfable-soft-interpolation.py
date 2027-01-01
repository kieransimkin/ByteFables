"""Fixed score interpolation on the same aligned slots as hard backoff."""
import argparse
from collections import Counter
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    'hard', Path(__file__).with_name('syntaxfable-backoff.py'))
hard = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(hard)
b = hard.b
SOFT = ('soft-equal', 'soft-occurrence', 'soft-source')
ARMS = hard.ARMS + SOFT


def interpolate(text, lexical, classes, sources, counts, arm):
    b.need(arm in SOFT, 'Unknown arm')
    lex = [f for f in b.features(text, 'lexical-bigram') if f.startswith('b:')]
    shape = b.features(text, 'class-bigram')
    b.need(len(lex) == len(shape) and bool(lex), 'Alignment')
    values, weights = [], []
    tiers = Counter(dict.fromkeys(('both', 'lexicalOnly', 'classOnly', 'missing'), 0))
    for l, c in zip(lex, shape):
        if l in lexical and c in classes:
            n = counts[l]
            s = len(sources[l])
            alpha = .5 if arm == 'soft-equal' else n/(n+2) if arm == 'soft-occurrence' else s/(s+1)
            values.append(alpha*lexical[l] + (1-alpha)*classes[c])
            weights.append(alpha)
            tiers['both'] += 1
        elif l in lexical:
            values.append(lexical[l])
            weights.append(1.)
            tiers['lexicalOnly'] += 1
        elif c in classes:
            values.append(classes[c])
            weights.append(0.)
            tiers['classOnly'] += 1
        else:
            values.append(0.)
            weights.append(0.)
            tiers['missing'] += 1
    return math.fsum(values)/len(values), dict(tiers), math.fsum(weights)


def evaluate(rows, prior):
    report = hard.evaluate(rows)
    report['matchedControls'] = True
    hard.verify_independent(report, prior)
    folds = report['folds']
    for fold in folds:
        group = fold['source']
        held = [r for r in rows if r[0] == group]
        texts = {b.normalized(r[2]) for r in held}
        train = [r for r in rows if r[0] != group and b.normalized(r[2]) not in texts]
        lexical = b.fit(train, 'lexical-bigram')
        classes = b.fit(train, 'class-bigram')
        sources = hard.support(train)
        counts = Counter(f for _, _, t in train for f in b.features(t, 'lexical-bigram'))
        fold['softTiers'] = {}
        for arm in SOFT:
            receipts = []
            for row, (_, _, t) in zip(fold['rows'], held):
                value, tier, weight = interpolate(t, lexical, classes, sources, counts, arm)
                b.need(math.isfinite(value), 'Nonfinite score')
                row['scores'][arm] = value
                receipts.append((tier, weight))
            fold['softTiers'][arm] = {
                'slots': {k: sum(t[k] for t, _ in receipts) for k in receipts[0][0]},
                'lexicalWeightMass': math.fsum(w for _, w in receipts)}
            fold['byArm'][arm] = b.auc(fold['rows'], arm)
    for arm in SOFT:
        valid = [f['byArm'][arm] for f in folds if f['byArm'][arm]['auc'] is not None]
        counts = {k: sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n = sum(counts.values())
        report['summary'][arm] = {'definedSources': len(valid),
            'macroAuc': math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
            'withinSourcePairWeightedAuc': (counts['concordant']+.5*counts['tied'])/n if n else None,
            'comparableWithinSourcePairs': n, **counts}
        report['paired'][arm] = {}
        for control in ('backoff-known','backoff-shared','combined'):
            ds = [{'source': f['source'], 'delta': f['byArm'][arm]['auc']-f['byArm'][control]['auc']}
                  for f in folds if f['byArm'][control]['auc'] is not None]
            report['paired'][arm][control] = {'sources': ds,
                'improved': sum(v['delta']>1e-12 for v in ds),
                'worsened': sum(v['delta']< -1e-12 for v in ds),
                'tied': sum(abs(v['delta'])<=1e-12 for v in ds),
                'macroDelta': math.fsum(v['delta'] for v in ds)/len(ds) if ds else None}
    report['schema'] = 'BFL-syntaxfable-soft-interpolation/1'
    report['limitations'] = ('Repeated exploratory folds. Fixed score mixtures, not normalized '
        'language probabilities. No tuning, model selection or independent confirmation.')
    return report


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv', type=Path)
    p.add_argument('hard_ledger', type=Path)
    args = p.parse_args()
    report = evaluate(b.parse(args.train_tsv.read_bytes(), b.SOURCES['in_domain_train']),
                      json.loads(args.hard_ledger.read_bytes()))
    print(json.dumps(report, sort_keys=True, indent=2))
