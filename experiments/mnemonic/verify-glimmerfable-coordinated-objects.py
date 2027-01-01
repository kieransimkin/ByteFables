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
    compact_raw=(HERE/'bass-ben-compact-recovery-v1.json').read_bytes();compact=json.loads(compact_raw)
    compact_by_scene={f['id']:f for f in compact['scenes']}
    need(compact['schema']=='BFL-bass-ben-compact-recovery/1' and compact['status']=='authored-research-draft' and len(compact['scenes'])==len(compact_by_scene)==8 and set(compact_by_scene)=={s['id'] for s in p['scenes']},'Compact scope')
    dense_raw=(HERE/'bass-ben-dense-scene-frames-v1.json').read_bytes();dense=json.loads(dense_raw)
    need(dense['schema']=='BFL-bass-ben-dense-scene-frames/1' and dense['status']=='authored-research-draft' and len(dense['frames'])==16,'Dense scope')
    report=json.loads((directory/'report.json').read_bytes())
    need(report['schema']=='BFL-glimmerfable-coordinated-objects/1' and report['sourceSha256']==sha256(raw).hexdigest() and report['inventorySha256']==sha256(invraw).hexdigest() and report['roleSha256']==sha256(role_raw).hexdigest() and report['interactionSha256']==sha256(interaction_raw).hexdigest() and report['causeSha256']==sha256(cause_raw).hexdigest() and report['goalSha256']==sha256(goal_raw).hexdigest() and report['progressSha256']==sha256(progress_raw).hexdigest() and report['setbackSha256']==sha256(setback_raw).hexdigest() and report['compactSha256']==sha256(compact_raw).hexdigest() and report['denseSha256']==sha256(dense_raw).hexdigest(),'Source identity')
    need(report['selectedModel'] is None and report['finalModelEligible'] is False and report['humanMemorabilityMeasured'] is False,'Scope')
    r=report['record'];need(r['status']=='research-qualified' and r['mode']=='coordinated-objects','Qualification')
    g=json.loads((directory/(r['id']+'.genome.json')).read_bytes())
    need(g['schema']=='BFL/0-large' and a.a.canonical_hash(g)==r['id'],'Genome schema and hash')
    need(r['certificate']['status']=='construction-verified' and r['certificate']['checksumBits']==32 and r['language']['status']=='open-research' and r['validation']['status']=='tested' and r['validation']['tests']==28 and r['validation']['mutationAccepts']==0,'Codec receipts')
    chars={c['id'] for c in inv['characters']};settings={s['id'] for s in inv['settings']}
    need(set(p['aliases'])==chars and len(set(p['aliases'].values()))==len(chars),'Cast roster')
    need({s['id'] for s in p['scenes']}==settings and set().union(*(set(s['characters']) for s in p['scenes']))==chars,'Scene roster')
    langs={};coord_frames={};states=[{'accept':False,'edges':[]}];alias={v:k for k,v in p['aliases'].items()}
    for i,s in enumerate(p['scenes'],1):
        k=s['id'];entry=k+'-entry';action=k+'-action'
        goal=goal_by_scene[k];resolution=k+'-resolution'
        need(len(goal['opening'])==len(goal['closing'])==4 and goal['opening'][0]==s['opener'][0] and goal['closing'][0]=='finally','Goal pair')
        langs[entry]={tuple(goal['opening'])}
        short=compact_by_scene[k];need(short['closing']==goal['closing'][1:] and len(short['closing'])==3,'Short ending')
        langs[resolution]={tuple(short['closing'])}
        actors=[p['aliases'][c] for c in s['characters']]
        f=progress_by_scene[k];need(len(f['actions'])==4 and len({x[0] for x in f['actions']})==4 and all(len(x)==2 for x in f['actions']),'Progress action roster')
        pairs=setback_by_scene[k]['pairs']
        need(len(pairs)==4 and len({x[0] for x in pairs})==4 and all(len(x)==4 and x[0]==x[3] for x in pairs),'Setback pairs')
        adjectives={(x['obstacle'],x['failure']):x['adjective'] for x in short['adjectives']}
        need(len(short['adjectives'])==len(adjectives)==4 and set(adjectives)=={(x[0],x[1]) for x in pairs},'Adjective mapping')
        langs[k+'-progress']={('then',actor,repair,adjectives[subject,failure],obj,'and',v,o) for subject,failure,repair,obj in pairs for actor in actors for v,o in f['actions']}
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
        need(len(langs[action])==3984,'Parent distinct clauses')
        frames=[f for f in dense['frames'] if f['scene']==k]
        need(len(frames)==2,'Dense frame roster')
        for f in frames:
            need(all(len(f[key])==len(set(f[key]))==n for key,n in [('verbs',4),('objects',16),('modifiers',8)]),'Dense frame')
            need(not set(f['objects']) & set(f['modifiers']),'Disjoint objects and modifiers')
            extra=set(product(actors,f['verbs'],f['objects']))|set(product(actors,f['verbs'],f['modifiers'],f['objects']))
            need(len(extra)==2304 and not(extra & langs[action]),'Distinct dense language')
            langs[action]|=extra
        need(len(langs[action])==8592,'Parent distinct clauses')
        noun_frames=[(actors,s)]
        noun_frames += [([p['aliases'][f['character']]],f) for f in roles['frames'] if f['scene']==k]
        noun_frames += [(actors,f) for f in frames]
        frame_index={}
        for subjects,f in noun_frames:
            for actor,verb in product(subjects,f['verbs']):
                need((actor,verb) not in frame_index,'Disjoint noun frames')
                frame_index[actor,verb]=(set(f['objects']),set(f['modifiers']))
        count_pairs=sum(len(objects)*(len(objects)-1) for objects,modifiers in frame_index.values())
        need(count_pairs==9472 and all(len(m)==8 for _,m in frame_index.values()),'Exact paired-object cardinality')
        coord_frames[action]=frame_index
        states[0]['edges'].append({'grammar':entry,'to':i,'maxWords':4})
        states.append({'accept':False,'edges':[{'grammar':action,'to':i,'maxWords':7},{'grammar':k+'-progress','to':i+8,'maxWords':8}]})
    for i,s in enumerate(p['scenes'],1):
        k=s['id'];states.append({'accept':False,'edges':[{'grammar':k+'-action','to':i+8,'maxWords':7},{'grammar':k+'-resolution','to':17,'maxWords':3}]})
    states.append({'accept':True,'edges':[]})
    res=g['resources'];graphs={s['id']:s['graph'] for s in res['sentences']}
    need(len(res['sentences'])==32 and set(graphs)==set(langs) and res['stories']==[{'id':'story','states':states}],'Resources')
    def accepted(k,tokens):
        if tokens in langs[k]:return True
        if k not in coord_frames or len(tokens) not in (5,6,7) or tokens.count('and')!=1:return False
        frame=coord_frames[k].get(tokens[:2])
        if frame is None:return False
        objects,modifiers=frame;at=tokens.index('and')
        left,right=tokens[2:at],tokens[at+1:]
        def noun(phrase):
            return len(phrase) in (1,2) and phrase[-1] in objects and (len(phrase)==1 or phrase[0] in modifiers)
        return noun(left) and noun(right) and left[-1]!=right[-1]
    def audit_graph(k,graph,expected):
        # Enumerate as a stream; local edge disjointness and acyclicity prove
        # unique paths, so inclusion plus equal counts proves exact equality.
        nodes=graph['nodes'];visited=set();active=set()
        def validate(node):
            need(node not in active,'Graph cycle')
            if node in visited:return
            active.add(node);v=nodes[node];seen=set()
            for e in v['edges']:
                words=e['words']
                need(bool(words) and len(words)==len(set(words)) and not seen.intersection(words),'Disjoint outgoing tokens')
                seen.update(words);validate(e['to'])
            active.remove(node);visited.add(node)
        validate(graph['start']);need(visited==set(nodes),'Reachable graph')
        actual={w:0 for w in expected}
        def walk(node,prefix):
            v=nodes[node]
            if v['accept']:
                need(accepted(k,prefix),'Unexpected clause '+k)
                need(len(prefix) in actual,'Unexpected length')
                actual[len(prefix)]+=1
            for e in v['edges']:
                for word in e['words']:walk(e['to'],(*prefix,word))
        walk(graph['start'],())
        need(actual==expected,'Exact clause counts '+k)
    counts={k:{w:sum(len(t)==w for t in v) for w in (3,4,5,6,7,8)} for k,v in langs.items()}
    for k,graph in graphs.items():
        if k in coord_frames:
            counts[k][5]+=9472;counts[k][6]+=9472*16;counts[k][7]+=9472*64
        audit_graph(k,graph,counts[k])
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
        need(clauses[-1] in langs[sid+'-resolution'] and all(accepted(sid+'-action',c) for c in middle),'Scene-locked actions and resolution')
        step=clauses[pos];progress_actor=alias[step[1]]
        short=compact_by_scene[sid]
        matching=[x for x in setback_by_scene[sid]['pairs'] if x[2]==step[2] and x[3]==step[4] and any(y['obstacle']==x[0] and y['failure']==x[1] and y['adjective']==step[3] for y in short['adjectives'])]
        need(len(step)==8 and len(matching)==1,'Unique matched setback and recovery')
        subject,failure,repair,obj=matching[0]
        scene=next(s for s in p['scenes'] if s['id']==sid)
        dense_verbs={v for f in dense['frames'] if f['scene']==sid for v in f['verbs']}
        dense_n=0;coord_n=0;expanded=list(clauses)
        for i,c in enumerate(clauses[1:-1],1):
            if i==pos:continue
            if 'and' in c:
                coord_n+=1;expanded[i]=c[:c.index('and')]
            if c[1] in dense_verbs:
                dense_n+=1;expanded[i]=(c[0],scene['verbs'][0],scene['objects'][0])
        expanded[pos]=('then',subject,failure,'but',step[1],repair,obj,'and',step[6],step[7])
        expanded[-1]=('finally',*short['closing'])
        expanded_text='. '.join(' '.join(x).capitalize() for x in expanded)+'.'
        need(sum(map(len,clauses))==next(v['words'] for v in schedule if v['size']==row['bytes']),'Word count')
        ids={alias[c[0]] for c in middle}|{progress_actor};pairs=set();n=0;cause_n=0
        for c in middle:
            if c[1] in frame_by_scene[sid]['verbs'] or c[1] in triggers:
                need(c[0]!=c[2] and c[2] in alias,'Distinct interaction target')
                ids.add(alias[c[2]]);pairs.add(alias[c[0]]+'>'+alias[c[2]]);n+=1
                if c[1] in triggers:
                    need(len(c)==6 and c[3]=='so' and c[2]==c[4],'Linked responder');cause_n+=1
        return sid,sorted(ids),sorted(pairs),n,cause_n,pos,progress_actor,subject,repair,sha256(expanded_text.encode()).hexdigest(),dense_n,coord_n
    need([(x['bytes'],x['index']) for x in r['examples']]==[(n,i) for n in (32,33) for i in range(8)],'Example roster')
    for row in r['examples']:
        sid,_,_,_,_,pos,_,_,_,_,_,_=inspect(row)
        need(row['path']==[sid+'-entry']+[sid+'-action']*(pos-1)+[sid+'-progress']+[sid+'-action']*(len(row['text'][:-1].split('. '))-2-pos)+[sid+'-resolution'],'Example path')
    rows=report['coverage']['rows']
    need([(x['bytes'],x['index']) for x in rows]==[(n,i) for n in (32,33) for i in range(64)],'Coverage roster')
    observed=[]
    for row in rows:
        sid,cids,pairs,n,cause_n,pos,actor,obstacle,repair,parent_hash,dense_n,coord_n=inspect(row);need(row['settingId']==sid and row['characterIds']==cids and row['pairs']==pairs and row['interactionClauses']==n and row['causeClauses']==cause_n and row['goalResolved'] is True and row['progressCount']==1 and row['progressPosition']==pos and row['progressCharacter']==actor and row['recoveryCharacter']==actor and row['setback']==obstacle and row['recoveryVerb']==repair and row['setbackRecovered'] is True and row['projectedParentTextSha256']==parent_hash and row['denseClauses']==dense_n and row['coordinatedClauses']==coord_n,'Witness coverage')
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
        dense_n=sum(x['denseClauses'] for x in group);dense_stories=sum(x['denseClauses']>0 for x in group)
        need(w['denseClauses']==dense_n and w['storiesWithDenseClauses']==dense_stories,'Dense summary')
        coord_n=sum(x['coordinatedClauses'] for x in group);coord_stories=sum(x['coordinatedClauses']>0 for x in group)
        need(w['coordinatedClauses']==coord_n and w['storiesWithCoordination']==coord_stories,'Coordination summary')
        observed.append({'coordinatedClauses':coord_n,'storiesWithCoordination':coord_stories,'denseClauses':dense_n,'storiesWithDenseClauses':dense_stories,'recoveredStories':len(group),'resolvedStories':len(group),'causeClauses':cause_n,'storiesWithCauses':cause_stories,'bytes':w['bytes'],'characters':len(c),'settings':len(s),'directedScenePairs':len(pairs),'interactionClauses':n,'storiesWithInteractions':stories,'missingCharacters':sorted(chars-c),'missingSettings':sorted(settings-s)})
    return {'schema':'BFL-glimmerfable-coordinated-objects-audit/1','languageChecks':32,'capacityChecks':4,'witnessChecks':len(rows),'exampleChecks':len(r['examples']),'observed':observed,'finalModelEligible':False,'limitations':'Independent language, count and witness-text checks; recovery is hosted producer evidence, not independently executed here.'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory',type=Path)
    print(json.dumps(audit(p.parse_args().directory),indent=2,sort_keys=True))
