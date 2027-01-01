"""Independently reconcile public recovery receipts and priority winner coverage.

Checks reported decoder results and arithmetic, not a second decoder implementation.
"""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
OUTCOMES=('rejected','same-payload','different-payload')


def need(ok,message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return sha256(raw).hexdigest()


def fixture(w,i):
    domain=f'BFL-glimmerfable-fixed-panel/1:{w}:{i}'
    return bytes.fromhex((sha(domain.encode())+sha((domain+':extra').encode()))[:2*w])


def tally(values):
    counts=Counter(values)
    return {k:counts[k] for k in OUTCOMES}


def audit(report,panel,profiles):
    need(report['schema']=='BFL-glimmerfable-profile-recovery/1' and
         report['explicitGenomeIdRequired'] is True and report['selectedModel'] is None and
         report['humanMemorabilityMeasured'] is False,'Scope')
    models=panel['models'];ids=[m['id'] for m in models]
    need(len(ids)==len(set(ids))==10 and report['models']==models==profiles['models'],'Roster')
    source={(r['genomeId'],r['bytes'],r['index']):r for r in panel['rows']}
    rows={(r['genomeId'],r['bytes'],r['index']):r for r in report['rows']}
    slots={(g,w,i) for w in (32,33) for i in range(32) for g in ids}
    need(len(source)==len(panel['rows'])==len(rows)==len(report['rows'])==640 and
         set(rows)==set(source)==slots,'Slot coverage')
    attempts={}
    for key,r in rows.items():
        g,w,i=key
        original=source[key]
        need(r['textSha256']==original['textSha256']==sha(original['text'].encode()) and
             r['words']==original['words']==len(original['text'].split()) and
             r['explicitRecovery'] is True,'Source text and explicit recovery')
        need([a['genomeId'] for a in r['attempts']]==ids,'Decoder roster')
        expected=sha(fixture(w,i))
        outcomes={}
        for a in r['attempts']:
            if a['decodedSha256'] is None:
                need(a['decodedBytes'] is None,'Rejected receipt')
                outcome='rejected'
            else:
                need(type(a['decodedBytes']) is int and a['decodedBytes'] in (32,33,256,264) and
                     re.fullmatch(r'[0-9a-f]{64}',a['decodedSha256']) is not None,'Accepted receipt')
                outcome='same-payload' if a['decodedBytes']==w and a['decodedSha256']==expected else 'different-payload'
            need(a['outcome']==outcome,'Outcome classification')
            outcomes[a['genomeId']]=outcome
        need(outcomes[g]=='same-payload','Own decoder')
        attempts[key]=outcomes
    memberships=unique_checks=0
    need(set(report['summary'])=={'32','33'},'Width summary')
    for w in (32,33):
        observed=report['summary'][str(w)]
        cohort=[(g,w,i) for g in ids for i in range(32)]
        need(observed['stories']==observed['explicitRoundTrips']==320 and
             observed['crossAttempts']==2880,'Width counts')
        need(observed['crossOutcomes']==tally(attempts[k][h] for k in cohort for h in ids if h!=k[0]),
             'Cross totals')
        need(observed['byEncoder']=={g:{h:tally(attempts[g,w,i][h] for i in range(32))
             for h in ids if h!=g} for g in ids},'Directed cross matrix')
        need(set(observed['groups'])=={'all','glimmer'},'Profile pools')
        for label,pool in [('all',ids),('glimmer',ids[2:])]:
            group=profiles['summary'][str(w)][label]
            need(group['ids']==pool and [f['index'] for f in group['fixtures']]==list(range(32)),'Pool')
            unique=set();members=0
            for f in group['fixtures']:
                need(len(f['profiles'])==24,'Priority count')
                for p in f['profiles'].values():
                    need(p['ids'] and len(p['ids'])==len(set(p['ids'])),'Tied selection set')
                    for g in p['ids']:
                        key=(g,w,f['index'])
                        need(g in pool and key in rows,'Winner slot')
                        need(source[key]['words']==p['words'] and
                             source[key]['historicalProxies']==p['objectives'],'Winner objectives')
                        unique.add(key);members+=1
            foreign=lambda key,wrong: any(d!=key[0] and
                (o=='different-payload' if wrong else o!='rejected')
                for d,o in attempts[key].items())
            expected=dict(profileChecks=768,winnerMembershipChecks=members,
                uniqueWinningStories=len(unique),
                uniqueWinnersWithForeignAcceptance=sum(foreign(k,False) for k in unique),
                uniqueWinnersWithForeignWrongPayload=sum(foreign(k,True) for k in unique))
            need(len(unique)==group['aggregate']['distinctWinnerMemberships'] and
                 observed['groups'][label]==expected,'Profile recovery totals')
            memberships+=members;unique_checks+=len(unique)
    return dict(schema='BFL-glimmerfable-profile-recovery-audit/1',
        arithmeticMatched=True,storyChecks=640,decoderReceiptChecks=6400,
        foreignDecoderChecks=5760,profileChecks=3072,winnerMembershipChecks=memberships,
        uniqueWinnerPoolChecks=unique_checks,
        limitations='Independent receipt/digest accounting, not independent codec execution or universal recovery proof.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('report','panel','profiles'):
        p.add_argument(name,type=Path)
    a=p.parse_args()
    raw,panel,profiles=(getattr(a,k).read_bytes() for k in ('report','panel','profiles'))
    report=json.loads(raw)
    p_ledger=json.loads((DOC/'syntaxfable-codec-panel-hosted-v1.json').read_bytes())
    q_ledger=json.loads((DOC/'glimmerfable-priority-profiles-hosted-v1.json').read_bytes())
    need(sha(panel)==report['panelSha256']==p_ledger['panelSha256'] and
         sha(profiles)==report['priorityReportSha256']==q_ledger['reportSha256'],'Pinned inputs')
    result=audit(report,json.loads(panel),json.loads(profiles))
    result['reportSha256']=sha(raw)
    print(json.dumps(result,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
