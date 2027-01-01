"""Independent direction-pattern and conditional agreement audit."""
import argparse
from collections import Counter
from hashlib import sha256
from itertools import combinations, product
import json
import math
from pathlib import Path

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')
TOL=1e-12
PATTERNS=list(product((-1,0,1),repeat=3))


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def close(a,b):
    need((a is None and b is None) or
         (a is not None and b is not None and math.isfinite(a) and abs(a-b)<=TOL),
         'Conditional agreement')


def sign(a,b):
    return int(a-b>TOL)-int(b-a>TOL)


def label(pattern):
    return ''.join('-0+'[v+1] for v in pattern)


def check_group(group, pairs, arms):
    pairs=list(pairs)
    directions=[tuple(sign(l['historicalProxies'][p],r['historicalProxies'][p])
                      for p in PROXIES) for l,r in pairs]
    counts=Counter(directions)
    need(group['pairs']==len(pairs),'Pair count')
    need(group['patternCounts']=={label(p):counts[p] for p in PATTERNS},'Patterns')
    categories={'unanimous':0,'nonconflicting_with_ties':0,'conflict':0,'all_tied':0}
    for p,n in counts.items():
        if min(p)==max(p)==0:
            categories['all_tied']+=n
        elif min(p)<0<max(p):
            categories['conflict']+=n
        elif min(p)==max(p):
            categories['unanimous']+=n
        else:
            categories['nonconflicting_with_ties']+=n
    need(group['categories']==categories,'Categories')
    need(set(group['signals'])==set(arms),'Signal roster')
    for a in arms:
        observed=group['signals'][a]
        actual=Counter((p,sign(l['scores'][a],r['scores'][a]))
                       for p,(l,r) in zip(directions,pairs,strict=True))
        need(observed['patternDirections']=={
            label(p):{label((d,)):actual[p,d] for d in (-1,0,1)}
            for p in PATTERNS},'Joint pattern counts')
        for name,selected in [('unanimous',[p for p in PATTERNS if abs(sum(p))==3]),
                              ('nonconflicting_with_ties',[p for p in PATTERNS
                                  if 0 in p and 0<abs(sum(p))==sum(map(abs,p))])]:
            agree=oppose=tied=0
            for p in selected:
                want=1 if sum(p)>0 else -1
                agree+=actual[p,want];oppose+=actual[p,-want];tied+=actual[p,0]
            v=observed['conditional'][name]
            need((v['agree'],v['oppose'],v['tied'])==(agree,oppose,tied),'Conditional counts')
            close(v['strictAgreement'],agree/(agree+oppose) if agree+oppose else None)
    return len(pairs)


def audit(report,prior):
    need(report['schema']=='BFL-syntaxfable-proxy-tradeoffs/1' and
         report['selectedModel'] is None and report['refitted'] is False and
         report['humanAcceptabilityMeasured'] is False and
         report['humanMemorabilityMeasured'] is False,'Scope')
    ids=[r['id'] for r in prior['models']];arms=prior['arms']
    need(len(ids)==len(set(ids))==10 and len(arms)==len(set(arms))==24 and
         report['models']==prior['models'] and report['arms']==arms,'Roster')
    need(report['proxyOrder']==list(PROXIES) and report['directionOrder']==list('-0+') and
         report['tieTolerance']==TOL,'Direction semantics')
    rows={(r['genomeId'],r['bytes'],r['index']):r for r in prior['rows']}
    need(len(rows)==len(prior['rows'])==640 and
         set(rows)=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Slots')
    checks=groups=0
    need(set(report['summary'])=={'32','33'},'Widths')
    for w in (32,33):
        v=report['summary'][str(w)]
        def pairs(roster):
            return ((rows[g,w,i],rows[h,w,i]) for g,h in roster for i in range(32))
        checks+=check_group(v['allMatchedPairs'],pairs(combinations(ids,2)),arms)
        checks+=check_group(v['baselineFinalistPairs'],pairs(product(ids[:2],ids[2:])),arms)
        groups+=2
        need(set(v['byFinalist'])==set(ids[2:]),'Finalists')
        for g in ids[2:]:
            need(set(v['byFinalist'][g])==set(ids[:2]),'Baselines')
            for b in ids[:2]:
                checks+=check_group(v['byFinalist'][g][b],pairs([(g,b)]),arms)
                groups+=1
    return dict(schema='BFL-syntaxfable-proxy-tradeoffs-audit/1',arithmeticMatched=True,
        groupChecks=groups,pairChecks=checks,signalPairChecks=checks*len(arms),
        patternDirectionCells=groups*len(arms)*27*3,
        limitations='Independent arithmetic on archived machine and proxy scores; no human outcomes.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('report',type=Path);p.add_argument('scores',type=Path)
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
