"""Prepare and verify an owner-authorized, score-blind public codec review.

No network, recruitment, response submission or real secret input.
A key and approved local governance record are required for real packets.
"""
import argparse
import hashlib
import hmac
import json
import os
from pathlib import Path

DIMENSIONS=('grammar','coherence','absurdity','clarity')
ROOT=Path(__file__).resolve().parents[2]
DOC=ROOT/'docs/research-paper'
INDICES=range(4)
SCHEMA='BFL-codec-review-packet/1'


def need(ok,message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def canonical(x):
    return json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()


def keyed(key,domain,value):
    return hmac.new(key,domain.encode()+b'\0'+value.encode(),hashlib.sha256).hexdigest()


def select(panel,ledger,catalogue):
    need(panel['schema']=='BFL-syntaxfable-codec-panel/1','Panel schema')
    need(panel['source']=={k:ledger['source'][k] for k in
         ('reportSha256','lockSha256','fixtureDigest')},'Historical panel identity')
    ids=[v['genomeId'] for v in catalogue['families'][0]['versions']]+[v['id'] for v in ledger['candidates']]
    need(len(ids)==len(set(ids))==10 and [v['id'] for v in panel['models']]==ids,'Frozen roster')
    expected={(g,w,i) for g in ids for w in (32,33) for i in range(32)}
    seen=set()
    groups={}
    for r in panel['rows']:
        g,w,i=r['genomeId'],r['bytes'],r['index']
        k=(g,w,i)
        need(k in expected and k not in seen,'Fixture identity')
        seen.add(k)
        need(r['fixture']==f'{w}:{i}' and isinstance(r['text'],str) and
             sha(r['text'].encode())==r['textSha256'] and len(r['text'].split())==r['words'],'Text identity')
        if i not in INDICES:
            continue
        model=panel['models'][ids.index(g)]
        need(r['family']==model['family'] and r['role']==model['role'],'Model identity')
        item=groups.setdefault(r['textSha256'],dict(text=r['text'],slots=[]))
        need(item['text']==r['text'],'Text digest collision')
        item['slots'].append(dict(genomeId=g,bytes=w,index=i))
    need(seen==expected and len(panel['rows'])==640,'Full panel coverage')
    need(sum(len(v['slots']) for v in groups.values())==80,'Pilot slot coverage')
    return groups


def review_scope(panel_sha,rubric,score_sha,plan_sha):
    for digest in (panel_sha,score_sha,plan_sha):
        need(isinstance(digest,str) and len(digest)==64 and
             all(c in '0123456789abcdef' for c in digest),'Scope digest')
    return dict(panelSha256=panel_sha,rubricSha256=sha(canonical(rubric)),
                scoreReportSha256=score_sha,analysisPlanSha256=plan_sha)


def approval_check(approval,scope):
    # Local declaration is a necessary process guard, not external proof of approval.
    need(set(approval)==set(scope)|{'schema','ownerApproved',
                         'consentProcessApproved','governanceApproved','screeningPolicy','approvalReference'},
         'Approval declaration keys')
    need(approval['schema']=='BFL-codec-review-approval/2' and
         all(approval[k]==v for k,v in scope.items()),
         'Approval scope')
    need(all(approval[k] is True for k in ('ownerApproved','consentProcessApproved','governanceApproved')),
         'Owner, consent and governance approval required')
    need(approval['screeningPolicy']=='include-all-or-stop','No unapproved stimulus exclusions')
    need(isinstance(approval['approvalReference'],str) and bool(approval['approvalReference'].strip()),
         'Approval reference required')


def make_packet(groups,key,panel_sha,rubric,approval,score_sha,plan_sha):
    need(type(key) is bytes and len(key)==32,'Use a 32-byte private reviewer key')
    scope=review_scope(panel_sha,rubric,score_sha,plan_sha)
    approval_check(approval,scope)
    ids={d:keyed(key,'item',d) for d in groups}
    need(len(set(ids.values()))==len(groups),'Opaque ID collision')
    order=sorted(groups,key=lambda d:keyed(key,'order',d))
    items=[dict(itemId=ids[d],text=groups[d]['text'],
               ratings={k:None for k in DIMENSIONS}) for d in order]
    packet=dict(schema=SCHEMA,rubric=rubric,items=items)
    # Bind the exact presentation excluding the blank ratings.
    presentation=dict(schema=SCHEMA,rubric=rubric,
                      items=[{k:v for k,v in r.items() if k!='ratings'} for r in items])
    manifest=dict(schema='BFL-codec-review-private-manifest/2',**scope,
                  approvalSha256=sha(canonical(approval)),
                  keyCommitment=keyed(key,'commitment',panel_sha),
                  presentationSha256=sha(canonical(presentation)),slots=80,
                  items=[dict(itemId=ids[d],textSha256=d,slots=groups[d]['slots']) for d in order])
    return packet,manifest


def read_packet(response,expected,manifest):
    need(set(response)==set(expected)=={'schema','rubric','items'} and
         response['schema']==expected['schema']==SCHEMA and response['rubric']==expected['rubric'],
         'Packet identity')
    need(manifest['schema']=='BFL-codec-review-private-manifest/2','Manifest schema')
    need(len(response['items'])==len(expected['items'])==len(manifest['items']),'Item coverage')
    presentation=dict(schema=SCHEMA,rubric=expected['rubric'],
                      items=[{k:v for k,v in r.items() if k!='ratings'} for r in expected['items']])
    need(sha(canonical(presentation))==manifest['presentationSha256'],'Presentation digest')
    joined=[]
    seen=set()
    seen_slots=set()
    for actual,original,entry in zip(response['items'],expected['items'],manifest['items'],strict=True):
        need(set(actual)==set(original)=={'itemId','text','ratings'} and
             actual['itemId']==original['itemId']==entry['itemId'] and
             actual['text']==original['text'] and sha(actual['text'].encode())==entry['textSha256'],
             'Item identity, order or text changed')
        need(actual['itemId'] not in seen,'Duplicate item')
        seen.add(actual['itemId'])
        need(set(actual['ratings'])==set(DIMENSIONS),'Rating dimensions')
        for value in actual['ratings'].values():
            need(value is None or value=='uncertain' or type(value) is int and 1<=value<=5,
                 'Rating must be 1–5, null or uncertain')
        for s in entry['slots']:
            key=(s['genomeId'],s['bytes'],s['index'])
            need(key not in seen_slots and s['bytes'] in (32,33) and s['index'] in INDICES,'Slot identity')
            seen_slots.add(key)
        joined.append(dict(itemId=entry['itemId'],textSha256=entry['textSha256'],
                           slots=entry['slots'],ratings=actual['ratings']))
    need(len(seen_slots)==manifest['slots']==80,'Slot coverage')
    return joined


def private_write(path,data):
    # Exclusive creation, private file mode on POSIX. Operator must secure directory/ACLs.
    fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,'w',encoding='utf-8') as f:
        json.dump(data,f,ensure_ascii=False,indent=2)
        f.write('\n')


