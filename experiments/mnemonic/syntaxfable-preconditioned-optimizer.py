"""Training-only diagonal preconditioned logistic optimization, with safeguarded descent."""
import argparse
from collections import Counter
import importlib.util
import json
import math
from pathlib import Path

_spec=importlib.util.spec_from_file_location('discriminative',Path(__file__).with_name('syntaxfable-grouped-discriminative.py'))
d=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(d)
L2=d.OPTIONS['l2']
BUDGET=200
TOLERANCE=1e-5
ARMIJO=1e-4
MAX_BACKTRACKS=30


def prepare(rows,arm,vocabulary):
    keys={k:i for i,k in enumerate(sorted(vocabulary))}
    counts=Counter(y for _,y,_ in rows)
    d.b.need(keys and set(counts)=={0,1},'Training vocabulary and binary labels')
    data=[(d.vector(text,arm,keys),y,.5/counts[y]) for _,y,text in rows]
    # Diagonal upper bounds on coordinate curvature, not a global Hessian bound.
    diag=[L2]*len(keys)+[.25]
    for x,_,mass in data:
        for i,v in x:
            diag[i]+=.25*mass*v*v
    return keys,data,diag


def evaluate(data,theta,with_gradient=True):
    bias=theta[-1]
    weights=theta[:-1]
    loss=.5*L2*sum(w*w for w in weights)
    gradient=[L2*w for w in weights]+[0.0] if with_gradient else None
    for x,y,mass in data:
        z=bias+sum(theta[i]*v for i,v in x)
        loss+=mass*(max(z,0)-y*z+math.log1p(math.exp(-abs(z))))
        if with_gradient:
            error=mass*(d.sigmoid(z)-y)
            gradient[-1]+=error
            for i,v in x:
                gradient[i]+=error*v
    d.b.need(math.isfinite(loss) and (gradient is None or all(math.isfinite(g) for g in gradient)),
             'Nonfinite objective or gradient')
    return loss,gradient


def norm(g):
    return math.sqrt(math.fsum(x*x for x in g))


def fit(rows,arm,budget=BUDGET):
    d.b.need(type(budget) is int and 1<=budget<=BUDGET,'Invalid optimizer budget')
    keys,data,diag=prepare(rows,arm,d.b.fit(rows,arm))
    theta=[0.0]*len(diag)
    loss,g=evaluate(data,theta)
    gradient_calls=1
    loss_calls=1
    trace=[{'step':0,'objective':loss,'gradientNorm':norm(g),'stepScale':None,
            'backtracks':0,'gradientCalls':gradient_calls,'objectiveCalls':loss_calls}]
    status='budget-exhausted'
    for step in range(1,budget+1):
        if norm(g)<=TOLERANCE:
            status='gradient-tolerance'
            break
        direction=[-v/c for v,c in zip(g,diag)]
        slope=math.fsum(v*p for v,p in zip(g,direction))
        d.b.need(math.isfinite(slope) and slope<0,'Invalid descent direction')
        alpha=1.0
        accepted=False
        for backtracks in range(MAX_BACKTRACKS+1):
            trial=[v+alpha*p for v,p in zip(theta,direction)]
            trial_loss,_=evaluate(data,trial,False)
            loss_calls+=1
            if trial_loss<=loss+ARMIJO*alpha*slope:
                accepted=True
                break
            alpha*=.5
        d.b.need(accepted,'Armijo line search exhausted')
        theta=trial
        previous=loss
        loss,g=evaluate(data,theta)
        gradient_calls+=1
        loss_calls+=1
        d.b.need(loss<=previous+1e-12 and abs(loss-trial_loss)<=1e-12,'Accepted objective mismatch')
        trace.append({'step':step,'objective':loss,'gradientNorm':norm(g),'stepScale':alpha,
                      'backtracks':backtracks,'gradientCalls':gradient_calls,'objectiveCalls':loss_calls})
    if norm(g)<=TOLERANCE:
        status='gradient-tolerance'
    return {'keys':keys,'theta':theta,'trace':trace,'status':status}


def inspect(rows):
    arms={}
    for arm in d.FEATURE_ARMS:
        result=fit(rows,arm)
        trace=result['trace']
        arms[arm]={'vocabularySize':len(result['keys']),'status':result['status'],
                   'acceptedSteps':len(trace)-1,'initial':trace[0],'final':trace[-1],
                   'checkpoints':{str(k):trace[k] for k in (40,200) if k<len(trace)},
                   'trace':trace}
    return {'schema':'BFL-syntaxfable-preconditioned-optimizer/1','modelFamily':'SyntaxFable',
            'corpusCommit':d.b.COMMIT,'trainingBlob':d.b.SOURCES['in_domain_train'][0],
            'trainingRows':len(rows),'options':{'l2':L2,'budget':BUDGET,'gradientTolerance':TOLERANCE,
              'armijo':ARMIJO,'maxBacktracks':MAX_BACKTRACKS,'classBalanced':True},
            'arms':arms,'developmentRead':False,'heldoutScored':False,'selectedModel':None,
            'humanMemorabilityMeasured':False,
            'limitations':'Training-only descent diagnostic; diagonal is not a matrix curvature bound; line search safeguards descent. Objective/gradient call counts are not runtime measurements.'}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    args=p.parse_args()
    print(json.dumps(inspect(d.b.parse(args.train_tsv.read_bytes(),d.b.SOURCES['in_domain_train'])),sort_keys=True,indent=2))
