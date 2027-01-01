"""Independent exact Pareto-layer and score-top membership audit."""
import argparse
from collections import Counter
from fractions import Fraction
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


def close(a,b):
    need(type(a) in (int,float) and math.isfinite(a) and abs(a-float(b))<=TOL,'Metric mismatch')


def audit_fixture(record,rows,ids,arms):
    v={g:tuple(rows[g]['historicalProxies'][k] for k in PROXIES) for g in ids}
    # Build directed graph by pair comparisons, then obtain layer depths
    # from longest chains in the strict partial order, not iterative peeling.
    predecessors={g:set() for g in ids}
    exact=approx=diff=0
    for g,h in combinations(ids,2):
        signs=tuple((x>y)-(x<y) for x,y in zip(v[g],v[h],strict=True))
        tsigns=tuple(int(x-y>TOL)-int(y-x>TOL) for x,y in zip(v[g],v[h],strict=True))
        def orient(s):
            return 1 if min(s)>=0 and max(s)>0 else -1 if max(s)<=0 and min(s)<0 else 0
        d,e=orient(signs),orient(tsigns)
        exact+=bool(d);approx+=bool(e);diff+=d!=e
        if d==1:
            predecessors[h].add(g)
        elif d==-1:
            predecessors[g].add(h)
    depths={}
    def depth(g,path=()):
        need(g not in path,'Cycle')
        if g not in depths:
            depths[g]=1+max((depth(h,(*path,g)) for h in predecessors[g]),default=0)
        return depths[g]
    for g in ids:
        depth(g)
    layers=[[g for g in ids if depths[g]==i] for i in range(1,max(depths.values())+1)]
    need(record['layers']==layers,'Pareto layers')
    need(record['dominators']=={g:[h for h in ids if h in predecessors[g]] for g in ids},
         'Dominators')
    need((record['exactDominancePairs'],record['toleranceDominancePairs'],
          record['directionDisagreements'])==(exact,approx,diff),'Pair direction counts')
    front=set(layers[0])
    close(record['uniformFrontFraction'],Fraction(len(front),10))
    need(set(record['tops'])==set(arms),'Arm roster')
    for a in arms:
        vals={g:rows[g]['scores'][a] for g in ids}
        top=[g for g in ids if not any(u-vals[g]>TOL for u in vals.values())]
        overlap=len(front.intersection(top))
        t=record['tops'][a]
        need(t['topIds']==top and t['frontTopCount']==overlap and
             t['dominatedTopCount']==len(top)-overlap and
             t['anyFront'] is bool(overlap) and t['allFront'] is (overlap==len(top)),'Top membership')
        close(t['frontFraction'],Fraction(overlap,len(top)))
    return record


def audit(report,prior,tradeoffs):
    need(report['schema']=='BFL-syntaxfable-proxy-pareto-fronts/1' and
         report['selectedModel'] is None and report['refitted'] is False and
         report['humanAcceptabilityMeasured'] is False and report['humanMemorabilityMeasured'] is False,
         'Scope')
    ids=[m['id'] for m in prior['models']];arms=prior['arms']
    need(len(ids)==len(set(ids))==10 and len(arms)==len(set(arms))==24 and
         report['models']==prior['models'] and report['arms']==arms and
         report['proxyOrder']==list(PROXIES) and report['topTolerance']==TOL and
         report['dominance']=='exact','Roster')
    rows={(r['genomeId'],r['bytes'],r['index']):r for r in prior['rows']}
    need(len(rows)==len(prior['rows'])==640 and
         set(rows)=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Slots')
    need(set(report['summary'])=={'32','33'},'Widths')
    for w in (32,33):
        group=report['summary'][str(w)]
        fs=group['fixtures']
        need([f['index'] for f in fs]==list(range(32)),'Fixtures')
        for i,f in enumerate(fs):
            audit_fixture(f,{g:rows[g,w,i] for g in ids},ids,arms)
        a=group['aggregate']
        counts=Counter(len(f['layers'][0]) for f in fs)
        need(a['fixtures']==32 and a['frontSizeHistogram']=={str(i):counts[i] for i in range(1,11)}
             and a['totalFrontMemberships']==sum(i*n for i,n in counts.items()),'Front counts')
        close(a['meanUniformFrontFraction'],Fraction(a['totalFrontMemberships'],320))
        for k in ('exactDominancePairs','toleranceDominancePairs','directionDisagreements'):
            need(a[k]==sum(f[k] for f in fs),'Aggregate pair counts')
        c=tradeoffs['summary'][str(w)]['allMatchedPairs']['categories']
        need(a['toleranceDominancePairs']==c['unanimous']+c['nonconflicting_with_ties'],'Historical directions')
        need(set(a['byGenome'])==set(ids) and set(a['byArm'])==set(arms),'Aggregate roster')
        for g,r in a['byGenome'].items():
            need(r['frontFixtures']==sum(g in f['layers'][0] for f in fs) and
                 r['dominatesBaselineFixtures']=={b:sum(g in f['dominators'][b] for f in fs)
                                                   for b in ids[:2] if b!=g} and
                 r['dominatedByBaselineFixtures']=={b:sum(b in f['dominators'][g] for f in fs)
                                                    for b in ids[:2] if b!=g},'Genome summary')
        for arm,r in a['byArm'].items():
            ts=[f['tops'][arm] for f in fs]
            need(r['topSlots']==sum(len(t['topIds']) for t in ts) and
                 r['frontTopSlots']==sum(t['frontTopCount'] for t in ts) and
                 r['dominatedTopSlots']==sum(t['dominatedTopCount'] for t in ts) and
                 r['anyFrontFixtures']==sum(t['anyFront'] for t in ts) and
                 r['allFrontFixtures']==sum(t['allFront'] for t in ts),'Arm summary')
            mean=sum(Fraction(t['frontTopCount'],len(t['topIds'])) for t in ts)/32
            close(r['meanFrontFraction'],mean)
            close(r['meanUniformDifference'],mean-Fraction(a['totalFrontMemberships'],320))
    return dict(schema='BFL-syntaxfable-proxy-pareto-fronts-audit/1',arithmeticMatched=True,
        fixtureChecks=64,dominancePairChecks=2880,layerSlotChecks=640,
        armFixtureChecks=1536,armWidthChecks=48,
        limitations='Independent graph and arithmetic audit on archived proxies; no human outcome validation.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('report','scores','tradeoffs'):
        p.add_argument(name,type=Path)
    a=p.parse_args()
    raw,s,t=(getattr(a,k).read_bytes() for k in ('report','scores','tradeoffs'))
    report=json.loads(raw)
    ledger=json.loads((DOC/'syntaxfable-proxy-tradeoffs-hosted-v1.json').read_bytes())
    need(sha256(s).hexdigest()==report['scoreReportSha256']==ledger['scoreReportSha256'] and
         sha256(t).hexdigest()==report['tradeoffReportSha256']==ledger['reportSha256'],'Exact inputs')
    result=audit(report,json.loads(s),json.loads(t))
    result['reportSha256']=sha256(raw).hexdigest()
    print(json.dumps(result,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
