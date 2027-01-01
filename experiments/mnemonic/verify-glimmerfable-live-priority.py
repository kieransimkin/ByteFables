"""Independently audit fresh public fixture receipts and live priority selections."""
import argparse
from hashlib import sha256
from itertools import permutations
import json
import math
from pathlib import Path
import re

DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'
DOMAIN='BFL-glimmerfable-live-priority/1'
OBJECTIVES=('coherent','recallDistinctiveness','semanticDistinctiveness','compactness')
HEADS=OBJECTIVES[:3]+('absurd','diligent')
ORDERS=list(permutations(OBJECTIVES))+[('absurd',*OBJECTIVES),('diligent',*OBJECTIVES)]


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def sha(raw):
    return sha256(raw).hexdigest()


def fixtures():
    result=[]
    for w in (32,33):
        for i in range(32):
            d=f'{DOMAIN}:{w}:{i}'
            result.append(dict(bytes=w,index=i,payload=(sha(d.encode())+sha((d+':extra').encode()))[:2*w]))
    return result


def close(a,b):
    need(type(a) in (int,float) and math.isfinite(a) and abs(a-b)<=1e-12,'Arithmetic mismatch')


def flags(rows):
    accepted=wrong=False
    for r in rows:
        for a in r['attempts']:
            if a['genomeId']!=r['genomeId']:
                accepted |= a['outcome']!='rejected'
                wrong |= a['outcome']=='different-payload'
    return accepted,wrong


def check_profiles(observed,rows,ids):
    need(set(observed)=={'/'.join(o) for o in ORDERS},'Priority roster')
    for order in ORDERS:
        key='/'.join(order)
        def vector(r):
            return tuple(-r['words'] if k=='compactness' else r['scores'][k] for k in order)
        best=max(map(vector,rows))
        winners=[r for r in rows if vector(r)==best]
        rec=observed[key]
        need(rec['ids']==[r['genomeId'] for r in winners] and rec['words']==winners[0]['words'],
             'Priority winner set')
        need(set(rec['meanScores'])==set(HEADS),'Score heads')
        for k in HEADS:
            close(rec['meanScores'][k],math.fsum(r['scores'][k] for r in winners)/len(winners))
        accepted,wrong=flags(winners)
        need(rec['foreignAcceptance'] is accepted and rec['foreignWrongPayload'] is wrong,'Winner risk')


def audit(report,panel,profiles):
    need(report['schema']=='BFL-glimmerfable-live-priority/1' and report['domain']==DOMAIN and
         report['selectedModel'] is None and report['humanMemorabilityMeasured'] is False,'Scope')
    ids=[r['id'] for r in panel['models']]
    need(len(ids)==len(set(ids))==10 and report['models']==panel['models']==profiles['models'],'Roster')
    need(report['orders']==[list(o) for o in ORDERS] and report['scoreHeads']==list(HEADS),'Priority order')
    fs=fixtures()
    need(report['fixtureDigest']==sha(json.dumps(fs,separators=(',',':')).encode()),'Fixture identity')
    expected={(f['bytes'],f['index']):sha(bytes.fromhex(f['payload'])) for f in fs}
    need(len(set(expected.values()))==64,'Distinct fixtures')
    need(report['archivedScoreChecks']==1920 and report['archivedProfileChecks']==3072,'Archived replay receipt')
    rows={(r['genomeId'],r['bytes'],r['index']):r for r in report['rows']}
    need(len(rows)==len(report['rows'])==640 and set(rows)=={(g,w,i) for g in ids for w,i in expected},'Row coverage')
    foreign=dict(rejected=0,**{'same-payload':0,'different-payload':0})
    for (g,w,i),r in rows.items():
        need(r['explicitRecovery'] is True and type(r['words']) is int and r['words']>0 and
             re.fullmatch('[0-9a-f]{64}',r['textSha256']) is not None,'Story receipt')
        need(set(r['scores'])==set(HEADS) and all(type(x) in (int,float) and math.isfinite(x) and 0<=x<=1
             for x in r['scores'].values()),'Finite scores')
        need([a['genomeId'] for a in r['attempts']]==ids,'Decoder order')
        for a in r['attempts']:
            if a['decodedSha256'] is None:
                need(a['decodedBytes'] is None,'Rejected receipt')
                outcome='rejected'
            else:
                need(type(a['decodedBytes']) is int and a['decodedBytes'] in (32,33,256,264) and
                     re.fullmatch('[0-9a-f]{64}',a['decodedSha256']) is not None,'Accepted receipt')
                outcome='same-payload' if a['decodedBytes']==w and a['decodedSha256']==expected[w,i] else 'different-payload'
            need(a['outcome']==outcome,'Outcome')
            if a['genomeId']==g:
                need(outcome=='same-payload','Own recovery')
            else:
                foreign[outcome]+=1
    need(set(report['summary'])=={'32','33'},'Width roster')
    for w in (32,33):
        group=report['summary'][str(w)]
        need(set(group)=={'all','glimmer'},'Pool roster')
        for label,pool in [('all',ids),('glimmer',ids[2:])]:
            rec=group[label];f=rec['fixtures']
            need(rec['ids']==pool and [x['index'] for x in f]==list(range(32)),'Fixture roster')
            for x in f:
                check_profiles(x['profiles'],[rows[g,w,x['index']] for g in pool],pool)
            a=rec['aggregate']
            need(a['fixtures']==32 and a['distinctWinnerMemberships']==sum(
                len({g for r in x['profiles'].values() for g in r['ids']}) for x in f),'Distinct winners')
            need(set(a['byProfile'])=={'/'.join(o) for o in ORDERS},'Summary roster')
            for key,v in a['byProfile'].items():
                selected=[x['profiles'][key] for x in f]
                close(v['meanWords'],math.fsum(x['words'] for x in selected)/32)
                need(v['memberships']=={g:sum(g in x['ids'] for x in selected) for g in pool} and
                     v['tiedFixtures']==sum(len(x['ids'])>1 for x in selected) and
                     v['foreignAcceptanceFixtures']==sum(x['foreignAcceptance'] for x in selected) and
                     v['foreignWrongPayloadFixtures']==sum(x['foreignWrongPayload'] for x in selected),'Profile summary')
                for k in HEADS:
                    close(v['meanScores'][k],math.fsum(x['meanScores'][k] for x in selected)/32)
    return dict(schema='BFL-glimmerfable-live-priority-audit/1',arithmeticMatched=True,storyChecks=640,
                decoderReceiptChecks=6400,foreignDecoderChecks=5760,foreignOutcomes=foreign,
                profileFixtureChecks=3328,profileAggregateChecks=104,
                limitations='Independent receipt and priority arithmetic; archived replay counts are producer receipts, not independently executed live scorers or decoders.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('report','panel','profiles'):
        p.add_argument(k,type=Path)
    a=p.parse_args()
    raw,panel,profiles=(getattr(a,k).read_bytes() for k in ('report','panel','profiles'))
    r=json.loads(raw)
    l=json.loads((DOC/'glimmerfable-profile-recovery-hosted-v1.json').read_bytes())
    need(sha(panel)==r['panelSha256']==l['panelSha256'] and
         sha(profiles)==r['priorityReportSha256']==l['priorityReportSha256'],'Pinned inputs')
    out=audit(r,json.loads(panel),json.loads(profiles))
    out['reportSha256']=sha(raw)
    print(json.dumps(out,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
