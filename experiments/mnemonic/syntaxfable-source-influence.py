"""Audit hosted SyntaxFable scores and describe sensitivity to source omission.

Omission is from the aggregation only, not a refit or a confidence interval.
"""
import argparse
from collections import Counter
import hashlib
import itertools
import json
import math
from pathlib import Path
import re

TOL = 1e-12
COUNTS = ('n','positive','negative','concordant','discordant','tied')


def need(ok, message):
    if not ok:
        raise ValueError(message)


def close(a,b):
    return a is None and b is None or (
        type(a) in (int,float) and type(b) in (int,float) and
        math.isfinite(a) and math.isfinite(b) and abs(a-b)<=TOL)


def verify(report):
    need(report['modelFamily']=='SyntaxFable' and report['tieTolerance']==TOL and
         report['developmentRead'] is False and report['selectedModel'] is None and
         report['humanMemorabilityMeasured'] is False,'Unexpected scope')
    arms=sorted(report['summary'])
    need('constant' in arms,'Missing constant')
    folds=report['folds']
    need(len(folds)==report['sources'] and len({f['source'] for f in folds})==len(folds),
         'Source coverage')
    need(sum(f['heldRows'] for f in folds)==report['trainingRows'],'Held coverage')
    pair_checks=0
    for f in folds:
        rows=f['rows']
        need(len(rows)==f['heldRows'] and f['source'] not in f['trainingSources'],'Fold isolation')
        need(set(f['byArm'])==set(arms),'Fold arms')
        for i,r in enumerate(rows):
            need(type(r['index']) is int and r['index']==i and r['group']==f['source'] and
                 type(r['label']) is int and r['label'] in (0,1),'Row identity')
            need(isinstance(r['textSha256'],str) and re.fullmatch('[0-9a-f]{64}',r['textSha256']),
                 'Row hash')
            need(set(r['scores'])==set(arms) and all(type(x) in (int,float) and math.isfinite(x)
                 for x in r['scores'].values()) and r['scores']['constant']==0,'Score vector')
        for a in arms:
            pos=[r['scores'][a] for r in rows if r['label']==1]
            neg=[r['scores'][a] for r in rows if r['label']==0]
            c=d=t=0
            for x in pos:
                for y in neg:
                    gap=x-y
                    if gap>TOL: c+=1
                    elif gap< -TOL: d+=1
                    else: t+=1
            n=len(pos)*len(neg)
            computed=dict(n=len(rows),positive=len(pos),negative=len(neg),
                          concordant=c,discordant=d,tied=t)
            recorded=f['byArm'][a]
            need(all(type(recorded[k]) is int and recorded[k]==v for k,v in computed.items()),
                 f"Count mismatch {f['source']} {a}")
            need(close((c+.5*t)/n if n else None,recorded['auc']),'Fold AUROC')
            pair_checks+=n
    for a in arms:
        valid=[f['byArm'][a] for f in folds if f['byArm'][a]['auc'] is not None]
        counts={k:sum(v[k] for v in valid) for k in COUNTS[3:]}
        n=sum(counts.values())
        s=report['summary'][a]
        for k,v in {**counts,'definedSources':len(valid),'comparableWithinSourcePairs':n}.items():
            need(type(s[k]) is int and s[k]==v,'Summary count')
        need(close(math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,s['macroAuc']),
             'Macro AUROC')
        need(close((counts['concordant']+.5*counts['tied'])/n if n else None,
                   s['withinSourcePairWeightedAuc']),'Pair-weighted AUROC')
    paired_checks=0
    for a,controls in report['paired'].items():
        need(a in arms,'Paired arm')
        for b,r in controls.items():
            need(b in arms,'Paired control')
            ds=[{'source':f['source'],'delta':f['byArm'][a]['auc']-f['byArm'][b]['auc']}
                for f in folds if f['byArm'][a]['auc'] is not None and f['byArm'][b]['auc'] is not None]
            need(len(ds)==len(r['sources']),'Paired length')
            for x,y in zip(ds,r['sources'],strict=True):
                need(x['source']==y['source'] and close(x['delta'],y['delta']),'Paired source')
            for k,v in dict(improved=sum(x['delta']>TOL for x in ds),
                            worsened=sum(x['delta']< -TOL for x in ds),
                            tied=sum(abs(x['delta'])<=TOL for x in ds)).items():
                need(type(r[k]) is int and r[k]==v,'Paired count')
            need(close(math.fsum(x['delta'] for x in ds)/len(ds) if ds else None,r['macroDelta']),
                 'Paired mean')
            paired_checks+=1
    return dict(foldArmChecks=len(folds)*len(arms),pairComparisons=pair_checks,
                pairedSummaryChecks=paired_checks)


def fold_digest(report,arms=None):
    arms=set(arms if arms is not None else report['summary'])
    need(arms<=set(report['summary']),'Missing prior arms')
    projection=[{'source':f['source'],'byArm':{
        a:{k:v[k] for k in COUNTS} for a,v in f['byArm'].items() if a in arms}}
        for f in report['folds']]
    return hashlib.sha256(json.dumps(projection,sort_keys=True,separators=(',',':')).encode()).hexdigest()


