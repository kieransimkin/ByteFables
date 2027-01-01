"""Private, per-reviewer descriptive analysis of the fixed 80-story pilot."""
import argparse
from collections import Counter
import importlib.util
import json
import math
from pathlib import Path

def load_pilot():
    spec=importlib.util.spec_from_file_location('pilot',Path(__file__).with_name('syntaxfable-codec-review-pilot.py'))
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

p=load_pilot()
DIMENSIONS=p.DIMENSIONS
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')
DOC=p.DOC

def rank(values):
    order=sorted(range(len(values)),key=values.__getitem__)
    out=[0.]*len(values)
    i=0
    while i<len(order):
        j=i+1
        while j<len(order) and values[order[i]]==values[order[j]]:
            j+=1
        for k in order[i:j]:
            out[k]=(i+j+1)/2
        i=j
    return out

def rho(x,y):
    p.need(len(x)==len(y),'Correlation length')
    if len(x)<2:
        return None
    a,b=rank(x),rank(y)
    mid=(len(x)+1)/2
    a=[v-mid for v in a]; b=[v-mid for v in b]
    norm=math.sqrt(math.fsum(v*v for v in a)*math.fsum(v*v for v in b))
    return math.fsum(u*v for u,v in zip(a,b,strict=True))/norm if norm else None

def numeric(v):
    return type(v) is int and 1<=v<=5

def distribution(values):
    c=Counter(values)
    return dict(rows=len(values),numeric=sum(numeric(v) for v in values),
                missing=c[None],uncertain=c['uncertain'],
                ordinal={str(i):c[i] for i in range(1,6)})

def associate(rows,dimension,field,key):
    eligible=[r for r in rows if numeric(r['ratings'][dimension])]
    return dict(n=len(eligible),rho=rho([r['ratings'][dimension] for r in eligible],
                                     [r[field][key] for r in eligible]))

def paired(candidate,baseline,dimension):
    a=[r['ratings'][dimension] for r in candidate]
    b=[r['ratings'][dimension] for r in baseline]
    p.need([r['index'] for r in candidate]==[r['index'] for r in baseline],'Pair indices')
    d=[x-y for x,y in zip(a,b,strict=True) if numeric(x) and numeric(y)]
    return dict(planned=len(a),numericPairs=len(d),higher=sum(v>0 for v in d),
        lower=sum(v<0 for v in d),equal=sum(v==0 for v in d),
        candidateMissing=sum(v is None for v in a),baselineMissing=sum(v is None for v in b),
        candidateUncertain=sum(v=='uncertain' for v in a),baselineUncertain=sum(v=='uncertain' for v in b))

def summarize(joined,scores,models,arms):
    p.need(len(joined)==80 and len({r['textSha256'] for r in joined})==80 and
           all(len(r['slots'])==1 for r in joined),'Analysis v1 requires 80 unique texts')
    p.need(len(models)==len(set(models))==10 and len(arms)==len(set(arms))==24 and
           'constant' in arms,'Frozen roster')
    byslot={}
    for r in scores:
        k=(r['genomeId'],r['bytes'],r['index'])
        p.need(k not in byslot,'Duplicate score slot')
        byslot[k]=r
    p.need(set(byslot)=={(g,w,i) for g in models for w in (32,33) for i in range(32)},'Score coverage')
    rows=[]
    seen=set()
    for r in joined:
        s=r['slots'][0]
        k=(s['genomeId'],s['bytes'],s['index'])
        p.need(k in byslot and k not in seen and s['index'] in range(4),'Pilot slot identity')
        seen.add(k)
        score=byslot[k]
        p.need(score['textSha256']==r['textSha256'],'Score text identity')
        p.need(set(score['scores'])==set(arms) and score['scores']['constant']==0 and
               all(type(v) in (int,float) and math.isfinite(v) for v in score['scores'].values()),'Scores')
        p.need(set(score['historicalProxies'])==set(PROXIES) and
               all(type(v) in (int,float) and math.isfinite(v) and 0<=v<=1
                   for v in score['historicalProxies'].values()),'Proxies')
        p.need(set(r['ratings'])==set(DIMENSIONS) and
               all(v is None or v=='uncertain' or numeric(v) for v in r['ratings'].values()),'Ratings')
        rows.append(dict(**s,ratings=r['ratings'],scores=score['scores'],
                         historicalProxies=score['historicalProxies']))
    p.need(seen=={(g,w,i) for g in models for w in (32,33) for i in range(4)},'Pilot coverage')
    result={}
    for width in (32,33):
        cohort=[r for r in rows if r['bytes']==width]
        groups={g:sorted((r for r in cohort if r['genomeId']==g),key=lambda r:r['index']) for g in models}
        result[str(width)]=dict(rows=40,
            distributions={g:{d:distribution([r['ratings'][d] for r in v]) for d in DIMENSIONS}
                           for g,v in groups.items()},
            machineAssociations={d:{a:associate(cohort,d,'scores',a) for a in arms} for d in DIMENSIONS},
            proxyAssociations={d:{a:associate(cohort,d,'historicalProxies',a) for a in PROXIES} for d in DIMENSIONS},
            paired={g:{base:{d:paired(groups[g],groups[base],d) for d in DIMENSIONS}
                       for base in models[:2]} for g in models[2:]})
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ('panel','scores','key','approval','response','original','manifest','output'):
        parser.add_argument(name,type=Path)
    a=parser.parse_args()
    def read(path): return json.loads(path.read_bytes())
    hosted=read(DOC/'syntaxfable-codec-panel-hosted-v1.json')
    raw=a.panel.read_bytes(); score_raw=a.scores.read_bytes()
    p.need(p.sha(raw)==hosted['panelSha256'] and p.sha(score_raw)==hosted['reportSha256'],
           'Exact audited panel and scores required')
    panel=json.loads(raw); scores=json.loads(score_raw)
    p.need(scores['panelSha256']==p.sha(raw) and scores['selectedModel'] is None and
           scores['humanAcceptabilityMeasured'] is False,'Score scope')
    ledger=read(DOC/'fixed-fitness-panel-results-v1.json')
    catalogue=read(DOC/'model-catalogue-v1.json')
    rubric=read(DOC/'syntaxfable-codec-review-rubric-v1.json')
    plan_raw=(DOC/'syntaxfable-codec-review-analysis-v1.json').read_bytes()
    p.need(json.loads(plan_raw)['schema']=='BFL-codec-review-analysis/1','Analysis version')
    groups=p.select(panel,ledger,catalogue)
    packet,manifest=p.make_packet(groups,a.key.read_bytes(),p.sha(raw),rubric,read(a.approval),
                                 p.sha(score_raw),p.sha(plan_raw))
    p.need(read(a.original)==packet and read(a.manifest)==manifest,'Original presentation or mapping changed')
    joined=p.read_packet(read(a.response),packet,manifest)
    summary=summarize(joined,scores['rows'],[v['id'] for v in panel['models']],scores['arms'])
    p.private_write(a.output,dict(schema='BFL-codec-review-private-analysis/1',
        panelSha256=p.sha(raw),scoreReportSha256=p.sha(score_raw),
        analysisPlanSha256=p.sha(plan_raw),responseSha256=p.sha(a.response.read_bytes()),
        summary=summary,selectedModel=None,humanMemorabilityMeasured=False,
        limitations='Per-reviewer descriptive pilot only; no consent/identity verification, pooling, inference or selection.'))

if __name__=='__main__':
    main()
