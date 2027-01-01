"""Describe three-proxy direction agreement on the exact public codec panel."""
import argparse
from collections import Counter
from hashlib import sha256
from itertools import combinations, product
import json
from pathlib import Path
import math

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')
TOL=1e-12
CATEGORIES=('unanimous','nonconflicting_with_ties','conflict','all_tied')
PATTERNS=tuple(''.join(p) for p in product('-0+',repeat=3))


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def direction(a,b):
    d=a-b
    return '+' if d>TOL else '-' if d< -TOL else '0'


def classify(pattern):
    if pattern=='000':
        return 'all_tied',None
    if '+' in pattern and '-' in pattern:
        return 'conflict',None
    return ('unanimous' if '0' not in pattern else 'nonconflicting_with_ties',
            '+' if '+' in pattern else '-')


def summarize(pairs,arms):
    patterns=Counter()
    by_arm={a:{p:Counter() for p in PATTERNS} for a in arms}
    for left,right in pairs:
        pattern=''.join(direction(left['historicalProxies'][p],right['historicalProxies'][p])
                        for p in PROXIES)
        patterns[pattern]+=1
        for a in arms:
            by_arm[a][pattern][direction(left['scores'][a],right['scores'][a])]+=1
    category_counts={c:sum(patterns[p] for p in PATTERNS if classify(p)[0]==c) for c in CATEGORIES}
    signals={}
    for a in arms:
        details={p:{d:by_arm[a][p][d] for d in '-0+'} for p in PATTERNS}
        conditional={}
        for c in CATEGORIES[:2]:
            agree=oppose=tied=0
            for p in PATTERNS:
                category,preferred=classify(p)
                if category==c:
                    agree+=details[p][preferred]
                    oppose+=details[p]['-' if preferred=='+' else '+']
                    tied+=details[p]['0']
            n=agree+oppose
            conditional[c]=dict(agree=agree,oppose=oppose,tied=tied,
                                strictAgreement=agree/n if n else None)
        signals[a]=dict(patternDirections=details,conditional=conditional)
    return dict(pairs=sum(patterns.values()),patternCounts={p:patterns[p] for p in PATTERNS},
                categories=category_counts,signals=signals)


def evaluate(prior):
    need(prior['schema']=='BFL-syntaxfable-codec-panel-scores/1' and
         prior['selectedModel'] is None and prior['humanAcceptabilityMeasured'] is False and
         prior['humanMemorabilityMeasured'] is False,'Source scope')
    ids=[v['id'] for v in prior['models']]
    arms=prior['arms']
    need(len(ids)==len(set(ids))==10 and len(arms)==len(set(arms))==24 and
         'constant' in arms,'Roster')
    rows={}
    for r in prior['rows']:
        k=(r['genomeId'],r['bytes'],r['index'])
        need(k not in rows,'Duplicate slot')
        need(set(r['scores'])==set(arms) and r['scores']['constant']==0 and
             set(r['historicalProxies'])==set(PROXIES),'Signals')
        need(all(type(x) in (int,float) and math.isfinite(x) for x in r['scores'].values()) and
             all(type(x) in (int,float) and math.isfinite(x) and 0<=x<=1
                 for x in r['historicalProxies'].values()),'Finite values')
        rows[k]=r
    need(set(rows)=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Coverage')
    summary={}
    for w in (32,33):
        def pairs(roster):
            return [(rows[g,w,i],rows[h,w,i]) for g,h in roster for i in range(32)]
        summary[str(w)]=dict(allMatchedPairs=summarize(pairs(list(combinations(ids,2))),arms),
            baselineFinalistPairs=summarize(pairs([(g,h) for g in ids[:2] for h in ids[2:]]),arms),
            byFinalist={g:{b:summarize(pairs([(g,b)]),arms) for b in ids[:2]} for g in ids[2:]})
    return dict(models=prior['models'],arms=arms,proxyOrder=list(PROXIES),directionOrder=list('-0+'),
                tieTolerance=TOL,summary=summary)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('scores',type=Path)
    a=p.parse_args()
    raw=a.scores.read_bytes()
    digest=sha256(raw).hexdigest()
    ledger=json.loads((DOC/'syntaxfable-codec-panel-hosted-v1.json').read_bytes())
    need(digest==ledger['reportSha256'],'Exact archived scores required')
    result=evaluate(json.loads(raw))
    result.update(schema='BFL-syntaxfable-proxy-tradeoffs/1',scoreReportSha256=digest,
        selectedModel=None,refitted=False,humanAcceptabilityMeasured=False,humanMemorabilityMeasured=False,
        limitations='Directional proxy agreement only. Related synthetic stimuli, no human preferences, no composite score or selection.')
    print(json.dumps(result,sort_keys=True,separators=(',',':')))


if __name__=='__main__':
    main()
