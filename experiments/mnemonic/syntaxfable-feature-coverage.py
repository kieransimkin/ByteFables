"""Audit feature support in matched SyntaxFable source folds; no new fitted model."""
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
ARMS = ('lexical-bigram', 'combined')
KINDS = ('w', 'b', 'c')
SUPPORT = ('unseen', 'seenOnce', 'knownOneSource', 'knownMultipleSources')
BANDS = ('noFeatures', 'belowHalf', 'halfToBelowAll', 'all')


def training_support(rows, arm):
    occurrences = Counter()
    sources = defaultdict(set)
    for source, _, text in rows:
        for feature in b.features(text, arm):
            occurrences[feature] += 1
            sources[feature].add(source)
    return occurrences, sources


def coverage(text, arm, occurrences, sources):
    out = {k: dict.fromkeys(SUPPORT, 0) for k in KINDS}
    for feature in b.features(text, arm):
        n = occurrences[feature]
        category = ('unseen' if n == 0 else 'seenOnce' if n == 1 else
                    'knownOneSource' if len(sources[feature]) == 1 else
                    'knownMultipleSources')
        out[feature[0]][category] += 1
    return out


def band(counts):
    n = sum(sum(v.values()) for v in counts.values())
    shared = sum(v['knownMultipleSources'] for v in counts.values())
    return ('noFeatures' if not n else 'all' if shared == n else
            'belowHalf' if 2*shared < n else 'halfToBelowAll')


def mass(rows, arm):
    return {k: {s: sum(r['coverage'][arm][k][s] for r in rows) for s in SUPPORT}
            for k in KINDS}


def evaluate(rows):
    groups = sorted({r[0] for r in rows})
    folds = []
    for group in groups:
        held = [r for r in rows if r[0] == group]
        held_text = {b.normalized(r[2]) for r in held}
        pool = [r for r in rows if r[0] != group]
        train = [r for r in pool if b.normalized(r[2]) not in held_text]
        b.need(train and not ({b.normalized(r[2]) for r in train} & held_text),
               'Overlap leakage')
        models = {a: b.fit(train, a) for a in ARMS}
        support = {a: training_support(train, a) for a in ARMS}
        for a in ARMS:
            b.need(set(models[a]) == {f for f, n in support[a][0].items() if n >= 2},
                   'Vocabulary mismatch')
        scored = []
        for i, (g, y, text) in enumerate(held):
            cov = {a: coverage(text, a, *support[a]) for a in ARMS}
            scored.append({'index': i, 'group': g, 'label': y,
                           'textSha256': hashlib.sha256(text.encode()).hexdigest(),
                           'scores': {a: b.predict(models[a], text, a) for a in ARMS},
                           'coverage': cov, 'bands': {a: band(cov[a]) for a in ARMS}})
        by_arm = {}
        for a in ARMS:
            by_arm[a] = {
                'vocabularySize': len(models[a]),
                'mass': mass(scored, a),
                'massByLabel': {str(y): mass([r for r in scored if r['label'] == y], a)
                                for y in (0, 1)},
                'all': b.auc(scored, a),
                'byBand': {k: b.auc([r for r in scored if r['bands'][a] == k], a)
                           for k in BANDS}}
            b.need(sum(v['n'] for v in by_arm[a]['byBand'].values()) == len(held),
                   'Band coverage')
        folds.append({'source': group, 'trainingRows': len(train),
                      'trainingSources': sorted({r[0] for r in train}),
                      'excludedNormalizedOverlap': len(pool)-len(train),
                      'heldRows': len(held), 'byArm': by_arm, 'rows': scored})
    b.need(sum(f['heldRows'] for f in folds) == len(rows), 'Held coverage')
    summary = {}
    all_rows = [r for f in folds for r in f['rows']]
    for a in ARMS:
        bands = {}
        for k in BANDS:
            records = [f['byArm'][a]['byBand'][k] for f in folds]
            valid = [v for v in records if v['auc'] is not None]
            counts = {c: sum(v[c] for v in records) for c in ('concordant', 'discordant', 'tied')}
            n = sum(counts.values())
            bands[k] = {'rows': sum(v['n'] for v in records),
                        'positive': sum(v['positive'] for v in records),
                        'negative': sum(v['negative'] for v in records),
                        'definedSources': len(valid), 'pairs': n, **counts,
                        'macroAuc': math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
                        'pairWeightedAuc': (counts['concordant']+.5*counts['tied'])/n if n else None}
        summary[a] = {'mass': mass(all_rows, a),
                      'massByLabel': {str(y): mass([r for r in all_rows if r['label'] == y], a)
                                      for y in (0, 1)},
                      'bands': bands,
                      'totalWithinSourcePairs': sum(sum(f['byArm'][a]['all'][c] for c in
                                                          ('concordant', 'discordant', 'tied'))
                                                    for f in folds)}
        summary[a]['excludedCrossBandPairs'] = (summary[a]['totalWithinSourcePairs'] -
                                               sum(v['pairs'] for v in bands.values()))
    return {'schema': 'BFL-syntaxfable-feature-coverage/1', 'modelFamily': 'SyntaxFable',
            'corpusCommit': b.COMMIT, 'trainingBlob': b.SOURCES['in_domain_train'][0],
            'trainingRows': len(rows), 'sources': len(groups), 'folds': folds,
            'summary': summary, 'tieTolerance': 1e-12, 'developmentRead': False,
            'selectedModel': None, 'humanMemorabilityMeasured': False,
            'limitations': 'Occurrence-weighted support, not independent examples. Bands are descriptive; within-band pairs omit cross-band pairs. No causal, selection or human-memory claim.'}


