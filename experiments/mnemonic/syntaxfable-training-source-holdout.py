"""Fixed train-only source-group stress test of the SyntaxFable count baselines."""
import argparse
import hashlib
import importlib.util
import json
import math
from pathlib import Path

_spec=importlib.util.spec_from_file_location('baseline',Path(__file__).with_name('syntaxfable-acceptability-baseline.py'))
b=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(b)


def evaluate(rows):
    groups=sorted({r[0] for r in rows})
    folds=[]
    for group in groups:
        held=[r for r in rows if r[0]==group]
        held_text={b.normalized(r[2]) for r in held}
        pool=[r for r in rows if r[0]!=group]
        train=[r for r in pool if b.normalized(r[2]) not in held_text]
        b.need(train and {r[1] for r in train}=={0,1},'Training labels')
        b.need(not ({b.normalized(r[2]) for r in train}&held_text),'Normalized overlap')
        models={a:b.fit(train,a) for a in b.ARMS}
        scored=[{'index':i,'group':g,'label':y,'textSha256':hashlib.sha256(text.encode()).hexdigest(),
                 'scores':{**{a:b.predict(models[a],text,a) for a in b.ARMS},'constant':0}}
                for i,(g,y,text) in enumerate(held)]
        folds.append({'source':group,'trainingRows':len(train),'trainingSources':sorted({r[0] for r in train}),
                      'excludedNormalizedOverlap':len(pool)-len(train),
                      'heldRows':len(held),'vocabularySizes':{a:len(m) for a,m in models.items()},
                      'rows':scored,'byArm':{a:b.auc(scored,a) for a in (*b.ARMS,'constant')}})
    b.need(sum(f['heldRows'] for f in folds)==len(rows),'Held coverage')
    summary={}
    for a in (*b.ARMS,'constant'):
        valid=[f['byArm'][a] for f in folds if f['byArm'][a]['auc'] is not None]
        counts={k:sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n=sum(counts.values())
        summary[a]={'definedSources':len(valid),'macroAuc':math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
                    'withinSourcePairWeightedAuc':(counts['concordant']+.5*counts['tied'])/n if n else None,
                    'comparableWithinSourcePairs':n,**counts}
    return {'schema':'BFL-syntaxfable-training-source-holdout/1','modelFamily':'SyntaxFable',
            'corpusCommit':b.COMMIT,'trainingBlob':b.SOURCES['in_domain_train'][0],
            'trainingRows':len(rows),'sources':len(groups),'folds':folds,'summary':summary,
            'tieTolerance':1e-12,'selectedModel':None,'developmentRead':False,'humanMemorabilityMeasured':False,
            'limitations':'Train-only source holdouts; overlapping fits, normalized exact duplicate exclusion only. No cross-fit pooled ranking, development tuning or promotion.'}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    args=p.parse_args()
    raw=args.train_tsv.read_bytes()
    print(json.dumps(evaluate(b.parse(raw,b.SOURCES['in_domain_train'])),sort_keys=True,indent=2))
