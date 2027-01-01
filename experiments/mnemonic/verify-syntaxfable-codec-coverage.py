"""Independently audit occurrence accounting and historical score replay."""
import argparse
from fractions import Fraction
import hashlib
import json
import math
from pathlib import Path

TOL=1e-12
DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'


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
             abs(actual-float(expected))<=TOL,'Metric arithmetic')


def check_counts(c):
    need(set(c)=={'total','known'} and type(c['total']) is int and
         type(c['known']) is int and 0<=c['known']<=c['total'],'Occurrence counts')


def audit(report,prior):
    need(report['schema']=='BFL-syntaxfable-codec-coverage/1' and
         report['panelFitted'] is False and report['selectedModel'] is None and
         report['humanAcceptabilityMeasured'] is False and
         report['humanMemorabilityMeasured'] is False,'Scope')
    need(report['panelSha256']==prior['panelSha256'] and
         report['featureDigests']==prior['featureDigests'] and
         report['trainingBlob']==prior['trainingBlob'] and report['trainingRows']==8551 and
         report['models']==prior['models'],'Source identity')
    ids=[v['id'] for v in prior['models']]
    arms=[a for a in prior['arms'] if a!='constant']
    need(len(ids)==len(set(ids))==10 and len(arms)==len(set(arms))==23 and
         report['arms']==arms and report['constantExcludedFromCoverage'] is True,'Roster')
    need(len(report['rows'])==len(prior['rows'])==640,'Row coverage')
    seen=set()
    all_kinds=set()
    max_delta=0.
    for r,old in zip(report['rows'],prior['rows'],strict=True):
        keys=('genomeId','bytes','index','textSha256')
        need(set(r)==set(keys)|{'support'} and all(r[k]==old[k] for k in keys),'Row binding')
        key=(r['genomeId'],r['bytes'],r['index'])
        need(key not in seen,'Duplicate slot')
        seen.add(key)
        need(set(r['support'])==set(arms) and old['scores']['constant']==0.,'Row arms')
        for a,v in r['support'].items():
            need(set(v)=={'total','known','byKind','replayScore'},'Support record')
            check_counts({k:v[k] for k in ('total','known')})
            for kind,c in v['byKind'].items():
                need(isinstance(kind,str) and len(kind)>0,'Feature namespace')
                check_counts(c)
                need(c['total']>0,'Empty namespace')
                all_kinds.add(kind)
            need(all(sum(c[k] for c in v['byKind'].values())==v[k]
                     for k in ('total','known')),'Namespace accounting')
            close(v['replayScore'],old['scores'][a])
            if not v['known']:
                need(v['replayScore']==0.,'No-known fallback')
            max_delta=max(max_delta,abs(v['replayScore']-old['scores'][a]))
    need(seen=={(g,w,i) for g in ids for w in (32,33) for i in range(32)},'Complete slots')
    close(report['maxScoreDelta'],max_delta)
    need(report['scoreReplayChecks']==640*24,'Replay count')
    groups_checked=0
    need(set(report['summary'])=={'32','33'},'Width roster')
    for w in (32,33):
        cohort=[r for r in report['rows'] if r['bytes']==w]
        group_records=report['summary'][str(w)]
        need(set(group_records)=={'all',*ids},'Genome roster')
        for g,by_arm in group_records.items():
            need(set(by_arm)==set(arms),'Group arm roster')
            sample=[r for r in cohort if g=='all' or r['genomeId']==g]
            need(len(sample)==(320 if g=='all' else 32),'Group coverage')
            for a,s in by_arm.items():
                values=[r['support'][a] for r in sample]
                total=sum(v['total'] for v in values)
                known=sum(v['known'] for v in values)
                active=[v for v in values if v['total']>0]
                expected=dict(rows=len(sample),total=total,known=known,unknown=total-known,
                    storiesWithFeatures=len(active),noGeneratedFeatures=len(sample)-len(active),
                    noKnownFeatures=sum(v['known']==0 for v in values),
                    noKnownDespiteGenerated=sum(v['known']==0 for v in active))
                for k,x in expected.items():
                    need(type(s[k]) is int and s[k]==x,'Group integer count')
                close(s['pooledCoverage'],Fraction(known,total) if total else None)
                close(s['meanStoryCoverage'],sum((Fraction(v['known'],v['total']) for v in active),
                     Fraction(0))/len(active) if active else None)
                kinds={k for v in values for k in v['byKind']}
                need(set(s['byKind'])==kinds,'Group namespace roster')
                for k,c in s['byKind'].items():
                    check_counts(c)
                    need(all(c[f]==sum(v['byKind'].get(k,{}).get(f,0) for v in values)
                             for f in ('total','known')),'Group namespace count')
                groups_checked+=1
    return dict(schema='BFL-syntaxfable-codec-coverage-audit/1',rows=640,
        scoreReplayChecks=15360,nonconstantRowArmChecks=640*23,
        groupArmChecks=groups_checked,featureNamespaces=sorted(all_kinds),
        maxScoreDelta=max_delta,arithmeticMatched=True,
        limitations='Audit of emitted counts, source binding and replay scores; no independent feature extraction.')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('coverage',type=Path)
    parser.add_argument('scores',type=Path)
    a=parser.parse_args()
    raw=a.coverage.read_bytes()
    score_raw=a.scores.read_bytes()
    report=json.loads(raw)
    hosted=json.loads((DOC/'syntaxfable-codec-panel-hosted-v1.json').read_bytes())
    need(sha(score_raw)==report['scoreReportSha256']==hosted['reportSha256'],'Historical score bytes')
    result=audit(report,json.loads(score_raw))
    result.update(coverageSha256=sha(raw),scoreReportSha256=sha(score_raw))
    print(json.dumps(result,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
