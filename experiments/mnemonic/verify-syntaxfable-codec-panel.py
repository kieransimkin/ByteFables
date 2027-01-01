"""Independent NumPy arithmetic and source-text binding for the frozen public panel."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import numpy as np

TOL=1e-12
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')

def need(ok,message):
    if not ok:
        raise ValueError(message)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def close(actual,expected):
    if expected is None:
        need(actual is None,'Undefined metric')
    else:
        need(type(actual) in (int,float) and math.isfinite(actual) and
             abs(actual-expected)<=TOL,'Metric mismatch')

def rank(x):
    _,inverse,counts=np.unique(x,return_inverse=True,return_counts=True)
    return (np.cumsum(counts)-(counts-1)/2)[inverse]

def rho(x,y):
    a,b=rank(x),rank(y)
    return None if np.ptp(a)==0 or np.ptp(b)==0 else float(np.corrcoef(a,b)[0,1])

def verify(panel_raw,report):
    panel=json.loads(panel_raw)
    need(report['schema']=='BFL-syntaxfable-codec-panel-scores/1' and
         report['panelSha256']==sha(panel_raw) and report['source']==panel['source'] and
         report['models']==panel['models'],'Panel binding')
    need(report['modelFamily']=='SyntaxFable' and report['selectedModel'] is None and
         all(report[k] is False for k in ('developmentRead','sadRead','blimpRead',
             'panelFitted','humanMemorabilityMeasured','humanAcceptabilityMeasured')),'Scope')
    ids=[r['id'] for r in panel['models']]
    arms=report['arms']
    root=Path(__file__).resolve().parents[2]/'docs/research-paper'
    ledger=json.loads((root/'syntaxfable-factorized-morphology-hosted-summary-v1.json').read_bytes())
    need(len(arms)==24 and len(set(arms))==24 and set(arms)==set(ledger['summary']),'Arm roster')
    need(report['trainingRows']==8551 and
         report['trainingBlob']=='d5722199f4dae228941f31c3bbadc00feb0ede93' and
         report['featureDigests']=={k:ledger[k] for k in
           ('parserFeatureSha256','coarseFeatureSha256','factorFeatureSha256')},'Training identity')
    need(len(ids)==len(set(ids))==10 and len(report['rows'])==len(panel['rows'])==640,'Coverage')
    rows={}
    for source,row in zip(panel['rows'],report['rows'],strict=True):
        need(sha(source['text'].encode())==source['textSha256'],'Source hash')
        need({k:v for k,v in source.items() if k!='text'}==
             {k:v for k,v in row.items() if k!='scores'},'Source row')
        need(set(row['scores'])==set(arms) and row['scores']['constant']==0 and
             all(type(v) in (int,float) and math.isfinite(v) for v in row['scores'].values()),'Scores')
        key=(row['genomeId'],row['bytes'],row['index'])
        need(key not in rows,'Duplicate fixture')
        rows[key]=row
    need(set(rows)=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Fixture coverage')
    need(set(report['summary'])=={'32','33'},'Width coverage')
    summaries=paired=correlations=0
    for w in (32,33):
        r=report['summary'][str(w)]
        need(r['rows']==320 and set(r['models'])==set(ids) and
             set(r['proxyRankAssociation'])==set(arms),'Width roster')
        for g in ids:
            q=r['models'][g]
            need(q['rows']==32 and set(q['scores'])==set(arms),'Model roster')
            for a in arms:
                x=np.array([rows[g,w,i]['scores'][a] for i in range(32)])
                v=q['scores'][a]
                close(v['mean'],float(np.mean(x)))
                close(v['minimum'],float(np.min(x)))
                close(v['maximum'],float(np.max(x)))
                need(v['distinctScores']==len(np.unique(x)) and set(v['paired'])==set(ids[:2]),'Score counts')
                summaries+=1
                for base in ids[:2]:
                    delta=x-np.array([rows[base,w,i]['scores'][a] for i in range(32)])
                    p=v['paired'][base]
                    close(p['meanDelta'],float(np.mean(delta)))
                    higher=int(np.count_nonzero(delta>TOL))
                    lower=int(np.count_nonzero(delta< -TOL))
                    need((p['higher'],p['lower'],p['tied'])==(higher,lower,32-higher-lower),'Paired counts')
                    paired+=1
        cohort=[rows[g,w,i] for g in ids for i in range(32)]
        for a in arms:
            need(set(r['proxyRankAssociation'][a])==set(PROXIES),'Proxy roster')
            for proxy in PROXIES:
                close(r['proxyRankAssociation'][a][proxy],rho([v['scores'][a] for v in cohort],
                    [v['historicalProxies'][proxy] for v in cohort]))
                correlations+=1
    return dict(schema='BFL-syntaxfable-codec-panel-audit/1',panelSha256=sha(panel_raw),
        sourceRowsMatched=640,finiteScoreChecks=640*len(arms),armModelWidthSummaries=summaries,
        pairedSummaries=paired,proxyCorrelations=correlations,scoreArithmeticMatched=True,
        limitations='Arithmetic and source binding only, not independent encoder/parser regeneration or human rating.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('panel',type=Path)
    p.add_argument('report',type=Path)
    a=p.parse_args()
    raw=a.report.read_bytes()
    result=verify(a.panel.read_bytes(),json.loads(raw))
    result['reportSha256']=sha(raw)
    print(json.dumps(result,sort_keys=True,indent=2))
