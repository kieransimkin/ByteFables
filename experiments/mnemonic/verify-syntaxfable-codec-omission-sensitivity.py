"""Audit the fixed omission diagnostic using independent pair and rank arithmetic."""
import argparse
from collections import Counter
from hashlib import sha256
from itertools import combinations
import json
import math
from pathlib import Path

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
TOL=1e-12
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')


def need(ok,message):
    if not ok:
        raise ValueError(message)


def midranks(x):
    count=Counter(x)
    rank={}
    before=0
    for v,n in sorted(count.items()):
        rank[v]=2*before+n+1-len(x)-1
        before+=n
    return [rank[v] for v in x]


def association(x,y):
    a,b=midranks(x),midranks(y)
    d=sum(v*v for v in a)*sum(v*v for v in b)
    return sum(v*w for v,w in zip(a,b,strict=True))/math.sqrt(d) if d else None


def close(actual,expected):
    if expected is None:
        need(actual is None,'Undefined rank')
    else:
        need(type(actual) in (int,float) and math.isfinite(actual) and
             abs(actual-expected)<=TOL,'Metric mismatch')


def pair_matrix(pairs):
    c=Counter()
    def label(x,y):
        return 1+int(x-y>TOL)-int(y-x>TOL)
    for x,y,u,v in pairs:
        c[label(x,y),label(u,v)]+=1
    matrix=[[c[i,j] for j in range(3)] for i in range(3)]
    return dict(matrix=matrix,pairs=sum(c.values()),
        unchanged=c[0,0]+c[1,1]+c[2,2],reversedStrict=c[0,2]+c[2,0],
        strictToTie=c[0,1]+c[2,1],tieToStrict=c[1,0]+c[1,2])


def audit(report,contrib,prior):
    need(report['schema']=='BFL-syntaxfable-codec-omission-sensitivity/1' and
         report['selectedModel'] is None and report['refitted'] is False and
         report['humanAcceptabilityMeasured'] is False and
         report['humanMemorabilityMeasured'] is False,'Scope')
    need(report['outcomeOrder']==['lower','tied','higher'] and report['tieTolerance']==TOL,
         'Outcome order')
    ids=[v['id'] for v in prior['models']]
    arms=[a for a in prior['arms'] if a!='constant']
    need(report['models']==prior['models'] and report['arms']==arms and
         contrib['models']==prior['models'] and contrib['arms']==arms,'Roster')
    sources={(r['genomeId'],r['bytes'],r['index']):r for r in prior['rows']}
    byslot={(r['genomeId'],r['bytes'],r['index']):r for r in contrib['rows']}
    expected={(g,w,i) for g in ids for w in (32,33) for i in range(32)}
    need(len(sources)==len(byslot)==len(prior['rows'])==len(contrib['rows'])==640 and
         set(sources)==set(byslot)==expected,'Slot coverage')
    for k,r in byslot.items():
        need(r['textSha256']==sources[k]['textSha256'] and
             all(r['support'][a]['replayScore']==sources[k]['scores'][a] for a in arms),'Score binding')
    cells=matrices=decisions=correlations=0
    need(set(report['summary'])=={'32','33'},'Width roster')
    for w in (32,33):
        cohort=[(g,w,i) for i in range(32) for g in ids]
        records=report['summary'][str(w)]
        need(set(records)==set(arms),'Arms')
        for a in arms:
            kinds={k for slot in cohort for k in byslot[slot]['contributions'][a]}
            need(set(records[a])==kinds,'Namespaces')
            for kind in kinds:
                v=records[a][kind]
                values={}
                generated=fallback=0
                for slot in cohort:
                    r=byslot[slot]
                    x=sources[slot]['scores'][a]
                    part=r['contributions'][a].get(kind)
                    # Recompute omitted score from the other namespace weight sums.
                    support=r['support'][a]
                    count=support['known']-support['byKind'].get(kind,{}).get('known',0)
                    y=math.fsum(p['weightSum'] for k,p in r['contributions'][a].items()
                                if k!=kind)/count if count else 0.
                    if part is None:
                        y=x
                    else:
                        generated+=1
                        fallback+=int(count==0 and support['known']>0)
                        close(part['withoutKindScore'],y)
                        # Use the exact archived floating point score for tie/rank comparisons.
                        y=part['withoutKindScore']
                    values[slot]=(x,y)
                need(v['stories']==320 and v['generatedStories']==generated and
                     v['newlyFallback']==fallback,'Story counts')
                x=[values[s][0] for s in cohort]
                y=[values[s][1] for s in cohort]
                close(v['meanAbsoluteScoreChange'],sum(abs(u-t) for u,t in zip(x,y))/320)
                close(v['fullOmittedSpearman'],association(x,y))
                correlations+=1
                need(set(v['proxyAssociations'])==set(PROXIES),'Proxies')
                for proxy in PROXIES:
                    z=[sources[s]['historicalProxies'][proxy] for s in cohort]
                    old,new=association(x,z),association(y,z)
                    r=v['proxyAssociations'][proxy]
                    close(r['full'],old);close(r['omitted'],new)
                    close(r['delta'],new-old if old is not None and new is not None else None)
                    correlations+=2
                def four(g,h,i):
                    x,y=values[g,w,i];u,v=values[h,w,i]
                    return x,u,y,v
                e=pair_matrix(four(g,h,i) for g,h in combinations(ids,2) for i in range(32))
                need(e==v['allMatchedPairs'],'Overall pair matrix')
                matrices+=1;decisions+=e['pairs']
                need(set(v['byFinalist'])==set(ids[2:]),'Finalists')
                for g,bybase in v['byFinalist'].items():
                    need(set(bybase)==set(ids[:2]),'Baselines')
                    for h,observed in bybase.items():
                        e=pair_matrix(four(g,h,i) for i in range(32))
                        need(observed==e,'Matched finalist pair matrix')
                        matrices+=1;decisions+=e['pairs']
                cells+=1
    return dict(schema='BFL-syntaxfable-codec-omission-audit/1',arithmeticMatched=True,
        namespaceWidthChecks=cells,transitionMatrices=matrices,matchedPairChecks=decisions,
        rankCorrelationChecks=correlations,limitations='Independent arithmetic on archived contributions; not feature extraction or causal validation.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('report','contributions','scores'):
        p.add_argument(name,type=Path)
    a=p.parse_args()
    raw,c,s=(getattr(a,k).read_bytes() for k in ('report','contributions','scores'))
    report=json.loads(raw)
    ledger=json.loads((DOC/'syntaxfable-codec-contributions-hosted-v1.json').read_bytes())
    need(sha256(c).hexdigest()==report['contributionReportSha256']==ledger['reportSha256'] and
         sha256(s).hexdigest()==report['scoreReportSha256']==ledger['scoreReportSha256'],'Exact inputs')
    result=audit(report,json.loads(c),json.loads(s))
    result['reportSha256']=sha256(raw).hexdigest()
    print(json.dumps(result,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