def verify_controls(report, ledger):
    b.need(report['trainingBlob'] == ledger['trainingBlob'] and
           report['trainingRows'] == ledger['trainingRows'] and
           report['sources'] == ledger['sources'], 'Ledger identity')
    b.need(len(report['folds']) == len(ledger['folds']), 'Ledger folds')
    for fold, expected in zip(report['folds'], ledger['folds']):
        for key in ('source', 'trainingRows', 'trainingSources', 'excludedNormalizedOverlap', 'heldRows'):
            b.need(fold[key] == expected[key], 'Fold identity: '+key)
        for a in ARMS:
            b.need(fold['byArm'][a]['vocabularySize'] == expected['vocabularySizes'][a],
                   'Control vocabulary')
            observed, reference = fold['byArm'][a]['all'], expected['byArm']['count:'+a]
            for key in ('n', 'positive', 'negative', 'concordant', 'discordant', 'tied'):
                b.need(observed[key] == reference[key], 'Control pair count: '+key)
    return True


def verify_independent(report, ledger):
    """Check shared diagnostic fields; native-only row scores remain outside the ledger."""
    spec = importlib.util.spec_from_file_location(
        'parity', Path(__file__).with_name('verify-syntaxfable-source-balanced.py'))
    parity = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(parity)
    b.need(ledger['schema'] == 'BFL-syntaxfable-feature-coverage-independent-summary/1',
           'Independent coverage schema')
    keys = ('modelFamily', 'corpusCommit', 'trainingBlob', 'trainingRows', 'sources',
            'folds', 'summary', 'tieTolerance', 'developmentRead', 'selectedModel',
            'humanMemorabilityMeasured', 'matchedControls')
    projected = {k: report[k] for k in keys}
    projected['folds'] = [{k: v for k, v in f.items() if k != 'rows'} for f in report['folds']]
    # JavaScript serializes whole-valued continuous metrics as integer JSON.
    def normalize(v, key=None):
        if isinstance(v, dict):
            return {k: normalize(x, k) for k, x in v.items()}
        if isinstance(v, list):
            return [normalize(x, key) for x in v]
        if key in ('auc', 'macroAuc', 'pairWeightedAuc') and type(v) in (int, float):
            return float(v)
        return v
    parity.compare(normalize(projected), normalize({k: ledger[k] for k in keys}))
    return True


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('train_tsv', type=Path)
    parser.add_argument('independent_ledger', type=Path)
    parser.add_argument('--coverage-ledger', type=Path)
    args = parser.parse_args()
    report = evaluate(b.parse(args.train_tsv.read_bytes(), b.SOURCES['in_domain_train']))
    report['matchedControls'] = verify_controls(report, json.loads(args.independent_ledger.read_bytes()))
    if args.coverage_ledger:
        report['independentCoverageMatched'] = verify_independent(
            report, json.loads(args.coverage_ledger.read_bytes()))
    print(json.dumps(report, sort_keys=True, indent=2))
