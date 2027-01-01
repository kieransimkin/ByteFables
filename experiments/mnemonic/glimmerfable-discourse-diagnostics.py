"""Matched public-fixture discourse diagnostics; not a human rating or codec."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

HERE=Path(__file__).resolve().parent
ARMS=('persistent-context','pronoun-only','mixed')
WIDTHS=(32,33)
KEYS=('words','ordinary_actions','named','pronouns','fragments','named_repeats',
      'subject_switches','same_subject_transitions','competing_continuations',
      'competing_pronouns','competing_fragments','repeated_actions','longest_implicit_run')
def need(ok,msg):
    if not ok:raise ValueError(msg)
def read_json(path):
    return json.loads(path.read_bytes())
def sources():
    pack=read_json(HERE/'bass-ben-universe-scenes-v1.json')
    interactions=read_json(HERE/'bass-ben-character-interactions-v1.json')
    causes=read_json(HERE/'bass-ben-cause-response-v1.json')
    triggers={v for g in causes['groups'] for v in g['triggers']}
    return {s['id']:({pack['aliases'][c] for c in s['characters']},
        set(next(f['verbs'] for f in interactions['scenes'] if f['id']==s['id']))|triggers)
        for s in pack['scenes']}
def diagnose(text,actors,interaction_verbs):
    """Count observable features. Competitor means another actor in immediately prior action."""
    need(isinstance(text,str) and text.endswith('.'),'Canonical story expected')
    clauses=[tuple(c.lower().split(' ')) for c in text[:-1].split('. ')]
    need(len(clauses)>=3 and all(c and all(w.isascii() and w.isalpha() for w in c) for c in clauses),'Malformed story')
    out=dict.fromkeys(KEYS,0);out['words']=sum(map(len,clauses))
    focus=None;competitor=False;seen=set();run=0;recovery=0
    for c in clauses[1:-1]:
        if c[0]=='then':
            recovery+=1;focus=None;competitor=False;run=0;continue
        out['ordinary_actions']+=1
        prior=focus
        if c[0] in actors:
            focus=c[0];expanded=c;out['named']+=1;run=0
            if prior==focus:out['named_repeats']+=1
            elif prior is not None:out['subject_switches']+=1
        else:
            need(focus is not None,'Unbound continuation')
            kind='pronouns' if c[0]=='they' else 'fragments'
            expanded=(focus,*c[1:]) if kind=='pronouns' else (focus,*c)
            out[kind]+=1;run+=1;out['longest_implicit_run']=max(out['longest_implicit_run'],run)
            if competitor:
                out['competing_continuations']+=1
                out['competing_pronouns' if kind=='pronouns' else 'competing_fragments']+=1
        if prior==focus:out['same_subject_transitions']+=1
        need(len(expanded)>=3,'Incomplete expanded action')
        if expanded in seen:out['repeated_actions']+=1
        seen.add(expanded)
        competitor=expanded[1] in interaction_verbs and expanded[2] in actors-{focus}
    need(recovery==1,'Expected one recovery')
    need(out['ordinary_actions']==out['named']+out['pronouns']+out['fragments'],'Subject partition')
    return out

def compare(directories):
    inventory=sources()
    rows={};provenance=[]
    for arm in ARMS:
        directory=Path(directories[arm]);raw=(directory/'report.json').read_bytes()
        report=json.loads(raw);audit=read_json(directory/'audit.json')
        record=report['record']
        expected_schema='BFL-glimmerfable-persistent-context/1' if arm==ARMS[0] else 'BFL-glimmerfable-contextual-pronouns/1'
        need(report['schema']==expected_schema and record['mode']==arm and record['status']=='research-qualified','Unexpected arm or status')
        need(report['finalModelEligible'] is False and report['humanMemorabilityMeasured'] is False,'Research-only scope')
        need(audit['schema']==expected_schema.replace('/1','-audit/1') and audit['witnessChecks']==128 and audit['capacityChecks']==4 and audit['languageChecks']==88,'Audit receipt mismatch')
        if arm!=ARMS[0]:need(audit['mode']==arm and report['mode']==arm,'Mode binding')
        schedule={x['size']:x['words'] for x in record['capacity']}
        roster=report['coverage']['rows']
        need([(x['bytes'],x['index']) for x in roster]==[(w,i) for w in WIDTHS for i in range(64)],'Incomplete or reordered roster')
        genome=directory/(record['id']+'.genome.json')
        provenance.append({'arm':arm,'genomeId':record['id'],'genomeFileSha256':sha256(genome.read_bytes()).hexdigest(),'reportSha256':sha256(raw).hexdigest(),'auditSha256':sha256((directory/'audit.json').read_bytes()).hexdigest()})
        for row in roster:
            text=row['text'];need(sha256(text.encode()).hexdigest()==row['textSha256'],'Text digest')
            m=diagnose(text,*inventory[row['settingId']])
            need(m['words']==schedule[row['bytes']] and m['pronouns']+m['fragments']==row['implicitClauses'],'Story receipt')
            if arm==ARMS[0]:need(m['pronouns']==0,'Baseline pronoun')
            else:need(m['pronouns']==row['pronounClauses'] and m['fragments']==row['fragmentClauses'],'Continuation receipt')
            if arm=='pronoun-only':need(m['fragments']==0,'Unexpected fragment')
            rows[arm,row['bytes'],row['index']]={'arm':arm,'bytes':row['bytes'],'index':row['index'],'textSha256':row['textSha256'],'settingId':row['settingId'],'metrics':m}
    summaries=[];paired=[]
    for width in WIDTHS:
        for arm in ARMS:
            group=[rows[arm,width,i]['metrics'] for i in range(64)]
            totals={k:sum(x[k] for x in group) for k in KEYS}
            summaries.append({'arm':arm,'bytes':width,'stories':64,'totals':totals,
                'storiesWithCompetitors':sum(x['competing_continuations']>0 for x in group),
                'storiesWithRepeatedActions':sum(x['repeated_actions']>0 for x in group)})
        for arm in ARMS[1:]:
            pairs=[(rows[arm,width,i],rows[ARMS[0],width,i]) for i in range(64)]
            diffs={k:[a['metrics'][k]-b['metrics'][k] for a,b in pairs] for k in KEYS}
            paired.append({'arm':arm,'baseline':ARMS[0],'bytes':width,'pairs':64,
                'sameSettingPairs':sum(a['settingId']==b['settingId'] for a,b in pairs),
                'metrics':{k:{'sumDelta':sum(v),'lower':sum(n<0 for n in v),'equal':v.count(0),'higher':sum(n>0 for n in v)} for k,v in diffs.items()}})
    return {'schema':'BFL-glimmerfable-discourse-diagnostics/1','sourceReceipts':provenance,'rows':list(rows.values()),'summaries':summaries,'paired':paired,'humanMemorabilityMeasured':False,'selectedModel':None,'limitations':'Descriptive counts only; competing actor is a structural opportunity, not measured ambiguity. Matched payloads do not match semantic content. No scalar quality score.'}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for arm in ARMS:p.add_argument('--'+arm,type=Path,required=True)
    p.add_argument('--output',type=Path,required=True)
    args=p.parse_args()
    report=compare({a:getattr(args,a.replace('-','_')) for a in ARMS})
    with args.output.open('x') as f:json.dump(report,f,indent=2,sort_keys=True);f.write('\n')
if __name__=='__main__':main()
