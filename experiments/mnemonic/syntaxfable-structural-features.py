"""Matched longer-range class feature counts, isolated exploratory research."""
import argparse
from collections import Counter
import hashlib
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    'baseline', Path(__file__).with_name('syntaxfable-acceptability-baseline.py'))
b = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(b)
CONTROLS = ('class-bigram', 'lexical-bigram', 'combined')
NEW = ('class-plus-trigram', 'class-plus-skip', 'class-structure', 'combined-structure')
ARMS = CONTROLS + NEW + ('constant',)


def features(text, arm):
    if arm in CONTROLS:
        return b.features(text, arm)
    b.need(arm in NEW, 'Unknown feature arm')
    seq = ['^', *map(b.word_class, b.tokens(text)), '$']
    tri = ['t:'+a+' '+c+' '+d for a,c,d in zip(seq,seq[1:],seq[2:])]
    skip = ['s:'+a+' '+c for a,c in zip(seq,seq[2:])]
    cls = b.features(text, 'class-bigram')
    if arm == 'class-plus-trigram':
        return cls + tri
    if arm == 'class-plus-skip':
        return cls + skip
    if arm == 'class-structure':
        return cls + tri + skip
    return b.features(text, 'combined') + tri + skip


def fit(rows, arm):
    if arm in CONTROLS:
        return b.fit(rows, arm)
    counts = [Counter(), Counter()]
    for _, y, text in rows:
        counts[y].update(features(text, arm))
    vocab = {f for f, n in (counts[0]+counts[1]).items() if n >= 2}
    b.need(bool(vocab), 'Empty vocabulary')
    totals = [sum(c[f] for f in vocab)+len(vocab) for c in counts]
    return {f: math.log((counts[1][f]+1)/totals[1])-math.log((counts[0][f]+1)/totals[0])
            for f in sorted(vocab)}


def predict(model, text, arm):
    fs = features(text, arm)
    known = [model[f] for f in fs if f in model]
    return math.fsum(known)/len(known) if known else 0.0


