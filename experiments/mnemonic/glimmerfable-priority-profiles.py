"""Explore fixed priority orders over archived public encodings, not a production selector."""
import argparse
from fractions import Fraction
from hashlib import sha256
from itertools import permutations
import json
import math
from pathlib import Path

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')
OBJECTIVES=PROXIES+('compactness',)
ORDERS=tuple(permutations(range(4)))


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def front(values):
    return [i for i,x in enumerate(values) if not any(
        all(a>=b for a,b in zip(y,x,strict=True)) and
        any(a>b for a,b in zip(y,x,strict=True)) for y in values)]


def preference(values,order):
    candidates=list(range(len(values)))
    for k in order:
        best=max(values[i][k] for i in candidates)
        candidates=[i for i in candidates if values[i][k]==best]
    return candidates


def fixture(rows,ids):
    values=[tuple(r['historicalProxies'][p] for p in PROXIES)+(-r['words'],) for r in rows]
    f3=front([v[:3] for v in values]);f4=front(values)
    records={}
    for order in ORDERS:
        winners=preference(values,order)
        need(set(winners)<=set(f4),'Dominated priority winner')
        # Full lexicographic ties have identical four-objective vectors.
        v=values[winners[0]]
        need(all(values[i]==v for i in winners),'Inconsistent tied objectives')
        key='/'.join(OBJECTIVES[k] for k in order)
        records[key]=dict(ids=[ids[i] for i in winners],
                          objectives=dict(zip(PROXIES,v[:3],strict=True)),words=-v[3])
    return dict(index=rows[0]['index'],front3=[ids[i] for i in f3],front4=[ids[i] for i in f4],
                profiles=records,distinctWinnerIds=[g for g in ids if any(
                    g in r['ids'] for r in records.values())])


def aggregate(fixtures,ids):
    n=len(fixtures)
    keys=list(fixtures[0]['profiles'])
    result={}
    for key in keys:
        chosen=[f['profiles'][key] for f in fixtures]
        result[key]=dict(meanObjectives={p:math.fsum(r['objectives'][p] for r in chosen)/n
                                         for p in PROXIES},
                         meanWords=math.fsum(r['words'] for r in chosen)/n,
                         tieFixtures=sum(len(r['ids'])>1 for r in chosen),
                         memberships={g:sum(g in r['ids'] for r in chosen) for g in ids})
    first={}
    for objective in OBJECTIVES:
        records=[v for k,v in result.items() if k.split('/')[0]==objective]
        first[objective]=dict(meanObjectives={p:math.fsum(r['meanObjectives'][p] for r in records)/len(records)
                                             for p in PROXIES},
                              meanWords=math.fsum(r['meanWords'] for r in records)/len(records))
    return dict(fixtures=n,front3Memberships=sum(len(f['front3']) for f in fixtures),
                front4Memberships=sum(len(f['front4']) for f in fixtures),
                distinctWinnerMemberships=sum(len(f['distinctWinnerIds']) for f in fixtures),
                meanDistinctWinners=math.fsum(len(f['distinctWinnerIds']) for f in fixtures)/n,
                maxDistinctWinners=max(len(f['distinctWinnerIds']) for f in fixtures),
                profiles=result,firstObjective=first)


def evaluate(scores,pareto):
    need(scores['schema']=='BFL-syntaxfable-codec-panel-scores/1' and
         scores['selectedModel'] is None and scores['humanAcceptabilityMeasured'] is False and
         scores['humanMemorabilityMeasured'] is False,'Source scope')
    models=scores['models'];ids=[m['id'] for m in models]
    need(len(ids)==len(set(ids))==10 and models==pareto['models'] and
         [m['family'] for m in models]==['NubFable']*2+['GlimmerFable']*8,'Frozen roster')
    need(pareto['proxyOrder']==list(PROXIES) and pareto['dominance']=='exact' and
         pareto['selectedModel'] is None,'Pareto source')
    byslot={}
    for r in scores['rows']:
        key=(r['genomeId'],r['bytes'],r['index'])
        need(key not in byslot,'Duplicate slot')
        need(type(r['words']) is int and r['words']>0 and set(r['historicalProxies'])==set(PROXIES)
             and all(type(v) in (float,int) and math.isfinite(v) and 0<=v<=1
                     for v in r['historicalProxies'].values()),'Objective values')
        byslot[key]=r
    need(set(byslot)=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Slots')
    summary={}
    for w in (32,33):
        summary[str(w)]={}
        for label,pool in [('all',ids),('glimmer',ids[2:])]:
            fs=[fixture([byslot[g,w,i] for g in pool],pool) for i in range(32)]
            if label=='all':
                for f,old in zip(fs,pareto['summary'][str(w)]['fixtures'],strict=True):
                    need(f['index']==old['index'] and f['front3']==old['layers'][0],'Historical front')
            summary[str(w)][label]=dict(ids=pool,fixtures=fs,aggregate=aggregate(fs,pool))
    return dict(models=models,objectives=list(OBJECTIVES),
                directions=['maximize','maximize','maximize','minimize_words'],
                priorityOrders=[[OBJECTIVES[k] for k in o] for o in ORDERS],summary=summary)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('scores',type=Path);p.add_argument('pareto',type=Path)
    a=p.parse_args()
    s=a.scores.read_bytes();r=a.pareto.read_bytes()
    ledger=json.loads((DOC/'syntaxfable-proxy-pareto-fronts-hosted-v1.json').read_bytes())
    sh=lambda x:sha256(x).hexdigest()
    need(sh(s)==ledger['scoreReportSha256'] and sh(r)==ledger['reportSha256'],'Exact inputs')
    result=evaluate(json.loads(s),json.loads(r))
    result.update(schema='BFL-glimmerfable-priority-profiles/1',scoreReportSha256=sh(s),
        paretoReportSha256=sh(r),selectedModel=None,refitted=False,
        humanAcceptabilityMeasured=False,humanMemorabilityMeasured=False,
        limitations='Finite public-panel lexicographic profiles, not production encoder selection, human utility or evidence of memorability.')
    print(json.dumps(result,sort_keys=True,separators=(',',':')))


if __name__=='__main__':
    main()
