"""Independent exact scene language, capacity and observed witness audit."""
import argparse
import json
import importlib.util
from hashlib import sha256
from itertools import product
from pathlib import Path
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('prior',HERE/'verify-glimmerfable-bass-ben-sequence.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
need=a.need
def audit(directory):
    raw=(HERE/'bass-ben-universe-scenes-v1.json').read_bytes()
    invraw=(HERE/'bass-ben-universe-inventory-v1.json').read_bytes()
    p=json.loads(raw);inv=json.loads(invraw)
    role_raw=(HERE/'bass-ben-character-actions-v1.json').read_bytes();roles=json.loads(role_raw)
    need(roles['schema']=='BFL-bass-ben-character-actions/1' and roles['status']=='authored-research-draft' and len(roles['frames'])==32,'Role scope')
    interaction_raw=(HERE/'bass-ben-character-interactions-v1.json').read_bytes();interactions=json.loads(interaction_raw)
    need(interactions['schema']=='BFL-bass-ben-character-interactions/1' and interactions['status']=='authored-research-draft','Interaction scope')
    frame_by_scene={f['id']:f for f in interactions['scenes']}
    need(len(frame_by_scene)==len(interactions['scenes'])==8 and set(frame_by_scene)=={s['id'] for s in p['scenes']},'Interaction scene roster')
    cause_raw=(HERE/'bass-ben-cause-response-v1.json').read_bytes();causes=json.loads(cause_raw)
    need(causes['schema']=='BFL-bass-ben-cause-response/1' and causes['status']=='authored-research-draft','Cause scope')
    groups=causes['groups'];triggers=[v for g in groups for v in g['triggers']]
    need(len(groups)==4 and len(triggers)==len(set(triggers))==8 and all(len(g['triggers'])==2 and len(set(g['responses']))==len(g['responses'])==4 for g in groups),'Cause frame')
    goal_raw=(HERE/'bass-ben-goal-resolution-v1.json').read_bytes();goals=json.loads(goal_raw)
    goal_by_scene={f['id']:f for f in goals['scenes']}
    need(goals['schema']=='BFL-bass-ben-goal-resolution/1' and goals['status']=='authored-research-draft' and len(goals['scenes'])==len(goal_by_scene)==8 and set(goal_by_scene)=={s['id'] for s in p['scenes']},'Goal scope')
    need(len({tuple(x['closing']) for x in goals['scenes']})==8,'Distinct resolutions')
    progress_raw=(HERE/'bass-ben-goal-progress-v1.json').read_bytes();progress=json.loads(progress_raw)
    progress_by_scene={f['id']:f for f in progress['scenes']}
    need(progress['schema']=='BFL-bass-ben-goal-progress/1' and progress['status']=='authored-research-draft' and len(progress['scenes'])==len(progress_by_scene)==8 and set(progress_by_scene)=={s['id'] for s in p['scenes']},'Progress scope')
    setback_raw=(HERE/'bass-ben-setback-recovery-v1.json').read_bytes();setbacks=json.loads(setback_raw)
    setback_by_scene={f['id']:f for f in setbacks['scenes']}
    need(setbacks['schema']=='BFL-bass-ben-setback-recovery/1' and setbacks['status']=='authored-research-draft' and len(setbacks['scenes'])==len(setback_by_scene)==8 and set(setback_by_scene)=={s['id'] for s in p['scenes']},'Setback scope')
    report=json.loads((directory/'report.json').read_bytes())
    need(report['schema']=='BFL-glimmerfable-setback-recovery/1' and report['sourceSha256']==sha256(raw).hexdigest() and report['inventorySha256']==sha256(invraw).hexdigest() and report['roleSha256']==sha256(role_raw).hexdigest() and report['interactionSha256']==sha256(interaction_raw).hexdigest() and report['causeSha256']==sha256(cause_raw).hexdigest() and report['goalSha256']==sha256(goal_raw).hexdigest() and report['progressSha256']==sha256(progress_raw).hexdigest() and report['setbackSha256']==sha256(setback_raw).hexdigest(),'Source identity')
    need(report['selectedModel'] is None and report['finalModelEligible'] is False and report['humanMemorabilityMeasured'] is False,'Scope')
    r=report['record'];need(r['status']=='research-qualified' and r['mode']=='setback-recovery','Qualification')
    g=json.loads((directory/(r['id']+'.genome.json')).read_bytes())
    need(g['schema']=='BFL/0-large' and a.a.canonical_hash(g)==r['id'],'Genome schema and hash')
    need(r['certificate']['status']=='construction-verified' and r['certificate']['checksumBits']==32 and r['language']['status']=='open-research' and r['validation']['status']=='tested' and r['validation']['tests']==28 and r['validation']['mutationAccepts']==0,'Codec receipts')
    chars={c['id'] for c in inv['characters']};settings={s['id'] for s in inv['settings']}
    need(set(p['aliases'])==chars and len(set(p['aliases'].values()))==len(chars),'Cast roster')
    need({s['id'] for s in p['scenes']}==settings and set().union(*(set(s['characters']) for s in p['scenes']))==chars,'Scene roster')
    langs={};states=[{'accept':False,'edges':[]}];alias={v:k for k,v in p['aliases'].items()}
    for i,s in enumerate(p['scenes'],1):
        k=s['id'];entry=k+'-entry';action=k+'-action'
        goal=goal_by_scene[k];resolution=k+'-resolution'
        need(len(goal['opening'])==len(goal['closing'])==4 and goal['opening'][0]==s['opener'][0] and goal['closing'][0]=='finally','Goal pair')
        langs[entry]={tuple(goal['opening'])}
        langs[resolution]={tuple(goal['closing'])}
        actors=[p['aliases'][c] for c in s['characters']]
        f=progress_by_scene[k];need(len(f['actions'])==4 and len({x[0] for x in f['actions']})==4 and all(len(x)==2 for x in f['actions']),'Progress action roster')
        pairs=setback_by_scene[k]['pairs']
        need(len(pairs)==4 and len({x[0] for x in pairs})==4 and all(len(x)==4 and x[0]==x[3] for x in pairs),'Setback pairs')
        langs[k+'-progress']={('then',subject,failure,'but',actor,repair,obj,'and',v,o) for subject,failure,repair,obj in pairs for actor in actors for v,o in f['actions']}
        need(len(langs[k+'-progress'])==64,'Matched recovery clauses')
        langs[action]=set(product(actors,s['verbs'],s['objects']))|set(product(actors,s['verbs'],s['modifiers'],s['objects']))
        for char in s['characters']:
            matches=[f for f in roles['frames'] if f['scene']==k and f['character']==char]
            need(len(matches)==1,'Role frame')
            f=matches[0];actor=[p['aliases'][char]]
            extra=set(product(actor,f['verbs'],f['objects']))|set(product(actor,f['verbs'],f['modifiers'],f['objects']))
            need(len(extra)==288 and not (extra & langs[action]),'Distinct additional role clauses')
            langs[action]|=extra
        need(len(langs[action])==2304,'Parent distinct clauses')
        f=frame_by_scene[k]
        need(len(f['verbs'])==len(set(f['verbs']))==12 and len(f['adverbs'])==len(set(f['adverbs']))==8,'Interaction frame')
        extra={(x,v,y) for x in actors for y in actors if x!=y for v in f['verbs']}
        extra|={(*c,z) for c in list(extra) for z in f['adverbs']}
        need(len(extra)==1296 and not(extra & langs[action]),'Interaction language')
        langs[action]|=extra
        need(len(langs[action])==3600,'Parent distinct clauses')
        linked={(x,v,y,'so',y,z) for x in actors for y in actors if x!=y for g in groups for v in g['triggers'] for z in g['responses']}
        need(len(linked)==384 and not(linked & langs[action]),'Distinct linked clauses')
        langs[action]|=linked
        need(len(langs[action])==3984,'Expanded distinct clauses')
        states[0]['edges'].append({'grammar':entry,'to':i,'maxWords':4})
        states.append({'accept':False,'edges':[{'grammar':action,'to':i,'maxWords':6},{'grammar':k+'-progress','to':i+8,'maxWords':10}]})
    for i,s in enumerate(p['scenes'],1):
        k=s['id'];states.append({'accept':False,'edges':[{'grammar':k+'-action','to':i+8,'maxWords':6},{'grammar':k+'-resolution','to':17,'maxWords':4}]})
    states.append({'accept':True,'edges':[]})
    res=g['resources'];graphs={s['id']:s['graph'] for s in res['sentences']}
    need(len(res['sentences'])==32 and set(graphs)==set(langs) and res['stories']==[{'id':'story','states':states}],'Resources')
    for k,graph in graphs.items():need(a.enumerate_graph(graph)==langs[k],'Exact language '+k)
    counts={k:{w:sum(len(t)==w for t in v) for w in (3,4,6,10)} for k,v in langs.items()}
    schedule=r['capacity'];need([v['size'] for v in schedule]==[32,33,256,264],'Widths')
    maxw=max(v['words'] for v in schedule);need(maxw<=1024,'Bound')
    dp=[[0]*len(states) for _ in range(maxw+1)];dp[0][0]=1
    for w,row in enumerate(dp):
        for i,s in enumerate(states):
            for e in s['edges']:
                for k,n in counts[e['grammar']].items():
                    if w+k<=maxw:dp[w+k][e['to']]+=row[i]*n
    totals=[row[17] for row in dp];prev=0
    for i,v in enumerate(schedule):
        w=v['words'];target=1<<(8*(v['size']+4))
        need(w>prev and totals[w]>=target and all(n<target for n in totals[prev+1:w]),'Minimum schedule')
        need(int(v['exactCapacity'])==totals[w] and int(v['target'])==target,'Exact count')
        c=r['certificate']['sizes'][i]
        need(c['size']==v['size'] and c['maxWords']==w and int(c['capacity'])==totals[w] and int(c['frameCount'])==target,'Certificate counts')
        prev=w
    def inspect(row):
        text=row['text'];need(text.endswith('.') and sha256(text.encode()).hexdigest()==row['textSha256'],'Text digest')
        clauses=[tuple(c.lower().split(' ')) for c in text[:-1].split('. ')]
        matches=[s['id'] for s in p['scenes'] if clauses[0] in langs[s['id']+'-entry']]
        need(len(matches)==1 and len(clauses)>2,'Unique entry')
        sid=matches[0];positions=[i for i,c in enumerate(clauses[1:-1],1) if c in langs[sid+'-progress']]
        need(len(positions)==1,'Exactly one progress action');pos=positions[0]
        middle=[c for i,c in enumerate(clauses[1:-1],1) if i!=pos]
        need(clauses[-1] in langs[sid+'-resolution'] and all(c in langs[sid+'-action'] for c in middle),'Scene-locked actions and resolution')
        step=clauses[pos];progress_actor=alias[step[4]]
        need(len(step)==10 and [step[1],step[2],step[5],step[6]] in setback_by_scene[sid]['pairs'],'Matched setback and recovery')
        need(sum(map(len,clauses))==next(v['words'] for v in schedule if v['size']==row['bytes']),'Word count')
        ids={alias[c[0]] for c in middle}|{progress_actor};pairs=set();n=0;cause_n=0
        for c in middle:
            if c[1] in frame_by_scene[sid]['verbs'] or c[1] in triggers:
                need(c[0]!=c[2] and c[2] in alias,'Distinct interaction target')
                ids.add(alias[c[2]]);pairs.add(alias[c[0]]+'>'+alias[c[2]]);n+=1
                if c[1] in triggers:
                    need(len(c)==6 and c[3]=='so' and c[2]==c[4],'Linked responder');cause_n+=1
        return sid,sorted(ids),sorted(pairs),n,cause_n,pos,progress_actor,step[1],step[5]
    need([(x['bytes'],x['index']) for x in r['examples']]==[(n,i) for n in (32,33) for i in range(8)],'Example roster')
    for row in r['examples']:
        sid,_,_,_,_,pos,_,_,_=inspect(row)
        need(row['path']==[sid+'-entry']+[sid+'-action']*(pos-1)+[sid+'-progress']+[sid+'-action']*(len(row['text'][:-1].split('. '))-2-pos)+[sid+'-resolution'],'Example path')
    rows=report['coverage']['rows']
    need([(x['bytes'],x['index']) for x in rows]==[(n,i) for n in (32,33) for i in range(64)],'Coverage roster')
    observed=[]
    for row in rows:
        sid,cids,pairs,n,cause_n,pos,actor,obstacle,repair=inspect(row);need(row['settingId']==sid and row['characterIds']==cids and row['pairs']==pairs and row['interactionClauses']==n and row['causeClauses']==cause_n and row['goalResolved'] is True and row['progressCount']==1 and row['progressPosition']==pos and row['progressCharacter']==actor and row['recoveryCharacter']==actor and row['setback']==obstacle and row['recoveryVerb']==repair and row['setbackRecovered'] is True,'Witness coverage')
    need([x['bytes'] for x in report['coverage']['byWidth']]==[32,33],'Coverage width roster')
    for w in report['coverage']['byWidth']:
        group=[x for x in rows if x['bytes']==w['bytes']]
        c=set().union(*(set(x['characterIds']) for x in group));s={x['settingId'] for x in group}
        need(w['characterIds']==sorted(c) and w['settingIds']==sorted(s) and set(w['missingCharacters'])==chars-c and set(w['missingSettings'])==settings-s and w['finalModelEligible'] is False,'Coverage summary')
        pairs=sorted({x['settingId']+':'+p for x in group for p in x['pairs']})
        n=sum(x['interactionClauses'] for x in group);stories=sum(x['interactionClauses']>0 for x in group)
        need(w['pairs']==pairs and w['interactionClauses']==n and w['storiesWithInteractions']==stories,'Interaction summary')
        cause_n=sum(x['causeClauses'] for x in group);cause_stories=sum(x['causeClauses']>0 for x in group)
        need(w['causeClauses']==cause_n and w['storiesWithCauses']==cause_stories,'Cause summary')
        need(w['resolvedStories']==w['progressStories']==w['recoveredStories']==len(group),'Resolution and progress summary')
        observed.append({'recoveredStories':len(group),'resolvedStories':len(group),'causeClauses':cause_n,'storiesWithCauses':cause_stories,'bytes':w['bytes'],'characters':len(c),'settings':len(s),'directedScenePairs':len(pairs),'interactionClauses':n,'storiesWithInteractions':stories,'missingCharacters':sorted(chars-c),'missingSettings':sorted(settings-s)})
    return {'schema':'BFL-glimmerfable-setback-recovery-audit/1','languageChecks':32,'capacityChecks':4,'witnessChecks':len(rows),'exampleChecks':len(r['examples']),'observed':observed,'finalModelEligible':False,'limitations':'Independent language, count and witness-text checks; recovery is hosted producer evidence, not independently executed here.'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory',type=Path)
    print(json.dumps(audit(p.parse_args().directory),indent=2,sort_keys=True))
