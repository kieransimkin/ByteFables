"""Frozen parser POS and dependency count features; research-only source transfer."""
import argparse
from collections import Counter
import hashlib
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    'structural', Path(__file__).with_name('syntaxfable-structural-features.py'))
structural = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(structural)
b = structural.b
NEW = ('pos-sequence', 'dependency-edges', 'pos-dependency', 'combined-parser')
ARMS = structural.ARMS + NEW
SPACY_VERSION = '3.8.7'
MODEL_VERSION = '3.8.0'
MODEL_SHA256 = '1932429db727d4bff3deed6b34cfc05df17794f4a52eeb26cf8928f7c1a0fb85'


def parser_features(doc):
    """No token strings in parser features; preserve direction and labeled roots."""
    tokens = [t for t in doc if not t.is_space and not t.is_punct]
    ids = {t.i for t in tokens}
    b.need(all(t.tag_ and t.dep_ for t in tokens), 'Missing parser annotation')
    seq = ['^', *[t.tag_ for t in tokens], '$']
    pos = ['p:'+a+' '+c for a,c in zip(seq,seq[1:])]
    pos += ['q:'+a+' '+c+' '+d for a,c,d in zip(seq,seq[1:],seq[2:])]
    edges = []
    for t in tokens:
        h = t.head
        if h.i == t.i:
            edges.append('r:'+t.tag_+' '+t.dep_)
        elif h.i in ids:
            direction = 'L' if t.i < h.i else 'R'
            edges.append('d:'+h.tag_+' '+t.dep_+' '+t.tag_+' '+direction)
    return pos, edges


def cache_features(rows, nlp):
    """Parse once in original row order; parser is frozen and sees only text."""
    cache = []
    for (_, _, text), doc in zip(rows, nlp.pipe((r[2] for r in rows),
                                                batch_size=64, n_process=1), strict=True):
        b.need(doc.text == text, 'Parser input mismatch')
        pos, edges = parser_features(doc)
        cache.append({'pos-sequence': pos, 'dependency-edges': edges,
                      'pos-dependency': pos+edges,
                      'combined-parser': structural.features(text,'combined-structure')+pos+edges})
    return cache


def fit_features(rows, cache, indices, arm):
    counts = [Counter(), Counter()]
    for i in indices:
        counts[rows[i][1]].update(cache[i][arm])
    vocab = {f for f,n in (counts[0]+counts[1]).items() if n >= 2}
    b.need(bool(vocab), 'Empty parser vocabulary')
    totals = [sum(c[f] for f in vocab)+len(vocab) for c in counts]
    return {f: math.log((counts[1][f]+1)/totals[1])-math.log((counts[0][f]+1)/totals[0])
            for f in sorted(vocab)}


def evaluate(rows, cache, prior):
    b.need(len(cache)==len(rows), 'Parser coverage')
    report = structural.evaluate(rows)
    report['matchedControls'] = True
    structural.verify_independent(report, prior)
    for fold in report['folds']:
        g = fold['source']
        held = [i for i,r in enumerate(rows) if r[0]==g]
        texts = {b.normalized(rows[i][2]) for i in held}
        train = [i for i,r in enumerate(rows) if r[0]!=g and b.normalized(r[2]) not in texts]
        b.need(len(train)==fold['trainingRows'] and len(held)==fold['heldRows'], 'Matched fold')
        fold['parserCoverage'] = {}
        for a in NEW:
            model = fit_features(rows,cache,train,a)
            fold['vocabularySizes'][a] = len(model)
            counts = {k:{'known':0,'total':0} for k in ('p','q','r','d','w','b','c','t','s')}
            empty = 0
            for row,i in zip(fold['rows'],held,strict=True):
                b.need(row['textSha256']==hashlib.sha256(rows[i][2].encode()).hexdigest(),
                       'Row identity')
                fs = cache[i][a]
                known = [model[f] for f in fs if f in model]
                empty += int(not known)
                row['scores'][a] = math.fsum(known)/len(known) if known else 0.
                for f in fs:
                    counts[f[0]]['total'] += 1
                    counts[f[0]]['known'] += int(f in model)
            fold['parserCoverage'][a] = {'featureMass':counts,'zeroKnownRows':empty}
            fold['byArm'][a] = b.auc(fold['rows'],a)
    folds = report['folds']
    for a in NEW:
        valid = [f['byArm'][a] for f in folds if f['byArm'][a]['auc'] is not None]
        counts = {k:sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n = sum(counts.values())
        report['summary'][a] = {'definedSources':len(valid),
            'macroAuc':math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
            'withinSourcePairWeightedAuc':(counts['concordant']+.5*counts['tied'])/n if n else None,
            'comparableWithinSourcePairs':n,**counts}
        report['paired'][a] = {}
        for control in ('class-structure','combined-structure','combined'):
            ds = [{'source':f['source'],'delta':f['byArm'][a]['auc']-f['byArm'][control]['auc']}
                  for f in folds if f['byArm'][control]['auc'] is not None]
            report['paired'][a][control] = {'sources':ds,'improved':sum(v['delta']>1e-12 for v in ds),
                'worsened':sum(v['delta']< -1e-12 for v in ds),
                'tied':sum(abs(v['delta'])<=1e-12 for v in ds),
                'macroDelta':math.fsum(v['delta'] for v in ds)/len(ds) if ds else None}
    # Hash the parser-only ordered feature lists; do not publish sentence text.
    payload = json.dumps([[c['pos-sequence'],c['dependency-edges']] for c in cache],
                         ensure_ascii=True,separators=(',',':')).encode()
    report.update(schema='BFL-syntaxfable-parser-features/1',
                  parserFeatureSha256=hashlib.sha256(payload).hexdigest(),
                  limitations='Frozen external parser predictions, not gold syntax. Pretraining overlap unknown. Repeated exploratory folds; parser tokenization differs; no selection.')
    return report


def main():
    import importlib.metadata as metadata
    import spacy
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('prior',type=Path)
    p.add_argument('--model-wheel',type=Path,required=True)
    args = p.parse_args()
    b.need(hashlib.sha256(args.model_wheel.read_bytes()).hexdigest()==MODEL_SHA256,'Model wheel identity')
    b.need(spacy.__version__==SPACY_VERSION and metadata.version('en-core-web-sm')==MODEL_VERSION,
           'Parser version mismatch')
    spacy.require_cpu()
    nlp = spacy.load('en_core_web_sm',exclude=['ner','lemmatizer'])
    b.need(nlp.meta['version']==MODEL_VERSION and {'tagger','parser'}<=set(nlp.pipe_names),
           'Parser pipeline mismatch')
    rows = b.parse(args.train_tsv.read_bytes(),b.SOURCES['in_domain_train'])
    cache = cache_features(rows,nlp)
    report = evaluate(rows,cache,json.loads(args.prior.read_bytes()))
    report['parser'] = {'library':'spacy','libraryVersion':SPACY_VERSION,'model':'en_core_web_sm',
                        'modelVersion':MODEL_VERSION,'wheelSha256':MODEL_SHA256,
                        'pipeline':nlp.pipe_names,'batchSize':64,'processes':1,'device':'cpu',
                        'pretrainingOverlapKnown':False}
    print(json.dumps(report,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
