"""Independent stored-evidence audit of the fixed proposal-pool pilot."""
import argparse
import hashlib
import json
import math
from pathlib import Path

DOMAIN = 'BFL-glimmerfable-proposal-pool-screening/1'
REPORT_SHA = '9b02531cfe36c132cbf4c69e9bdc69bc53e66728806e8287a97e05082f02503e'
SEEDS = (1296452353, 1296452354)
DEV = ('development-a', 'development-b')
HELD = ('assessment-a', 'assessment-b')
WIDTHS = ('32', '33')
HEADS = ('coherent', 'absurd', 'diligent')
METRICS = (*HEADS, 'recallDistinctiveness', 'semanticDistinctiveness')
COUNTS = {'gate': 2, **dict.fromkeys(DEV, 4), **dict.fromkeys(HELD, 8)}
CAPS = [{'size': s, 'maxWords': w} for s,w in ((32,23),(33,24),(256,163),(264,168))]
ARMS = [{'id': g+'-'+m, 'goal': g, 'method': m} for g in ('absurd','diligent') for m in ('random','screened')]


def need(ok, message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode()


def read(path, digest=None):
    raw = path.read_bytes()
    need(digest is None or sha(raw) == digest, 'Digest mismatch: '+path.name)
    return json.loads(raw)


def close(a,b):
    return type(a) in (float,int) and math.isclose(a,b,abs_tol=1e-12,rel_tol=0)


def mean(xs):
    total = 0.0
    for x in xs:
        total += x
    return total/len(xs)


def scores(d, keys):
    need(set(d)==set(keys) and all(type(x) in (int,float) and math.isfinite(x) and 0<=x<=1 for x in d.values()), 'Score range/keys')


def objective(row,ref,goal):
    for r in (row,ref):
        need(set(r['development'])==set(DEV), 'Development panels')
        for p in DEV:
            need(set(r['development'][p])==set(WIDTHS), 'Development widths')
            for w in WIDTHS:
                scores(r['development'][p][w],HEADS)
    def delta(k):
        return [row['development'][p][w][k]-ref['development'][p][w][k] for p in DEV for w in WIDTHS]
    ds,cs=delta(goal),delta('coherent')
    return {'eligible':min(ds)>=-.02 and min(cs)>=-.02,'worst':min(ds),'mean':mean(ds),
            'worstCoherence':min(cs),'targetDeltas':ds,'coherenceDeltas':cs}


def choose(rows,ref,goal):
    best=ref
    for row in rows:
        a,b=objective(row,ref,goal),objective(best,ref,goal)
        if a['eligible'] and (a['mean'],a['worst'])>(b['mean'],b['worst']):
            best=row
    return best


def check_edit(parent,row,proposal):
    edit=row['edit']; a,b=edit['edges']; sample=proposal['samples'][row['index']]
    need(edit['changedRanks']==2 and a['before']==b['after'] and b['before']==a['after']
         and a['before']!=b['before'] and a['sentence']==b['sentence'] and a['node']!=b['node']
         and {sample['x'],sample['y']}=={a['before'],b['before']},'Reciprocal sample')
    edges=[]
    for e in (a,b):
        node=parent['resources']['sentences'][e['sentence']]['graph']['nodes'][e['node']]
        edge=node['edges'][e['index']]
        need(edge['to']==edit['to'] and len(edge['words'])==e['words'] and edge['words'][e['rank']]==e['before']
             and all(e['after'] not in x['words'] for x in node['edges']),'Edit precondition')
        edges.append(edge['words'])
    left,right=map(set,edges); shared,union=len(left&right),len(left|right)
    need(shared==edit['shared']==proposal['shared'] and union==edit['union']==proposal['union']
         and 2*shared>=union and min(map(len,edges))>1 and 2*min(map(len,edges))>=max(map(len,edges)),'Edge compatibility')
    try:
        for words,e in zip(edges,(a,b)):
            words[e['rank']]=e['after']
        need(sha(canonical(parent))==row['id'],'Sample genome identity')
    finally:
        for words,e in zip(edges,(a,b)):
            words[e['rank']]=e['before']


def gate(row,ref):
    c,v=row['certificate'],row['validation']
    need(c['status']=='construction-verified' and c['checksumBits']==32
         and c['scheme']==ref['certificate']['scheme']=='mixed-width-distinct-permutation+payload-block-spread'
         and [{'size':s['size'],'maxWords':s['maxWords']} for s in c['sizes']]==CAPS
         and [s['capacity'] for s in c['sizes']]==[s['capacity'] for s in ref['certificate']['sizes']]
         and v['tests']==16 and type(v['mutations']) is int and v['mutations']>0 and v['mutationAccepts']==0,'Recorded native gate')


def assessment(q):
    need(set(q)==set(HELD),'Assessment panels')
    for p in HELD:
        need(set(q[p]['means'])==set(q[p]['rows'])==set(WIDTHS),'Assessment widths')
        for w in WIDTHS:
            rows=q[p]['rows'][w]
            need(len(rows)==8,'Assessment count')
            scores(q[p]['means'][w],METRICS)
            for r in rows:
                need(len(r['storySha256'])==64 and all(c in '0123456789abcdef' for c in r['storySha256']),'Story digest')
                scores(r['scores'],METRICS)
            for k in METRICS:
                need(close(q[p]['means'][w][k],mean([r['scores'][k] for r in rows])),'Assessment mean')


def audit(directory):
    report=read(directory/'report.json',REPORT_SHA)
    need(report['schema']==DOMAIN and report['config']=={'seeds':list(SEEDS),'arms':ARMS,'counts':COUNTS,'samplesPerPool':16,'maxFullGateAttemptsPerArm':1},'Pinned configuration')
    need(report['selectedModel'] is None and report['admittedSources']==0 and report['humanMemorabilityMeasured'] is False,'Scope')
    ref_id=report['source']['referenceId']; parent=read(directory/(ref_id+'.genome.json'),report['source']['referenceFileSha256'])
    need(sha(canonical(parent))==ref_id,'Reference canonical identity')
    need([r['seed'] for r in report['runs']]==list(SEEDS),'Seed coverage')
    genomes={ref_id}; slots=0; assessed=0; gate_count=0; paired=[]
    for run in report['runs']:
        seed=run['seed']; lock=read(directory/f'lock-{seed}.json',run['lockSha256']); ref=lock['reference']
        need(lock['seed']==seed and lock['schema']==DOMAIN and ref['id']==ref_id and ref['status']=='qualified','Lock identity')
        gate(ref,ref)
        need(lock['rngSeed']==int(sha(f'{DOMAIN}:{seed}:pool:rng'.encode())[:8],16),'RNG receipt')
        proposal=lock['proposal']; rows=lock['rows']; idx=proposal['randomIndex']
        need(proposal['status']=='proposed' and idx==proposal['selectedIndex'] and type(idx) is int and 0<=idx<16
             and len(proposal['samples'])==16 and [r['index'] for r in rows]==list(range(16)),'Sample coverage')
        need(len({r['id'] for r in rows})==16 and all(r['status']=='screened' and r['id']!=ref_id for r in rows),'Pinned screening outcomes')
        for row in rows:
            check_edit(parent,row,proposal)
            objective(row,ref,'absurd')
        slots+=len(rows)
        need(sha(canonical(parent))==ref_id,'Reference restoration')
        need([c['arm'] for c in lock['choices']]==[a['arm'] for a in run['arms']]==ARMS,'Arm coverage')
        assessments={ref_id:run['baseline']}; assessment(run['baseline']); qualified=set()
        for choice,held in zip(lock['choices'],run['arms']):
            arm=choice['arm']; goal=arm['goal']; shortlist=rows[idx] if arm['method']=='random' else choose(rows,ref,goal)
            need(shortlist['id']==choice['shortlistId'] and choice['gate']=='qualified','Shortlist replay')
            gate(choice,ref); qualified.add(shortlist['id']); genomes.add(shortlist['id'])
            obj=objective(shortlist,ref,goal); recorded=choice['objective']
            need(recorded['eligible'] is obj['eligible'] and all(close(recorded[k],obj[k]) for k in ('worst','mean','worstCoherence'))
                 and all(len(recorded[k])==4 and all(close(a,b) for a,b in zip(recorded[k],obj[k])) for k in ('targetDeltas','coherenceDeltas')),'Objective replay')
            final=choose([shortlist],ref,goal)['id']
            need(final==choice['selectedId']==held['id'] and held['referenceRetained'] is (final==ref_id)
                 and all(held[k]==v for k,v in choice.items()),'Final choice replay')
            q=held['quality']; assessment(q)
            need(final not in assessments or assessments[final]==q,'Repeated assessment')
            assessments[final]=q
            for p in HELD:
                for w in WIDTHS:
                    for k in METRICS:
                        need(close(held['delta'][p][w][k],q[p]['means'][w][k]-run['baseline'][p]['means'][w][k]),'Reference delta')
        expected_costs={'sampleSlots':16,'distinctScreenAttempts':16,'screenPasses':16,'distinctFullGateAttempts':len(qualified),'logicalFullGateAttempts':4}
        need(lock['costs']==run['costs']==expected_costs,'Cost accounting')
        assessed+=len(assessments)*32; gate_count+=len(qualified)
        for goal in ('absurd','diligent'):
            a,b=[x for x in run['arms'] if x['arm']['goal']==goal]
            paired.append({'seed':seed,'goal':goal,'sameId':a['id']==b['id'],'delta':{p:{w:{k:b['delta'][p][w][k]-a['delta'][p][w][k] for k in METRICS} for w in WIDTHS} for p in HELD}})
    need(paired==report['paired'],'Paired deltas')
    for ident in genomes:
        need(sha(canonical(read(directory/(ident+'.genome.json'))))==ident,'Stored genome identity')
    need((slots,gate_count,assessed,len(genomes))==(32,5,224,6),'Pinned denominators')
    return {'schema':'BFL-screening-stored-audit/1','sourceReportSha256':REPORT_SHA,'sampleIdentitiesVerified':slots,
            'fullGateSubmissionsVerified':gate_count,'storedGenomeIdentities':len(genomes),'assessedStoryRows':assessed,
            'selectionDecisionsVerified':8,'pairedContrastsVerified':16,'nativeReplayPerformed':False,'selectedModel':None}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('directory',type=Path)
    print(json.dumps(audit(p.parse_args().directory),sort_keys=True,indent=2))
