"""Descriptive matched-payload ordering sensitivity of existing frozen scores."""
import argparse
import hashlib
import itertools
import json
import math
from pathlib import Path

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
TOL=1e-12
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')
LABELS=('lower','tied','higher')


def need(ok,message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def ranks(values):
    order=sorted(range(len(values)),key=values.__getitem__)
    result=[0.]*len(values)
    i=0
    while i<len(order):
        j=i+1
        while j<len(order) and values[order[i]]==values[order[j]]:
            j+=1
        for k in order[i:j]:
            result[k]=(i+j+1)/2
        i=j
    return result


def rho(x,y):
    need(len(x)==len(y),'Rank lengths')
    if len(x)<2:
        return None
    mean=(len(x)+1)/2
    a=[v-mean for v in ranks(x)]
    b=[v-mean for v in ranks(y)]
    den=math.sqrt(math.fsum(v*v for v in a)*math.fsum(v*v for v in b))
    return math.fsum(v*w for v,w in zip(a,b,strict=True))/den if den else None


def outcome(delta):
    return 2 if delta>TOL else 0 if delta< -TOL else 1


def transitions(pairs,full,omitted):
    matrix=[[0]*3 for _ in range(3)]
    for left,right in pairs:
        i=outcome(full[left]-full[right])
        j=outcome(omitted[left]-omitted[right])
        matrix[i][j]+=1
    n=sum(map(sum,matrix))
    return dict(pairs=n,matrix=matrix,
        unchanged=sum(matrix[i][i] for i in range(3)),
        reversedStrict=matrix[0][2]+matrix[2][0],
        strictToTie=matrix[0][1]+matrix[2][1],
        tieToStrict=matrix[1][0]+matrix[1][2])


def diagnostic(rows,ids,arm,kind):
    full=[r['support'][arm]['replayScore'] for r in rows]
    parts=[r['contributions'][arm].get(kind) for r in rows]
    omitted=[v['withoutKindScore'] if v is not None else x
             for x,v in zip(full,parts,strict=True)]
    index={(r['genomeId'],r['index']):i for i,r in enumerate(rows)}
    all_pairs=[(index[g,i],index[h,i]) for i in range(32)
               for g,h in itertools.combinations(ids,2)]
    # Compare each finalist against each baseline, retaining the matched public fixture.
    comparisons={g:{base:transitions([(index[g,i],index[base,i]) for i in range(32)],
                                    full,omitted) for base in ids[:2]} for g in ids[2:]}
    correlations={}
    for k in PROXIES:
        y=[r['historicalProxies'][k] for r in rows]
        a,b=rho(full,y),rho(omitted,y)
        correlations[k]=dict(full=a,omitted=b,delta=b-a if a is not None and b is not None else None)
    return dict(stories=len(rows),generatedStories=sum(v is not None for v in parts),
        newlyFallback=sum(v is not None and v['omissionFallback'] and
                          r['support'][arm]['known']>0 for r,v in zip(rows,parts,strict=True)),
        meanAbsoluteScoreChange=math.fsum(abs(a-b) for a,b in zip(full,omitted,strict=True))/len(rows),
        fullOmittedSpearman=rho(full,omitted),proxyAssociations=correlations,
        allMatchedPairs=transitions(all_pairs,full,omitted),byFinalist=comparisons)


def evaluate(contributions,prior):
    need(contributions['schema']=='BFL-syntaxfable-codec-contributions/1' and
         contributions['coverageReproduced'] is True and contributions['selectedModel'] is None and
         contributions['panelFitted'] is False and contributions['humanAcceptabilityMeasured'] is False,
         'Source scope')
    ids=[v['id'] for v in prior['models']]
    arms=[a for a in prior['arms'] if a!='constant']
    need(len(ids)==len(set(ids))==10 and len(arms)==len(set(arms))==23 and
         contributions['models']==prior['models'] and contributions['arms']==arms,'Roster')
    need(len(contributions['rows'])==len(prior['rows'])==640,'Row coverage')
    joined=[]
    seen=set()
    for r,s in zip(contributions['rows'],prior['rows'],strict=True):
        keys=('genomeId','bytes','index','textSha256')
        need(all(r[k]==s[k] for k in keys),'Row identity')
        slot=tuple(r[k] for k in keys[:3])
        need(slot not in seen,'Duplicate slot')
        seen.add(slot)
        need(set(r['support'])==set(r['contributions'])==set(arms),'Arm roster')
        need(s['scores']['constant']==0.,'Constant')
        need(all(r['support'][a]['replayScore']==s['scores'][a] for a in arms),'Score replay')
        need(set(s['historicalProxies'])==set(PROXIES),'Proxy roster')
        joined.append(dict(**r,historicalProxies=s['historicalProxies']))
    need(seen=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Complete slots')
    summary={}
    for w in (32,33):
        rows=[r for r in joined if r['bytes']==w]
        summary[str(w)]={}
        for a in arms:
            kinds=sorted({k for r in rows for k in r['contributions'][a]})
            summary[str(w)][a]={k:diagnostic(rows,ids,a,k) for k in kinds}
    return dict(summary=summary,models=prior['models'],arms=arms,
                outcomeOrder=list(LABELS),tieTolerance=TOL)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('contributions',type=Path)
    p.add_argument('scores',type=Path)
    args=p.parse_args()
    raw,score_raw=args.contributions.read_bytes(),args.scores.read_bytes()
    ledger=json.loads((DOC/'syntaxfable-codec-contributions-hosted-v1.json').read_bytes())
    need(sha(raw)==ledger['reportSha256'] and sha(score_raw)==ledger['scoreReportSha256'],
         'Exact audited inputs required')
    result=evaluate(json.loads(raw),json.loads(score_raw))
    result.update(schema='BFL-syntaxfable-codec-omission-sensitivity/1',
        contributionReportSha256=sha(raw),scoreReportSha256=sha(score_raw),
        selectedModel=None,refitted=False,humanAcceptabilityMeasured=False,
        humanMemorabilityMeasured=False,
        limitations='Hypothetical fixed-weight omission on related public stories; proxy and matched-payload diagnostics only, no independent samples or causal importance.')
    print(json.dumps(result,sort_keys=True,separators=(',',':')))


if __name__=='__main__':
    main()
