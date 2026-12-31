"""Matched source-balanced count models; training-only leave-one-source-out research."""
import argparse
from collections import Counter, defaultdict
import hashlib
import importlib.util
import json
import math
from pathlib import Path

_spec=importlib.util.spec_from_file_location('baseline',Path(__file__).with_name('syntaxfable-acceptability-baseline.py'))
b=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(b)
FEATURE_ARMS=('lexical-bigram','combined')
ARMS=tuple(f'{method}:{arm}' for arm in FEATURE_ARMS for method in ('count','source-balanced'))+('constant',)


def fit_balanced(rows,arm,vocabulary):
    """Equal retained-feature mass per represented source within each label.

    Preserve pooled class mass before applying the baseline add-one smoothing.
    The training-only vocabulary is supplied by the matched baseline.
    """
    keys=sorted(vocabulary)
    b.need(bool(keys),'Empty vocabulary')
    grouped=[defaultdict(Counter),defaultdict(Counter)]
    for source,label,text in rows:
        b.need(label in (0,1),'Binary label')
        grouped[label][source].update(f for f in b.features(text,arm) if f in vocabulary)
    weighted=[]
    receipts=[]
    for label,by_source in enumerate(grouped):
        totals={g:sum(c.values()) for g,c in by_source.items()}
        active=sorted(g for g,t in totals.items() if t)
        total=sum(totals.values())
        b.need(active and total>0,'Empty class feature mass')
        target=total/len(active)
        merged=defaultdict(float)
        for g in active:
            multiplier=target/totals[g]
            for k,count in sorted(by_source[g].items()):
                merged[k]+=count*multiplier
        b.need(math.isclose(math.fsum(merged.values()),total,rel_tol=1e-12,abs_tol=1e-10),
               'Class mass conservation')
        weighted.append((merged,total+len(keys)))
        receipts.append({'label':label,'retainedFeatureMass':total,'activeSources':active,
                         'zeroMassSources':sorted(set(by_source)-set(active)),
                         'targetSourceMass':target,'originalSourceMass':dict(sorted(totals.items()))})
    (negative,nt),(positive,pt)=weighted
    return {k:math.log((positive[k]+1)/pt)-math.log((negative[k]+1)/nt) for k in keys},receipts


def evaluate(rows):
    groups=sorted({r[0] for r in rows})
    folds=[]
    for group in groups:
        held=[r for r in rows if r[0]==group]
        held_text={b.normalized(r[2]) for r in held}
        pool=[r for r in rows if r[0]!=group]
        train=[r for r in pool if b.normalized(r[2]) not in held_text]
        b.need(train and not ({b.normalized(r[2]) for r in train}&held_text),'Overlap leakage')
        counts={a:b.fit(train,a) for a in FEATURE_ARMS}
        balanced={a:fit_balanced(train,a,counts[a]) for a in FEATURE_ARMS}
        scored=[]
        for i,(g,y,text) in enumerate(held):
            scores={'constant':0.0}
            for a in FEATURE_ARMS:
                scores['count:'+a]=b.predict(counts[a],text,a)
                scores['source-balanced:'+a]=b.predict(balanced[a][0],text,a)
            b.need(all(math.isfinite(v) for v in scores.values()),'Nonfinite held score')
            scored.append({'index':i,'group':g,'label':y,'textSha256':hashlib.sha256(text.encode()).hexdigest(),
                           'scores':scores})
        folds.append({'source':group,'trainingRows':len(train),'trainingSources':sorted({r[0] for r in train}),
                      'excludedNormalizedOverlap':len(pool)-len(train),'heldRows':len(held),
                      'vocabularySizes':{a:len(counts[a]) for a in FEATURE_ARMS},
                      'classMass':{a:balanced[a][1] for a in FEATURE_ARMS},
                      'rows':scored,'byArm':{a:b.auc(scored,a) for a in ARMS}})
    b.need(sum(f['heldRows'] for f in folds)==len(rows),'Held coverage')
    summary={}
    for a in ARMS:
        valid=[f['byArm'][a] for f in folds if f['byArm'][a]['auc'] is not None]
        counts={k:sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n=sum(counts.values())
        summary[a]={'definedSources':len(valid),'macroAuc':math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
                    'withinSourcePairWeightedAuc':(counts['concordant']+.5*counts['tied'])/n if n else None,
                    'comparableWithinSourcePairs':n,**counts}
    paired={}
    for a in FEATURE_ARMS:
        ds=[{'source':f['source'],'delta':f['byArm']['source-balanced:'+a]['auc']-f['byArm']['count:'+a]['auc']}
            for f in folds if f['byArm']['count:'+a]['auc'] is not None]
        paired[a]={'sources':ds,'improved':sum(v['delta']>1e-12 for v in ds),
                   'worsened':sum(v['delta']< -1e-12 for v in ds),
                   'tied':sum(abs(v['delta'])<=1e-12 for v in ds),
                   'macroDelta':math.fsum(v['delta'] for v in ds)/len(ds) if ds else None}
    return {'schema':'BFL-syntaxfable-source-balanced/1','modelFamily':'SyntaxFable',
            'corpusCommit':b.COMMIT,'trainingBlob':b.SOURCES['in_domain_train'][0],
            'trainingRows':len(rows),'sources':len(groups),'folds':folds,'summary':summary,
            'paired':paired,'tieTolerance':1e-12,'developmentRead':False,'selectedModel':None,
            'humanMemorabilityMeasured':False,
            'limitations':'Repeated exploratory source folds; equal feature mass is not equal author or sentence mass. No cross-fit ranking or model selection.'}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    args=p.parse_args()
    print(json.dumps(evaluate(b.parse(args.train_tsv.read_bytes(),b.SOURCES['in_domain_train'])),sort_keys=True,indent=2))
