"""Fixed source-support backoff of aligned lexical and class bigram scores."""
import argparse
from collections import Counter, defaultdict
import hashlib
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    'baseline', Path(__file__).with_name('syntaxfable-acceptability-baseline.py'))
b = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(b)
ARMS = ('lexical-bigram', 'class-bigram', 'combined', 'backoff-known',
        'backoff-shared', 'constant')
BACKOFF = ('backoff-known', 'backoff-shared')
TIERS = ('lexical', 'class', 'missing')


def support(rows):
    groups = defaultdict(set)
    for source, _, text in rows:
        for f in b.features(text, 'lexical-bigram'):
            groups[f].add(source)
    return groups


def backoff(text, lexical, classes, sources, min_sources):
    """Use one score per boundary-inclusive bigram; unknown slots contribute zero."""
    lex = [f for f in b.features(text, 'lexical-bigram') if f.startswith('b:')]
    shape = b.features(text, 'class-bigram')
    b.need(len(lex) == len(shape) and bool(lex), 'Alignment')
    values = []
    tiers = Counter(dict.fromkeys(TIERS, 0))
    for l, c in zip(lex, shape):
        if l in lexical and len(sources.get(l, ())) >= min_sources:
            values.append(lexical[l])
            tiers['lexical'] += 1
        elif c in classes:
            values.append(classes[c])
            tiers['class'] += 1
        else:
            values.append(0.0)
            tiers['missing'] += 1
    return math.fsum(values)/len(values), dict(tiers)