def evaluate(rows):
    folds = []
    groups = sorted({r[0] for r in rows})
    for g in groups:
        held = [r for r in rows if r[0] == g]
        texts = {b.normalized(r[2]) for r in held}
        pool = [r for r in rows if r[0] != g]
        train = [r for r in pool if b.normalized(r[2]) not in texts]
        b.need(train and not ({b.normalized(r[2]) for r in train} & texts), 'Overlap')
        models = {a: fit(train, a) for a in CONTROLS+NEW}
        scored = []
        coverage = {a: {k: {'known': 0, 'total': 0} for k in ('c','t','s','w','b')}
                    for a in NEW}
        for i, (source, label, text) in enumerate(held):
            scores = {a: predict(models[a],text,a) for a in models}
            scores['constant'] = 0.0
            b.need(all(math.isfinite(v) for v in scores.values()), 'Nonfinite score')
            for a in NEW:
                for f in features(text,a):
                    coverage[a][f[0]]['total'] += 1
                    coverage[a][f[0]]['known'] += int(f in models[a])
            scored.append({'index': i,'group': source,'label': label,
                           'textSha256': hashlib.sha256(text.encode()).hexdigest(),'scores': scores})
        folds.append({'source':g,'trainingRows':len(train),
                      'trainingSources':sorted({r[0] for r in train}),
                      'excludedNormalizedOverlap':len(pool)-len(train),'heldRows':len(held),
                      'vocabularySizes':{a:len(m) for a,m in models.items()},
                      'coverage':coverage,'byArm':{a:b.auc(scored,a) for a in ARMS},'rows':scored})
    b.need(sum(f['heldRows'] for f in folds)==len(rows),'Held coverage')
    summary, paired = {}, {}
    for a in ARMS:
        valid = [f['byArm'][a] for f in folds if f['byArm'][a]['auc'] is not None]
        counts = {k:sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n = sum(counts.values())
        summary[a] = {'definedSources':len(valid),
                      'macroAuc':math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
                      'withinSourcePairWeightedAuc':(counts['concordant']+.5*counts['tied'])/n if n else None,
                      'comparableWithinSourcePairs':n,**counts}
    for a in NEW:
        paired[a] = {}
        for control in ('class-bigram','combined'):
            ds = [{'source':f['source'],'delta':f['byArm'][a]['auc']-f['byArm'][control]['auc']}
                  for f in folds if f['byArm'][control]['auc'] is not None]
            paired[a][control] = {'sources':ds,'improved':sum(v['delta']>1e-12 for v in ds),
                                 'worsened':sum(v['delta']< -1e-12 for v in ds),
                                 'tied':sum(abs(v['delta'])<=1e-12 for v in ds),
                                 'macroDelta':math.fsum(v['delta'] for v in ds)/len(ds) if ds else None}
    return {'schema':'BFL-syntaxfable-structural-features/1','modelFamily':'SyntaxFable',
            'corpusCommit':b.COMMIT,'trainingBlob':b.SOURCES['in_domain_train'][0],
            'trainingRows':len(rows),'sources':len(groups),'folds':folds,'summary':summary,
            'paired':paired,'tieTolerance':1e-12,'developmentRead':False,'selectedModel':None,
            'humanMemorabilityMeasured':False,
            'limitations':'Rule-based class sequences, not POS tags or dependency parses. Repeated exploratory folds; no selection.'}


def verify_controls(report, ledger):
    for k in ('trainingBlob','trainingRows','sources'):
        b.need(report[k]==ledger[k],'Ledger identity')
    b.need(len(report['folds'])==len(ledger['folds']),'Fold count')
    for f,e in zip(report['folds'],ledger['folds']):
        for k in ('source','trainingRows','trainingSources','excludedNormalizedOverlap','heldRows'):
            b.need(f[k]==e[k],'Fold identity')
        for a in CONTROLS+('constant',):
            if a!='constant':
                b.need(f['vocabularySizes'][a]==e['vocabularySizes'][a],'Vocabulary')
            for k in ('n','positive','negative','concordant','discordant','tied'):
                b.need(f['byArm'][a][k]==e['byArm'][a][k],'Count control')
    return True


def verify_independent(report, ledger):
    spec = importlib.util.spec_from_file_location(
        'parity', Path(__file__).with_name('verify-syntaxfable-source-balanced.py'))
    parity = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(parity)
    b.need(ledger['schema']=='BFL-syntaxfable-structural-features-independent-summary/1',
           'Independent structural schema')
    keys = ('modelFamily','corpusCommit','trainingBlob','trainingRows','sources',
            'folds','summary','paired','tieTolerance','developmentRead','selectedModel',
            'humanMemorabilityMeasured','matchedControls')
    projected = {k:report[k] for k in keys}
    projected['folds'] = [{k:v for k,v in f.items() if k!='rows'} for f in report['folds']]
    def normalize(v,key=None):
        if isinstance(v,dict):
            return {k:normalize(x,k) for k,x in v.items()}
        if isinstance(v,list):
            return [normalize(x,key) for x in v]
        if key in ('auc','macroAuc','withinSourcePairWeightedAuc','delta','macroDelta') and type(v) in (int,float):
            return float(v)
        return v
    parity.compare(normalize(projected),normalize({k:ledger[k] for k in keys}))
    return True


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('prior',type=Path)
    p.add_argument('--structural-ledger',type=Path)
    args=p.parse_args()
    report=evaluate(b.parse(args.train_tsv.read_bytes(),b.SOURCES['in_domain_train']))
    report['matchedControls']=verify_controls(report,json.loads(args.prior.read_bytes()))
    if args.structural_ledger:
        report['independentStructuralMatched']=verify_independent(
            report,json.loads(args.structural_ledger.read_bytes()))
    print(json.dumps(report,sort_keys=True,indent=2))