def readiness(panel_raw,score_raw,audit_raw,hosted,ledger,catalogue,rubric,plan_raw):
    need(sha(panel_raw)==hosted['panelSha256'] and
         sha(score_raw)==hosted['reportSha256'] and sha(audit_raw)==hosted['auditSha256'],
         'Exact audited public artifacts required')
    panel,scores,audit=map(json.loads,(panel_raw,score_raw,audit_raw))
    need(json.loads(plan_raw)['schema']=='BFL-codec-review-analysis/1','Analysis version')
    need(scores['schema']=='BFL-syntaxfable-codec-panel-scores/1' and
         scores['panelSha256']==sha(panel_raw) and scores['selectedModel'] is None and
         scores['humanAcceptabilityMeasured'] is False,'Score scope')
    need(audit['schema']=='BFL-syntaxfable-codec-panel-audit/1' and
         audit['reportSha256']==sha(score_raw) and audit['panelSha256']==sha(panel_raw) and
         audit['scoreArithmeticMatched'] is True,'Audit scope')
    groups=select(panel,ledger,catalogue)
    need(len(groups)==80,'Analysis v1 requires 80 distinct stories')
    need(len(scores['arms'])==len(set(scores['arms']))==24 and len(scores['rows'])==640,
         'Score coverage')
    need(audit['sourceRowsMatched']==640 and audit['finiteScoreChecks']==15360 and
         audit['armModelWidthSummaries']==480 and audit['pairedSummaries']==960 and
         audit['proxyCorrelations']==144,'Audit coverage')
    scope=review_scope(sha(panel_raw),rubric,sha(score_raw),sha(plan_raw))
    return dict(schema='BFL-codec-review-readiness/1',scope=scope,
        auditSha256=sha(audit_raw),panelStories=640,pilotSlots=80,distinctPilotStories=80,
        scoringArms=24,technicalInputsVerified=True,approvalGranted=False,
        packetGenerated=False,ratingsCollected=False,
        approvalTemplate=dict(schema='BFL-codec-review-approval/2',**scope,
            ownerApproved=False,consentProcessApproved=False,governanceApproved=False,
            screeningPolicy='include-all-or-stop',approvalReference=''),
        limitations='Technical readiness only; obtain actual approvals, consent and screening before use.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    sub=p.add_subparsers(dest='command',required=True)
    preflight=sub.add_parser('preflight')
    for name in ('panel','scores','audit'):
        preflight.add_argument(name,type=Path)
    create=sub.add_parser('prepare')
    for name in ('panel','key','approval','output'):
        create.add_argument(name,type=Path)
    check=sub.add_parser('validate')
    for name in ('panel','key','approval','response','original','manifest','output'):
        check.add_argument(name,type=Path)
    a=p.parse_args()
    if a.command=='preflight':
        read=lambda name: json.loads((DOC/name).read_bytes())
        receipt=readiness(a.panel.read_bytes(),a.scores.read_bytes(),a.audit.read_bytes(),
            read('syntaxfable-codec-panel-hosted-v1.json'),read('fixed-fitness-panel-results-v1.json'),
            read('model-catalogue-v1.json'),read('syntaxfable-codec-review-rubric-v1.json'),
            (DOC/'syntaxfable-codec-review-analysis-v1.json').read_bytes())
        print(json.dumps(receipt,indent=2,sort_keys=True))
        return
    if a.command in ('prepare','validate'):
        raw=a.panel.read_bytes()
        hosted=json.loads((DOC/'syntaxfable-codec-panel-hosted-v1.json').read_bytes())
        need(sha(raw)==hosted['panelSha256'],'Exact audited public panel required')
        panel=json.loads(raw)
        ledger=json.loads((DOC/'fixed-fitness-panel-results-v1.json').read_bytes())
        catalogue=json.loads((DOC/'model-catalogue-v1.json').read_bytes())
        rubric=json.loads((DOC/'syntaxfable-codec-review-rubric-v1.json').read_bytes())
        groups=select(panel,ledger,catalogue)
        plan_raw=(DOC/'syntaxfable-codec-review-analysis-v1.json').read_bytes()
        need(json.loads(plan_raw)['schema']=='BFL-codec-review-analysis/1','Analysis version')
        packet,manifest=make_packet(groups,a.key.read_bytes(),sha(raw),rubric,
            json.loads(a.approval.read_bytes()),hosted['reportSha256'],sha(plan_raw))
        if a.command=='prepare':
            a.output.mkdir(mode=0o700,parents=False,exist_ok=False)
            private_write(a.output/'reviewer-packet.json',packet)
            private_write(a.output/'private-manifest.json',manifest)
        else:
            need(json.loads(a.original.read_bytes())==packet,'Original packet differs from rederived presentation')
            need(json.loads(a.manifest.read_bytes())==manifest,'Private manifest differs from rederived slot mapping')
            joined=read_packet(json.loads(a.response.read_bytes()),packet,manifest)
            private_write(a.output,dict(schema='BFL-codec-review-private-joined/1',items=joined,
                        limitations='Unverified reviewer declaration; no identity, approval or consent proof. No analysis or submission.'))


if __name__=='__main__':
    main()
