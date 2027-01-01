"""Exact finite-panel Pareto fronts; no composite, refitting or selection."""
import argparse
from collections import Counter
from hashlib import sha256
from itertools import combinations
import json
import math
from pathlib import Path

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')
TOL=1e-12


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def dominates(a,b):
    return all(x>=y for x,y in zip(a,b,strict=True)) and any(x>y for x,y in zip(a,b,strict=True))


def layers(values):
    remaining=list(range(len(values)))
    result=[]
    while remaining:
        front=[i for i in remaining if not any(dominates(values[j],values[i])
                                                  for j in remaining if j!=i)]
        need(bool(front),'Dominance cycle')
        result.append(front)
        removed=set(front)
        remaining=[i for i in remaining if i not in removed]
    return result


def fixture(rows,ids,arms):
    values=[tuple(r['historicalProxies'][k] for k in PROXIES) for r in rows]
    fronts=layers(values)
    front=set(fronts[0])
    dominators=[[ids[j] for j in range(len(ids)) if dominates(values[j],values[i])]
                for i in range(len(ids))]
    # Approximate directional classification is diagnostic only, not a partial order.
    exact_pairs=tolerance_pairs=disagreements=0
    for i,j in combinations(range(len(ids)),2):
        exact=int(dominates(values[i],values[j]))-int(dominates(values[j],values[i]))
        diffs=[a-b for a,b in zip(values[i],values[j],strict=True)]
        approx=int(all(d>=-TOL for d in diffs) and any(d>TOL for d in diffs))-int(
            all(d<=TOL for d in diffs) and any(d< -TOL for d in diffs))
        exact_pairs+=bool(exact);tolerance_pairs+=bool(approx);disagreements+=exact!=approx
    tops={}
    for a in arms:
        scores=[r['scores'][a] for r in rows]
        best=max(scores)
        winners=[i for i,v in enumerate(scores) if best-v<=TOL]
        hit=sum(i in front for i in winners)
        tops[a]=dict(topIds=[ids[i] for i in winners],frontTopCount=hit,
            dominatedTopCount=len(winners)-hit,frontFraction=hit/len(winners),
            anyFront=hit>0,allFront=hit==len(winners))
    return dict(index=rows[0]['index'],layers=[[ids[i] for i in f] for f in fronts],
        dominators=dict(zip(ids,dominators,strict=True)),exactDominancePairs=exact_pairs,
        toleranceDominancePairs=tolerance_pairs,directionDisagreements=disagreements,
        uniformFrontFraction=len(front)/len(ids),tops=tops)


def aggregate(fixtures,ids,arms):
    n=len(fixtures)
    sizes=Counter(len(f['layers'][0]) for f in fixtures)
    return dict(fixtures=n,frontSizeHistogram={str(i):sizes[i] for i in range(1,11)},
        totalFrontMemberships=sum(len(f['layers'][0]) for f in fixtures),
        meanUniformFrontFraction=math.fsum(f['uniformFrontFraction'] for f in fixtures)/n,
        exactDominancePairs=sum(f['exactDominancePairs'] for f in fixtures),
        toleranceDominancePairs=sum(f['toleranceDominancePairs'] for f in fixtures),
        directionDisagreements=sum(f['directionDisagreements'] for f in fixtures),
        byGenome={g:dict(frontFixtures=sum(g in f['layers'][0] for f in fixtures),
                         dominatesBaselineFixtures={b:sum(g in f['dominators'][b] for f in fixtures)
                                                    for b in ids[:2] if b!=g},
                         dominatedByBaselineFixtures={b:sum(b in f['dominators'][g] for f in fixtures)
                                                     for b in ids[:2] if b!=g}) for g in ids},
        byArm={a:dict(topSlots=sum(len(f['tops'][a]['topIds']) for f in fixtures),
                      frontTopSlots=sum(f['tops'][a]['frontTopCount'] for f in fixtures),
                      dominatedTopSlots=sum(f['tops'][a]['dominatedTopCount'] for f in fixtures),
                      anyFrontFixtures=sum(f['tops'][a]['anyFront'] for f in fixtures),
                      allFrontFixtures=sum(f['tops'][a]['allFront'] for f in fixtures),
                      meanFrontFraction=math.fsum(f['tops'][a]['frontFraction'] for f in fixtures)/n,
                      meanUniformDifference=math.fsum(f['tops'][a]['frontFraction']-
                          f['uniformFrontFraction'] for f in fixtures)/n) for a in arms})


def evaluate(prior,tradeoffs):
    need(prior['schema']=='BFL-syntaxfable-codec-panel-scores/1' and
         prior['selectedModel'] is None and prior['humanAcceptabilityMeasured'] is False and
         prior['humanMemorabilityMeasured'] is False,'Source scope')
    ids=[r['id'] for r in prior['models']];arms=prior['arms']
    need(len(ids)==len(set(ids))==10 and len(arms)==len(set(arms))==24 and 'constant' in arms,'Roster')
    rows={}
    for r in prior['rows']:
        key=(r['genomeId'],r['bytes'],r['index'])
        need(key not in rows,'Duplicate slot')
        need(set(r['historicalProxies'])==set(PROXIES) and set(r['scores'])==set(arms) and
             r['scores']['constant']==0,'Signals')
        need(all(type(x) in (float,int) and math.isfinite(x) and 0<=x<=1
                 for x in r['historicalProxies'].values()) and
             all(type(x) in (float,int) and math.isfinite(x) for x in r['scores'].values()),'Finite signals')
        rows[key]=r
    need(set(rows)=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Slots')
    need(tradeoffs['models']==prior['models'] and tradeoffs['arms']==arms and
         tradeoffs['proxyOrder']==list(PROXIES) and tradeoffs['tieTolerance']==TOL,'Tradeoff identity')
    summary={}
    for w in (32,33):
        fixtures=[fixture([rows[g,w,i] for g in ids],ids,arms) for i in range(32)]
        result=aggregate(fixtures,ids,arms)
        categories=tradeoffs['summary'][str(w)]['allMatchedPairs']['categories']
        need(result['toleranceDominancePairs']==categories['unanimous']+
             categories['nonconflicting_with_ties'],'Historical directional counts')
        summary[str(w)]=dict(fixtures=fixtures,aggregate=result)
    return dict(models=prior['models'],arms=arms,proxyOrder=list(PROXIES),
                topTolerance=TOL,dominance='exact',summary=summary)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('scores',type=Path);p.add_argument('tradeoffs',type=Path)
    a=p.parse_args()
    s=a.scores.read_bytes();t=a.tradeoffs.read_bytes()
    ledger=json.loads((DOC/'syntaxfable-proxy-tradeoffs-hosted-v1.json').read_bytes())
    need(sha256(s).hexdigest()==ledger['scoreReportSha256'] and
         sha256(t).hexdigest()==ledger['reportSha256'],'Exact input bytes')
    result=evaluate(json.loads(s),json.loads(t))
    result.update(schema='BFL-syntaxfable-proxy-pareto-fronts/1',scoreReportSha256=sha256(s).hexdigest(),
        tradeoffReportSha256=sha256(t).hexdigest(),selectedModel=None,refitted=False,
        humanAcceptabilityMeasured=False,humanMemorabilityMeasured=False,
        limitations='Nondominated only within ten archived candidates per payload; proxy objectives are not human preferences. Top sets descriptive, no deployment or composite.')
    print(json.dumps(result,sort_keys=True,separators=(',',':')))


if __name__=='__main__':
    main()
