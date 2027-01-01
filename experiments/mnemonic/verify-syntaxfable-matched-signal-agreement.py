"""Independent standard-library audit for matched signal agreement."""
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


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def centered_ranks(xs):
    counts=Counter(xs)
    mapping={}
    lower=0
    for x,n in sorted(counts.items()):
        mapping[x]=2*lower+n-len(xs)
        lower+=n
    return [mapping[x] for x in xs]


def rho(xs,ys):
    x,y=centered_ranks(xs),centered_ranks(ys)
    d=sum(v*v for v in x)*sum(v*v for v in y)
    return sum(a*b for a,b in zip(x,y,strict=True))/math.sqrt(d) if d else None


def close(a,b):
    need((a is None and b is None) or
         (a is not None and b is not None and type(a) in (int,float)
          and math.isfinite(a) and abs(a-b)<=TOL),'Metric mismatch')


def check_matrix(record,observations):
    counts=Counter(observations)
    M=[[counts[a,b] for b in range(3)] for a in range(3)]
    agree=M[0][0]+M[2][2]
    disagree=M[0][2]+M[2][0]
    n=agree+disagree
    expected=dict(matrix=M,pairs=sum(counts.values()),bothStrict=n,
        strictAgree=agree,strictDisagree=disagree,bothTied=M[1][1],
        leftTiedOnly=M[1][0]+M[1][2],rightTiedOnly=M[0][1]+M[2][1])
    need(set(record)==set(expected)|{'strictAgreement'},'Matrix fields')
    need(all(record[k]==v for k,v in expected.items()),'Integer matrix')
    close(record['strictAgreement'],agree/n if n else None)
    return expected['pairs']


def audit(report,prior):
    ids=[r['id'] for r in prior['models']]
    arms=prior['arms']
    signals=['score:'+a for a in arms]+['proxy:'+a for a in PROXIES]
    need(report['schema']=='BFL-syntaxfable-matched-signal-agreement/1' and
         report['selectedModel'] is None and report['refitted'] is False and
         report['humanAcceptabilityMeasured'] is False and
         report['humanMemorabilityMeasured'] is False,'Scope')
    need(len(set(ids))==len(ids)==10 and len(set(arms))==len(arms)==24 and
         report['models']==prior['models'] and report['signals']==signals,'Roster')
    need(report['outcomeOrder']==['lower','tied','higher'] and report['tieTolerance']==TOL,
         'Outcome semantics')
    rows={(r['genomeId'],r['bytes'],r['index']):r for r in prior['rows']}
    need(len(rows)==len(prior['rows'])==640 and
         set(rows)=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Row roster')
    comparisons=matrices=pair_checks=correlations=0
    need(set(report['summary'])=={'32','33'},'Widths')
    for w in (32,33):
        expected_pairs=list(combinations(signals,2))
        group=report['summary'][str(w)]
        need(group['rows']==320 and [(r['left'],r['right']) for r in group['comparisons']]
             ==expected_pairs,'Comparison roster')
        values={}
        for name in signals:
            field='scores' if name.startswith('score:') else 'historicalProxies'
            values[name]={(g,i):rows[g,w,i][field][name[6:]] for g in ids for i in range(32)}
            need(all(type(v) in (int,float) and math.isfinite(v) for v in values[name].values()),'Signals')
        def direction(a,b):
            return 1+int(a-b>TOL)-int(b-a>TOL)
        for v in group['comparisons']:
            x,y=values[v['left']],values[v['right']]
            order=[(g,i) for i in range(32) for g in ids]
            close(v['pooledSpearman'],rho([x[k] for k in order],[y[k] for k in order]))
            correlations+=1
            fixture=[rho([x[g,i] for g in ids],[y[g,i] for g in ids]) for i in range(32)]
            need(len(v['fixtureSpearman'])==32,'Fixture ranks')
            for a,b in zip(v['fixtureSpearman'],fixture,strict=True):
                close(a,b)
                correlations+=1
            finite=[r for r in fixture if r is not None]
            need(v['definedFixtures']==len(finite),'Defined count')
            close(v['meanWithinFixtureSpearman'],sum(finite)/len(finite) if finite else None)
            def observation(g,h,i):
                return direction(x[g,i],x[h,i]),direction(y[g,i],y[h,i])
            pair_checks+=check_matrix(v['allMatchedPairs'],
                (observation(g,h,i) for g,h in combinations(ids,2) for i in range(32)))
            pair_checks+=check_matrix(v['baselineFinalistPairs'],
                (observation(g,h,i) for g in ids[:2] for h in ids[2:] for i in range(32)))
            comparisons+=1
            matrices+=2
    return dict(schema='BFL-syntaxfable-matched-signal-agreement-audit/1',arithmeticMatched=True,
        signalWidthComparisons=comparisons,transitionMatrices=matrices,
        matchedPairChecks=pair_checks,rankCorrelationChecks=correlations,
        limitations='Independent arithmetic on archived scores and proxies; not independent stimuli or human judgments.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('report',type=Path)
    p.add_argument('scores',type=Path)
    a=p.parse_args()
    raw=a.report.read_bytes();source=a.scores.read_bytes()
    report=json.loads(raw)
    ledger=json.loads((DOC/'syntaxfable-codec-panel-hosted-v1.json').read_bytes())
    need(sha256(source).hexdigest()==report['scoreReportSha256']==ledger['reportSha256'],'Source digest')
    result=audit(report,json.loads(source))
    result['reportSha256']=sha256(raw).hexdigest()
    print(json.dumps(result,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