def evaluate(rows):
    folds = []
    groups = sorted({r[0] for r in rows})
    for group in groups:
        held = [r for r in rows if r[0] == group]
        texts = {b.normalized(r[2]) for r in held}
        pool = [r for r in rows if r[0] != group]
        train = [r for r in pool if b.normalized(r[2]) not in texts]
        b.need(train and not ({b.normalized(r[2]) for r in train} & texts), 'Overlap')
        models = {a: b.fit(train, a) for a in ARMS[:3]}
        sources = support(train)
        scored = []
        for i, (g, y, t) in enumerate(held):
            scores = {a: b.predict(models[a], t, a) for a in ARMS[:3]}
            scores['constant'] = 0.0
            receipts = {}
            for a, threshold in zip(BACKOFF, (1, 2)):
                scores[a], receipts[a] = backoff(t, models['lexical-bigram'],
                                                models['class-bigram'], sources, threshold)
            b.need(all(math.isfinite(v) for v in scores.values()), 'Nonfinite score')
            scored.append({'index': i, 'group': g, 'label': y,
                           'textSha256': hashlib.sha256(t.encode()).hexdigest(),
                           'scores': scores, 'tiers': receipts})
        tiers = {a: {k: sum(r['tiers'][a][k] for r in scored) for k in TIERS}
                 for a in BACKOFF}
        folds.append({'source': group, 'trainingRows': len(train),
                      'trainingSources': sorted({r[0] for r in train}),
                      'excludedNormalizedOverlap': len(pool)-len(train),
                      'heldRows': len(held), 'vocabularySizes': {a: len(m) for a,m in models.items()},
                      'tiers': tiers, 'byArm': {a: b.auc(scored,a) for a in ARMS},
                      'rows': scored})
    b.need(sum(f['heldRows'] for f in folds) == len(rows), 'Held coverage')
    summary = {}
    for a in ARMS:
        valid = [f['byArm'][a] for f in folds if f['byArm'][a]['auc'] is not None]
        counts = {k: sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n = sum(counts.values())
        summary[a] = {'definedSources': len(valid), 'macroAuc': math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
                      'withinSourcePairWeightedAuc': (counts['concordant']+.5*counts['tied'])/n if n else None,
                      'comparableWithinSourcePairs': n, **counts}
    paired = {}
    for a in BACKOFF:
        paired[a] = {}
        for control in ARMS[:3]:
            ds = [{'source': f['source'], 'delta': f['byArm'][a]['auc']-f['byArm'][control]['auc']}
                  for f in folds if f['byArm'][control]['auc'] is not None]
            paired[a][control] = {'sources': ds, 'improved': sum(v['delta']>1e-12 for v in ds),
                                  'worsened': sum(v['delta']< -1e-12 for v in ds),
                                  'tied': sum(abs(v['delta'])<=1e-12 for v in ds),
                                  'macroDelta': math.fsum(v['delta'] for v in ds)/len(ds) if ds else None}
    return {'schema': 'BFL-syntaxfable-backoff/1', 'modelFamily': 'SyntaxFable',
            'corpusCommit': b.COMMIT, 'trainingBlob': b.SOURCES['in_domain_train'][0],
            'trainingRows': len(rows), 'sources': len(groups), 'folds': folds,
            'summary': summary, 'paired': paired,
            'tiers': {a: {k: sum(f['tiers'][a][k] for f in folds) for k in TIERS} for a in BACKOFF},
            'tieTolerance': 1e-12, 'developmentRead': False, 'selectedModel': None,
            'humanMemorabilityMeasured': False,
            'limitations': 'Fixed exploratory ranking heuristic; not normalized language probability. Backoff also removes unigram votes and changes normalization relative to pooled controls.'}


def verify_controls(report, ledger):
    b.need(report['trainingBlob'] == ledger['trainingBlob'] and
           report['trainingRows'] == ledger['trainingRows'] and
           report['sources'] == ledger['sources'], 'Ledger identity')
    b.need(len(report['folds']) == len(ledger['folds']), 'Fold count')
    for f, e in zip(report['folds'], ledger['folds']):
        for k in ('source','trainingRows','trainingSources','excludedNormalizedOverlap','heldRows'):
            b.need(f[k] == e[k], 'Fold identity')
        for a in ('lexical-bigram','combined'):
            b.need(f['vocabularySizes'][a] == e['vocabularySizes'][a], 'Vocabulary')
            for k in ('n','positive','negative','concordant','discordant','tied'):
                b.need(f['byArm'][a][k] == e['byArm']['count:'+a][k], 'Count control')
    return True


def verify_independent(report, ledger):
    spec = importlib.util.spec_from_file_location(
        'parity', Path(__file__).with_name('verify-syntaxfable-source-balanced.py'))
    parity = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(parity)
    b.need(ledger['schema'] == 'BFL-syntaxfable-backoff-independent-summary/1',
           'Independent backoff schema')
    keys = ('modelFamily', 'corpusCommit', 'trainingBlob', 'trainingRows', 'sources',
            'folds', 'summary', 'paired', 'tiers', 'tieTolerance', 'developmentRead',
            'selectedModel', 'humanMemorabilityMeasured', 'matchedControls')
    projected = {k: report[k] for k in keys}
    projected['folds'] = [{k: v for k, v in f.items() if k != 'rows'} for f in report['folds']]
    # JSON numeric representation differs for integral floating point metrics.
    def normalize(v, key=None):
        if isinstance(v, dict):
            return {k: normalize(x, k) for k, x in v.items()}
        if isinstance(v, list):
            return [normalize(x, key) for x in v]
        if key in ('auc', 'macroAuc', 'withinSourcePairWeightedAuc', 'delta',
                   'macroDelta') and type(v) in (int, float):
            return float(v)
        return v
    parity.compare(normalize(projected), normalize({k: ledger[k] for k in keys}))
    return True


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv', type=Path)
    p.add_argument('ledger', type=Path)
    p.add_argument('--backoff-ledger', type=Path)
    args = p.parse_args()
    report = evaluate(b.parse(args.train_tsv.read_bytes(), b.SOURCES['in_domain_train']))
    report['matchedControls'] = verify_controls(report, json.loads(args.ledger.read_bytes()))
    if args.backoff_ledger:
        report['independentBackoffMatched'] = verify_independent(
            report, json.loads(args.backoff_ledger.read_bytes()))
    print(json.dumps(report, sort_keys=True, indent=2))
