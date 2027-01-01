"""Independent exact lexicographic profile and dominance audit."""
import argparse
from hashlib import sha256
from itertools import permutations
import json
import math
from pathlib import Path

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')
OBJECTIVES=PROXIES+('compactness',)
ORDERS=list(permutations(OBJECTIVES))


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def close(a,b):
    need(type(a) in (int,float) and math.isfinite(a) and abs(a-b)<=1e-12,'Metric mismatch')


def audit_fixture(f,rows,ids):
    values={g:{**rows[g]['historicalProxies'],'compactness':-rows[g]['words']} for g in ids}
    def nondominated(keys):
        out=[]
        for g in ids:
            if all(any(values[h][k]<values[g][k] for k in keys) or
                   all(values[h][k]==values[g][k] for k in keys) for h in ids):
                out.append(g)
        return out
    need(f['front3']==nondominated(PROXIES) and f['front4']==nondominated(OBJECTIVES),
         'Dominance sets')
    need(set(f['profiles'])=={'/'.join(o) for o in ORDERS},'Profile roster')
    union=set()
    for o in ORDERS:
        key='/'.join(o)
        tuples={g:tuple(values[g][k] for k in o) for g in ids}
        best=max(tuples.values())
        winners=[g for g in ids if tuples[g]==best]
        r=f['profiles'][key]
        need(r['ids']==winners and set(winners)<=set(f['front4']),'Lexicographic winners')
        chosen=values[winners[0]]
        need(r['objectives']=={k:chosen[k] for k in PROXIES} and
             r['words']==-chosen['compactness'],'Winning objectives')
        union.update(winners)
    need(f['distinctWinnerIds']==[g for g in ids if g in union],'Union of winners')


def audit(report,scores,pareto):
    need(report['schema']=='BFL-glimmerfable-priority-profiles/1' and
         report['selectedModel'] is None and report['refitted'] is False and
         report['humanAcceptabilityMeasured'] is False and report['humanMemorabilityMeasured'] is False,
         'Scope')
    ids=[m['id'] for m in scores['models']]
    need(report['models']==scores['models']==pareto['models'] and len(set(ids))==len(ids)==10 and
         report['objectives']==list(OBJECTIVES) and
         report['directions']==['maximize','maximize','maximize','minimize_words'] and
         report['priorityOrders']==[list(o) for o in ORDERS],'Roster')
    rows={(r['genomeId'],r['bytes'],r['index']):r for r in scores['rows']}
    need(len(rows)==len(scores['rows'])==640 and
         set(rows)=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Slots')
    need(set(report['summary'])=={'32','33'},'Widths')
    for w in (32,33):
        group=report['summary'][str(w)]
        need(set(group)=={'all','glimmer'},'Pools')
        for label,pool in [('all',ids),('glimmer',ids[2:])]:
            record=group[label];fs=record['fixtures']
            need(record['ids']==pool and [f['index'] for f in fs]==list(range(32)),'Fixtures')
            for i,f in enumerate(fs):
                audit_fixture(f,{g:rows[g,w,i] for g in pool},pool)
                if label=='all':
                    need(f['front3']==pareto['summary'][str(w)]['fixtures'][i]['layers'][0],
                         'Historical front')
            a=record['aggregate']
            need(a['fixtures']==32 and a['front3Memberships']==sum(len(f['front3']) for f in fs)
                 and a['front4Memberships']==sum(len(f['front4']) for f in fs)
                 and a['distinctWinnerMemberships']==sum(len(f['distinctWinnerIds']) for f in fs)
                 and a['maxDistinctWinners']==max(len(f['distinctWinnerIds']) for f in fs),'Counts')
            close(a['meanDistinctWinners'],a['distinctWinnerMemberships']/32)
            need(set(a['profiles'])=={'/'.join(o) for o in ORDERS},'Aggregate profiles')
            for key,r in a['profiles'].items():
                v=[f['profiles'][key] for f in fs]
                need(r['tieFixtures']==sum(len(x['ids'])>1 for x in v) and
                     r['memberships']=={g:sum(g in x['ids'] for x in v) for g in pool},'Memberships')
                close(r['meanWords'],sum(x['words'] for x in v)/32)
                for k in PROXIES:
                    close(r['meanObjectives'][k],sum(x['objectives'][k] for x in v)/32)
            need(set(a['firstObjective'])==set(OBJECTIVES),'First objectives')
            for k,r in a['firstObjective'].items():
                v=[f['profiles']['/'.join(o)] for f in fs for o in ORDERS if o[0]==k]
                close(r['meanWords'],sum(x['words'] for x in v)/192)
                for p in PROXIES:
                    close(r['meanObjectives'][p],sum(x['objectives'][p] for x in v)/192)
    return dict(schema='BFL-glimmerfable-priority-profiles-audit/1',arithmeticMatched=True,
        poolFixtureChecks=128,profileFixtureChecks=3072,profileAggregateChecks=96,
        firstObjectiveChecks=16,limitations='Independent arithmetic on archived public encodings; no human preference validation.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('report','scores','pareto'):
        p.add_argument(name,type=Path)
    a=p.parse_args()
    raw,s,r=(getattr(a,k).read_bytes() for k in ('report','scores','pareto'))
    report=json.loads(raw)
    ledger=json.loads((DOC/'syntaxfable-proxy-pareto-fronts-hosted-v1.json').read_bytes())
    need(sha256(s).hexdigest()==report['scoreReportSha256']==ledger['scoreReportSha256'] and
         sha256(r).hexdigest()==report['paretoReportSha256']==ledger['reportSha256'],'Exact inputs')
    result=audit(report,json.loads(s),json.loads(r))
    result['reportSha256']=sha256(raw).hexdigest()
    print(json.dumps(result,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
