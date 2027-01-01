"""Audit additive namespace decomposition and fixed-weight omission arithmetic."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import numpy as np

TOL=1e-12
DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
KEYS=('genomeId','bytes','index','textSha256')


def need(ok,message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def close(a,b):
    if b is None:
        need(a is None,'Undefined quantity')
    else:
        need(type(a) in (int,float) and math.isfinite(a) and abs(a-b)<=TOL,'Arithmetic mismatch')


def verify_parts(support,parts,score):
    need(set(parts)==set(support['byKind']),'Namespace roster')
    n=support['known']
    need(type(n) is int and n>=0 and sum(c['known'] for c in support['byKind'].values())==n,
         'Known occurrence count')
    close(support['replayScore'],score)
    for counts in support['byKind'].values():
        need(type(counts['known']) is int and type(counts['total']) is int and
             0<=counts['known']<=counts['total'],'Namespace counts')
    close(sum(c['total'] for c in support['byKind'].values()),support['total'])
    sums=np.array([v['weightSum'] for v in parts.values()],dtype=float)
    need(np.all(np.isfinite(sums)),'Weight sums')
    total=float(np.sum(sums))
    close(score,total/n if n else 0.)
    close(float(np.sum([v['contribution'] for v in parts.values()])),score)
    for i,(k,v) in enumerate(parts.items()):
        count=support['byKind'][k]['known']
        own=v['weightSum']
        if not count:
            close(own,0.)
        close(v['knownShare'],count/n if n else None)
        close(v['meanKnownWeight'],own/count if count else None)
        close(v['contribution'],own/n if n else 0.)
        remaining=n-count
        omitted=float(np.sum(np.delete(sums,i)))/remaining if remaining else 0.
        close(v['withoutKindScore'],omitted)
        close(v['omissionDelta'],omitted-score)
        need(v['omissionFallback'] is (remaining==0),'Omission fallback')
    return len(parts)


def audit(report,prior,ledger):
    need(report['schema']=='BFL-syntaxfable-codec-contributions/1' and
         report['coverageReproduced'] is True and report['panelFitted'] is False and
         report['selectedModel'] is None and report['humanAcceptabilityMeasured'] is False and
         report['humanMemorabilityMeasured'] is False,'Scope')
    for k in ('panelSha256','featureDigests','trainingBlob','trainingRows','models'):
        need(report[k]==prior[k],'Historical source identity')
    need(report['coverageSummarySha256']==ledger['summaryCanonicalSha256'] and
         report['coverageIntegerProjectionSha256']==ledger['integerProjectionSha256'],'Coverage receipt')
    ids=[r['id'] for r in prior['models']]
    arms=[a for a in prior['arms'] if a!='constant']
    need(len(ids)==len(set(ids))==10 and len(arms)==len(set(arms))==23 and
         report['arms']==arms and len(report['rows'])==len(prior['rows'])==640,'Roster')
    projection=[]
    seen=set()
    part_checks=0
    for r,old in zip(report['rows'],prior['rows'],strict=True):
        need(all(r[k]==old[k] for k in KEYS) and old['scores']['constant']==0.,'Row identity')
        key=tuple(r[k] for k in KEYS[:3])
        need(key not in seen,'Duplicate slot')
        seen.add(key)
        need(set(r['support'])==set(r['contributions'])==set(arms),'Row arms')
        for a in arms:
            need(r['support'][a]['replayScore']==old['scores'][a],'Exact historical score')
            part_checks+=verify_parts(r['support'][a],r['contributions'][a],old['scores'][a])
        projection.append({**{k:r[k] for k in KEYS},
            'support':{a:{k:v[k] for k in ('known','total','byKind')}
                       for a,v in r['support'].items()}})
    digest=sha(json.dumps(projection,sort_keys=True,separators=(',',':')).encode())
    need(digest==ledger['integerProjectionSha256'],'Exact coverage integer projection')
    need(seen=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Slot coverage')
    need(report['scoreReplayChecks']==15360 and set(report['summary'])=={'32','33'},'Replay count')
    group_checks=namespace_checks=0
    for w in (32,33):
        groups=report['summary'][str(w)]
        need(set(groups)=={'all',*ids},'Genome groups')
        for g,records in groups.items():
            rows=[r for r in report['rows'] if r['bytes']==w and (g=='all' or g==r['genomeId'])]
            n=len(rows)
            need(n==(320 if g=='all' else 32) and set(records)==set(arms),'Group roster')
            for a,s in records.items():
                total_known=sum(r['support'][a]['known'] for r in rows)
                need(s['stories']==n and s['knownOccurrences']==total_known,'Group counts')
                close(s['meanScore'],float(np.mean([r['support'][a]['replayScore'] for r in rows])))
                kinds={k for r in rows for k in r['contributions'][a]}
                need(set(s['byKind'])==kinds,'Group namespaces')
                for k,v in s['byKind'].items():
                    pairs=[(r['support'][a],r['contributions'][a][k])
                           for r in rows if k in r['contributions'][a]]
                    known=sum(c['byKind'][k]['known'] for c,_ in pairs)
                    need(v['storiesGenerated']==len(pairs) and
                         v['storiesWithKnown']==sum(c['byKind'][k]['known']>0 for c,_ in pairs) and
                         v['knownOccurrences']==known and
                         v['omissionCreatesFallback']==sum(c['known']>0 and x['omissionFallback']
                                                           for c,x in pairs),'Group namespace counts')
                    close(v['pooledKnownShare'],known/total_known if total_known else None)
                    for field,name in [('contribution','Contribution'),('omissionDelta','OmissionDelta')]:
                        vals=np.array([x[field] for _,x in pairs])
                        close(v['mean'+name],float(np.sum(vals))/n)
                        close(v['meanAbsolute'+name],float(np.sum(np.abs(vals)))/n)
                    namespace_checks+=1
                close(float(np.sum([v['meanContribution'] for v in s['byKind'].values()])),s['meanScore'])
                group_checks+=1
    return dict(schema='BFL-syntaxfable-codec-contribution-audit/1',rows=640,
        scoreReplayChecks=15360,coverageIntegerProjectionMatched=True,
        rowNamespaceChecks=part_checks,groupArmChecks=group_checks,groupNamespaceChecks=namespace_checks,
        arithmeticMatched=True,limitations='Arithmetic on emitted weight sums and counts, not independent feature extraction or causal attribution.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('report',type=Path)
    p.add_argument('scores',type=Path)
    args=p.parse_args()
    raw,score_raw=args.report.read_bytes(),args.scores.read_bytes()
    report=json.loads(raw)
    ledger=json.loads((DOC/'syntaxfable-codec-coverage-hosted-v1.json').read_bytes())
    need(sha(score_raw)==report['scoreReportSha256']==ledger['scoreReportSha256'],'Historical score bytes')
    result=audit(report,json.loads(score_raw),ledger)
    result.update(reportSha256=sha(raw),scoreReportSha256=sha(score_raw))
    print(json.dumps(result,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
