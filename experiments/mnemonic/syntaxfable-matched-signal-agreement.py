"""Compare fixed original machine scores and historical proxies within shared payloads."""
import argparse
from collections import Counter
from hashlib import sha256
from itertools import combinations
import importlib.util
import json
import math
from pathlib import Path

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
TOL=1e-12
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')

spec=importlib.util.spec_from_file_location('omission',Path(__file__).with_name('syntaxfable-codec-omission-sensitivity.py'))
o=importlib.util.module_from_spec(spec)
spec.loader.exec_module(o)


def need(ok,message):
    if not ok:
        raise ValueError(message)


def pair_summary(matrix):
    strict_agree=matrix[0][0]+matrix[2][2]
    strict_disagree=matrix[0][2]+matrix[2][0]
    both_strict=strict_agree+strict_disagree
    return dict(matrix=matrix,pairs=sum(map(sum,matrix)),
                bothStrict=both_strict,strictAgree=strict_agree,strictDisagree=strict_disagree,
                strictAgreement=strict_agree/both_strict if both_strict else None,
                bothTied=matrix[1][1],leftTiedOnly=matrix[1][0]+matrix[1][2],
                rightTiedOnly=matrix[0][1]+matrix[2][1])


def compare(left,right,ids):
    # Inputs are ordered by fixture, then immutable roster position.
    n=len(ids)
    need(n==10 and len(left)==len(right)==32*n,'Matched panel shape')
    matrix=[[0]*3 for _ in range(3)]
    baseline=[[0]*3 for _ in range(3)]
    fixture_rhos=[]
    for i in range(32):
        x=left[i*n:(i+1)*n];y=right[i*n:(i+1)*n]
        fixture_rhos.append(o.rho(x,y))
        for j,k in combinations(range(n),2):
            a=o.outcome(x[j]-x[k]);b=o.outcome(y[j]-y[k])
            matrix[a][b]+=1
            if j<2 and k>=2:
                # The same orientation as the overall pair set: baseline minus finalist.
                baseline[a][b]+=1
    defined=[v for v in fixture_rhos if v is not None]
    return dict(pooledSpearman=o.rho(left,right),
                fixtureSpearman=fixture_rhos,definedFixtures=len(defined),
                meanWithinFixtureSpearman=math.fsum(defined)/len(defined) if defined else None,
                allMatchedPairs=pair_summary(matrix),
                baselineFinalistPairs=pair_summary(baseline))


def evaluate(prior):
    need(prior['schema']=='BFL-syntaxfable-codec-panel-scores/1' and
         prior['selectedModel'] is None and prior['humanAcceptabilityMeasured'] is False and
         prior['humanMemorabilityMeasured'] is False,'Source scope')
    ids=[v['id'] for v in prior['models']]
    arms=prior['arms']
    need(len(ids)==len(set(ids))==10 and len(arms)==len(set(arms))==24 and
         'constant' in arms and not set(arms)&set(PROXIES),'Signal roster')
    names=['score:'+a for a in arms]+['proxy:'+p for p in PROXIES]
    byslot={}
    for r in prior['rows']:
        k=(r['genomeId'],r['bytes'],r['index'])
        need(k not in byslot,'Duplicate slot')
        need(set(r['scores'])==set(arms) and set(r['historicalProxies'])==set(PROXIES)
             and r['scores']['constant']==0.,'Row signal roster')
        need(all(type(v) in (float,int) and math.isfinite(v) for v in r['scores'].values())
             and all(type(v) in (float,int) and math.isfinite(v) and 0<=v<=1
                     for v in r['historicalProxies'].values()),'Finite signals')
        byslot[k]=r
    need(set(byslot)=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Complete slots')
    summary={}
    for w in (32,33):
        cohort=[byslot[g,w,i] for i in range(32) for g in ids]
        values={name:[r['scores'][name[6:]] if name.startswith('score:') else
                      r['historicalProxies'][name[6:]] for r in cohort] for name in names}
        comparisons=[]
        for a,b in combinations(names,2):
            result=compare(values[a],values[b],ids)
            if a.startswith('score:') and b.startswith('proxy:'):
                expected=prior['summary'][str(w)]['proxyRankAssociation'][a[6:]][b[6:]]
                actual=result['pooledSpearman']
                need((expected is None and actual is None) or
                     (expected is not None and actual is not None and abs(expected-actual)<=TOL),
                     'Archived pooled association differs')
            comparisons.append(dict(left=a,right=b,**result))
        summary[str(w)]=dict(rows=320,comparisons=comparisons)
    return dict(models=prior['models'],signals=names,summary=summary,
                outcomeOrder=['lower','tied','higher'],tieTolerance=TOL)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scores',type=Path)
    args=parser.parse_args()
    raw=args.scores.read_bytes()
    digest=sha256(raw).hexdigest()
    ledger=json.loads((DOC/'syntaxfable-codec-panel-hosted-v1.json').read_bytes())
    need(digest==ledger['reportSha256'],'Exact archived scores required')
    result=evaluate(json.loads(raw))
    result.update(schema='BFL-syntaxfable-matched-signal-agreement/1',scoreReportSha256=digest,
        selectedModel=None,refitted=False,humanAcceptabilityMeasured=False,
        humanMemorabilityMeasured=False,
        limitations='Descriptive agreement on dependent related public stories; proxy is not human judgment. Conditional strict agreement excludes ties; all tie counts retained. No selection or calibration.')
    print(json.dumps(result,sort_keys=True,separators=(',',':')))


if __name__=='__main__':
    main()
