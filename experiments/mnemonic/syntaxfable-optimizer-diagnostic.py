"""Training-only optimizer diagnostic; no held-out performance or selection."""
import argparse
from collections import Counter
import importlib.util
import json
import math
from pathlib import Path

_spec=importlib.util.spec_from_file_location('discriminative',Path(__file__).with_name('syntaxfable-grouped-discriminative.py'))
d=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(d)
BUDGETS=(40,200)


def gradient(rows,arm,model,l2):
    counts=Counter(y for _,y,_ in rows)
    g=[l2*w for w in model['weights']]
    intercept=0.0
    for _,y,text in rows:
        x=d.vector(text,arm,model['keys'])
        error=.5/counts[y]*(d.sigmoid(d.logit(model,x))-y)
        intercept+=error
        for i,v in x:
            g[i]+=error*v
    norm=math.sqrt(math.fsum(v*v for v in g)+intercept*intercept)
    d.b.need(math.isfinite(norm),'Nonfinite training gradient')
    return {'l2Norm':norm,'intercept':intercept,
            'maxAbsoluteComponent':max([abs(intercept)]+[abs(v) for v in g])}


def inspect(rows,budgets=BUDGETS):
    d.b.need(tuple(budgets)==BUDGETS,'Fixed optimizer budgets')
    arms={}
    for arm in d.FEATURE_ARMS:
        vocab=d.b.fit(rows,arm)
        short,long=(d.fit_logistic(rows,arm,vocab,{**d.OPTIONS,'epochs':n}) for n in budgets)
        d.b.need(short['keys']==long['keys'],'Vocabulary mismatch')
        d.b.need(short['trainingObjective']==long['trainingObjective'][:budgets[0]+1],
                 'Training prefix mismatch')
        initial={'keys':short['keys'],'weights':[0.0]*len(vocab),'bias':0.0}
        initial_grad=gradient(rows,arm,initial,d.OPTIONS['l2'])
        checkpoints={}
        for steps,model in zip(budgets,(short,long)):
            grad=gradient(rows,arm,model,d.OPTIONS['l2'])
            checkpoints[str(steps)]={'objective':model['trainingObjective'][-1],
                'gradient':grad,'gradientRelativeToInitial':grad['l2Norm']/initial_grad['l2Norm'] if initial_grad['l2Norm'] else None}
        displacement=math.sqrt(math.fsum((a-b)**2 for a,b in zip(short['weights'],long['weights']))+
                               (short['bias']-long['bias'])**2)
        arms[arm]={'vocabularySize':len(vocab),'initialObjective':short['trainingObjective'][0],
                   'initialGradient':initial_grad,'checkpoints':checkpoints,
                   'objectiveTrace':long['trainingObjective'],'parameterDisplacement':displacement,
                   'prefixIdentical':True}
    return {'schema':'BFL-syntaxfable-optimizer-diagnostic/1','modelFamily':'SyntaxFable',
            'corpusCommit':d.b.COMMIT,'trainingBlob':d.b.SOURCES['in_domain_train'][0],
            'trainingRows':len(rows),'budgets':list(budgets),'optionsWithoutEpochs':{k:v for k,v in d.OPTIONS.items() if k!='epochs'},
            'arms':arms,'developmentRead':False,'heldoutScored':False,'selectedModel':None,
            'humanMemorabilityMeasured':False,
            'limitations':'Full training partition only; gradient and objective are optimization diagnostics, not generalization, convergence certification or model selection.'}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    args=p.parse_args()
    print(json.dumps(inspect(d.b.parse(args.train_tsv.read_bytes(),d.b.SOURCES['in_domain_train'])),sort_keys=True,indent=2))
