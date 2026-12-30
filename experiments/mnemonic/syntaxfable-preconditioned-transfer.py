"""Matched source-group transfer after safeguarded optimization; training file only."""
import argparse
import hashlib
import importlib.util
import json
import math
from pathlib import Path

_spec=importlib.util.spec_from_file_location('optimizer',Path(__file__).with_name('syntaxfable-preconditioned-optimizer.py'))
o=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(o)
d=o.d
b=d.b
FEATURE_ARMS=d.FEATURE_ARMS
METHODS=('count','fixed40','preconditioned')
ARMS=tuple(f'{method}:{arm}' for arm in FEATURE_ARMS for method in METHODS)+('constant',)


def predict(result,text,arm):
    theta=result['theta']
    return theta[-1]+sum(theta[i]*v for i,v in d.vector(text,arm,result['keys']))


def evaluate(rows):
    groups=sorted({r[0] for r in rows})
    folds=[]
    for group in groups:
        held=[r for r in rows if r[0]==group]
        held_text={b.normalized(r[2]) for r in held}
        pool=[r for r in rows if r[0]!=group]
        train=[r for r in pool if b.normalized(r[2]) not in held_text]
        b.need(not ({b.normalized(r[2]) for r in train}&held_text),'Overlap leakage')
        counts={a:b.fit(train,a) for a in FEATURE_ARMS}
        fixed={a:d.fit_logistic(train,a,counts[a]) for a in FEATURE_ARMS}
        scaled={a:o.fit(train,a) for a in FEATURE_ARMS}
        for a in FEATURE_ARMS:
            b.need(fixed[a]['keys']==scaled[a]['keys'] and set(fixed[a]['keys'])==set(counts[a]),
                   'Matched vocabulary')
            b.need(abs(fixed[a]['trainingObjective'][0]-scaled[a]['trace'][0]['objective'])<=1e-12,
                   'Matched initial objective')
        scored=[]
        for i,(g,y,text) in enumerate(held):
            scores={'constant':0.0}
            for a in FEATURE_ARMS:
                scores['count:'+a]=b.predict(counts[a],text,a)
                scores['fixed40:'+a]=d.predict(fixed[a],text,a)
                scores['preconditioned:'+a]=predict(scaled[a],text,a)
            b.need(all(math.isfinite(v) for v in scores.values()),'Nonfinite held score')
            scored.append({'index':i,'group':g,'label':y,'textSha256':hashlib.sha256(text.encode()).hexdigest(),
                           'scores':scores})
        folds.append({'source':group,'trainingRows':len(train),'trainingSources':sorted({r[0] for r in train}),
                      'excludedNormalizedOverlap':len(pool)-len(train),'heldRows':len(held),
                      'vocabularySizes':{a:len(counts[a]) for a in FEATURE_ARMS},
                      'fixedObjectives':{a:fixed[a]['trainingObjective'] for a in FEATURE_ARMS},
                      'preconditioned':{a:{'status':scaled[a]['status'],'trace':scaled[a]['trace']} for a in FEATURE_ARMS},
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
        paired[a]={}
        for control in ('count','fixed40'):
            ds=[{'source':f['source'],'delta':f['byArm']['preconditioned:'+a]['auc']-f['byArm'][control+':'+a]['auc']}
                for f in folds if f['byArm'][control+':'+a]['auc'] is not None]
            paired[a][control]={'sources':ds,'improved':sum(v['delta']>1e-12 for v in ds),
                                'worsened':sum(v['delta']< -1e-12 for v in ds),
                                'tied':sum(abs(v['delta'])<=1e-12 for v in ds),
                                'macroDelta':math.fsum(v['delta'] for v in ds)/len(ds) if ds else None}
    return {'schema':'BFL-syntaxfable-preconditioned-transfer/1','modelFamily':'SyntaxFable',
            'corpusCommit':b.COMMIT,'trainingBlob':b.SOURCES['in_domain_train'][0],
            'trainingRows':len(rows),'sources':len(groups),
            'options':{'fixed':d.OPTIONS,'preconditioned':{'l2':o.L2,'budget':o.BUDGET,
                       'gradientTolerance':o.TOLERANCE,'armijo':o.ARMIJO,'maxBacktracks':o.MAX_BACKTRACKS}},
            'folds':folds,'summary':summary,'paired':paired,'tieTolerance':1e-12,
            'developmentRead':False,'selectedModel':None,'humanMemorabilityMeasured':False,
            'limitations':'Repeated exploratory source folds, not independent confirmation. Matched logistic objectives and vocabularies; differing optimization budgets. No cross-fit pooled ranking or model selection.'}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    args=p.parse_args()
    print(json.dumps(evaluate(b.parse(args.train_tsv.read_bytes(),b.SOURCES['in_domain_train'])),sort_keys=True,indent=2))
