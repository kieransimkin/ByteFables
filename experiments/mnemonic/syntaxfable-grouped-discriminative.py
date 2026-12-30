"""Train-only matched discriminative comparison; no CoLA development access."""
import argparse
from collections import Counter
import hashlib
import importlib.util
import json
import math
from pathlib import Path

_spec=importlib.util.spec_from_file_location('baseline',Path(__file__).with_name('syntaxfable-acceptability-baseline.py'))
b=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(b)

FEATURE_ARMS=('lexical-bigram','combined')
ARMS=tuple(f'{method}:{arm}' for arm in FEATURE_ARMS for method in ('count','logistic'))+('constant',)
OPTIONS={'epochs':40,'learningRate':2.0,'l2':.002,'classBalanced':True,'normalization':'l2-feature-count'}


def vector(text,arm,keys):
    counts=Counter(keys[f] for f in b.features(text,arm) if f in keys)
    norm=math.sqrt(sum(v*v for v in counts.values()))
    return tuple((i,v/norm) for i,v in sorted(counts.items())) if norm else ()


def logit(model,x):
    return model['bias']+sum(model['weights'][i]*v for i,v in x)


def sigmoid(z):
    return 1/(1+math.exp(-z)) if z>=0 else math.exp(z)/(1+math.exp(z))


def fit_logistic(rows,arm,vocabulary,options=OPTIONS):
    b.need(set(options)==set(OPTIONS) and options['classBalanced'] is True
           and options['normalization']=='l2-feature-count','Invalid options')
    epochs,rate,l2=options['epochs'],options['learningRate'],options['l2']
    b.need(type(epochs) is int and 1<=epochs<=200 and 0<rate<=2 and 0<l2<=1,'Invalid fit bounds')
    keys={k:i for i,k in enumerate(sorted(vocabulary))}
    b.need(bool(keys),'Empty vocabulary')
    counts=Counter(y for _,y,_ in rows)
    b.need(set(counts)=={0,1},'Both training labels required')
    data=[(vector(text,arm,keys),y,.5/counts[y]) for _,y,text in rows]
    weights=[0.0]*len(keys)
    bias=0.0

    def objective():
        total=0.0
        for x,y,mass in data:
            z=bias+sum(weights[i]*v for i,v in x)
            total+=mass*(max(z,0)-y*z+math.log1p(math.exp(-abs(z))))
        return total+.5*l2*sum(w*w for w in weights)

    losses=[objective()]
    for _ in range(epochs):
        grad=[l2*w for w in weights]
        intercept=0.0
        for x,y,mass in data:
            z=bias+sum(weights[i]*v for i,v in x)
            error=mass*(sigmoid(z)-y)
            intercept+=error
            for i,v in x:
                grad[i]+=error*v
        weights=[w-rate*g for w,g in zip(weights,grad)]
        bias-=rate*intercept
        loss=objective()
        b.need(math.isfinite(loss) and loss<=losses[-1]+1e-12,'Nonmonotone training objective')
        losses.append(loss)
    b.need(math.isfinite(bias) and all(math.isfinite(w) for w in weights),'Nonfinite fitted model')
    return {'keys':keys,'weights':weights,'bias':bias,'trainingObjective':losses}


def predict(model,text,arm):
    return logit(model,vector(text,arm,model['keys']))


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
        models={a:fit_logistic(train,a,counts[a]) for a in FEATURE_ARMS}
        scored=[]
        for i,(g,y,text) in enumerate(held):
            scores={'constant':0.0}
            for a in FEATURE_ARMS:
                scores['count:'+a]=b.predict(counts[a],text,a)
                scores['logistic:'+a]=predict(models[a],text,a)
            scored.append({'index':i,'group':g,'label':y,'textSha256':hashlib.sha256(text.encode()).hexdigest(),
                           'scores':scores})
        folds.append({'source':group,'trainingRows':len(train),'trainingSources':sorted({r[0] for r in train}),
                      'excludedNormalizedOverlap':len(pool)-len(train),'heldRows':len(held),
                      'vocabularySizes':{a:len(counts[a]) for a in FEATURE_ARMS},
                      'trainingObjectives':{a:models[a]['trainingObjective'] for a in FEATURE_ARMS},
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
        ds=[{'source':f['source'],'delta':f['byArm']['logistic:'+a]['auc']-f['byArm']['count:'+a]['auc']}
            for f in folds if f['byArm']['count:'+a]['auc'] is not None]
        paired[a]={'sources':ds,'improved':sum(d['delta']>1e-12 for d in ds),
                   'worsened':sum(d['delta']< -1e-12 for d in ds),
                   'tied':sum(abs(d['delta'])<=1e-12 for d in ds),
                   'macroDelta':math.fsum(d['delta'] for d in ds)/len(ds) if ds else None}
    return {'schema':'BFL-syntaxfable-grouped-discriminative/1','modelFamily':'SyntaxFable',
            'corpusCommit':b.COMMIT,'trainingBlob':b.SOURCES['in_domain_train'][0],
            'trainingRows':len(rows),'sources':len(groups),'options':OPTIONS,'folds':folds,'summary':summary,
            'paired':paired,'tieTolerance':1e-12,'selectedModel':None,'developmentRead':False,
            'humanMemorabilityMeasured':False,
            'limitations':'Fixed exploratory optimizer budget; not convergence proof. Matched vocabulary and folds but different normalization/loss. No cross-fit pooled ranking, development tuning or promotion.'}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    args=p.parse_args()
    print(json.dumps(evaluate(b.parse(args.train_tsv.read_bytes(),b.SOURCES['in_domain_train'])),sort_keys=True,indent=2))