def sensitivity(report):
    """Use a common complete-source set; keep undefined sources explicit."""
    arms=sorted(report['summary'])
    folds=report['folds']
    complete=[f for f in folds if all(f['byArm'][a]['auc'] is not None for a in arms)]
    need(len(complete)>=2,'Need two complete sources')
    excluded=[f['source'] for f in folds if f not in complete]
    n=len(complete)
    values={a:[f['byArm'][a]['auc'] for f in complete] for a in arms}
    pair_counts=[f['byArm']['constant']['tied'] for f in complete]
    total=sum(pair_counts)
    need(total>0,'No pairs')
    for f,count in zip(complete,pair_counts,strict=True):
        need(all(sum(f['byArm'][a][k] for k in COUNTS[3:])==count for a in arms),'Pair denominators')
    omitted=[]
    for i,f in enumerate(complete):
        macro={a:math.fsum(v for j,v in enumerate(values[a]) if j!=i)/(n-1) for a in arms}
        weighted={}
        for a in arms:
            cs=[x['byArm'][a] for j,x in enumerate(complete) if j!=i]
            weighted[a]=(sum(x['concordant'] for x in cs)+.5*sum(x['tied'] for x in cs))/(total-pair_counts[i])
        winners=[a for a,v in macro.items() if max(macro.values())-v<=TOL]
        weighted_winners=[a for a,v in weighted.items() if max(weighted.values())-v<=TOL]
        omitted.append(dict(source=f['source'],removedPairs=pair_counts[i],macro=macro,
                            pairWeighted=weighted,macroWinners=winners,pairWeightedWinners=weighted_winners))
    contrasts=[]
    for a,b in itertools.combinations(arms,2):
        full=math.fsum(x-y for x,y in zip(values[a],values[b],strict=True))/n
        ds=[{'source':r['source'],'delta':r['macro'][a]-r['macro'][b]} for r in omitted]
        contrasts.append(dict(arm=a,control=b,fullMacroDelta=full,
                              minOmittedDelta=min(x['delta'] for x in ds),
                              maxOmittedDelta=max(x['delta'] for x in ds),
                              positive=sum(x['delta']>TOL for x in ds),
                              negative=sum(x['delta']< -TOL for x in ds),
                              tied=sum(abs(x['delta'])<=TOL for x in ds),omissions=ds))
    return dict(completeSources=[f['source'] for f in complete],excludedSources=excluded,
                pairMass=[dict(source=f['source'],pairs=k,fraction=k/total)
                          for f,k in zip(complete,pair_counts,strict=True)],
                omissions=omitted,contrasts=contrasts,
                macroWinnerCounts=dict(Counter(a for r in omitted for a in r['macroWinners'])),
                pairWeightedWinnerCounts=dict(Counter(a for r in omitted for a in r['pairWeightedWinners'])),
                limitations='Aggregation sensitivity only; no refitting, independent test, sampling interval or statistical significance.')


def verify_receipt(report, result, prior):
    need(fold_digest(report,prior['summary'])==prior['foldIntegerCountsSha256'],'Prior fold digest')
    need(report['parserFeatureSha256']==prior['parserFeatureSha256'],'Prior parser feature digest')
    if 'coarseFeatureSha256' in prior:
        need(report['coarseFeatureSha256']==prior['coarseFeatureSha256'],'Coarse feature digest')
    for a,s in prior['summary'].items():
        for k,v in s.items():
            actual=report['summary'][a][k]
            need(actual==v if type(v) is int else close(actual,v),'Prior summary')
    if 'sourceOmission' not in prior:
        return
    expected=prior['sourceOmission']
    for k in ('macroWinnerCounts','pairWeightedWinnerCounts'):
        need(result[k]==expected[k],'Omission winner counts')
    for e in expected['contrasts']:
        candidates=[x for x in result['contrasts'] if {x['arm'],x['control']}=={e['arm'],e['control']}]
        need(len(candidates)==1,'Omission contrast missing')
        x=candidates[0]
        if x['arm']!=e['arm']:
            x={**x,'fullMacroDelta':-x['fullMacroDelta'],
               'minOmittedDelta':-x['maxOmittedDelta'],'maxOmittedDelta':-x['minOmittedDelta'],
               'positive':x['negative'],'negative':x['positive']}
        for k in ('fullMacroDelta','minOmittedDelta','maxOmittedDelta'):
            need(close(x[k],e[k]),'Omission delta')
        for k in ('positive','negative','tied'):
            need(x[k]==e[k],'Omission signs')
    largest=sorted(result['pairMass'],key=lambda x:-x['pairs'])[:len(expected['pairMassTopThree'])]
    need([{k:x[k] for k in ('source','pairs')} for x in largest]==expected['pairMassTopThree'],
         'Pair concentration')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report',type=Path)
    parser.add_argument('--prior',type=Path)
    args=parser.parse_args()
    raw=args.report.read_bytes()
    report=json.loads(raw)
    audit=verify(report)
    result=sensitivity(report)
    if args.prior:
        prior=json.loads(args.prior.read_bytes())
        verify_receipt(report,result,prior)
        audit['priorFoldDigestMatched']=True
        audit['priorSummaryMatched']=True
        audit['priorSensitivityMatched']='sourceOmission' in prior
    print(json.dumps(dict(schema='BFL-syntaxfable-source-influence/1',
                          reportSha256=hashlib.sha256(raw).hexdigest(),
                          foldIntegerCountsSha256=fold_digest(report),audit=audit,
                          **result),sort_keys=True,indent=2))


if __name__=='__main__':
    main()
