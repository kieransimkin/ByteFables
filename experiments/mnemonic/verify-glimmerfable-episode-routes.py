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
    signature_raw=(HERE/'bass-ben-signature-actions-v1.json').read_bytes();signatures=json.loads(signature_raw)
    signature_frames={f['character']:f for f in signatures['roles']}
    need(signatures['schema']=='BFL-bass-ben-signature-actions/1' and signatures['status']=='authored-research-draft' and len(signatures['roles'])==len(signature_frames)==10 and set(signature_frames)==set(p['aliases']),'Signature scope')
    need(all(len(f['verbs'])==len(set(f['verbs']))==8 and len(f['adverbs'])==len(set(f['adverbs']))==8 for f in signature_frames.values()),'Signature vocabulary')
    motif_raw=(HERE/'bass-ben-catalogue-motifs-v1.json').read_bytes();motifs=json.loads(motif_raw)
    motif_frames={f['scene']:f for f in motifs['scenes']}
    need(motifs['schema']=='BFL-bass-ben-catalogue-motifs/1' and motifs['status']=='source-linked-editorial-draft' and len(motifs['scenes'])==len(motif_frames)==8 and set(motif_frames)=={s['id'] for s in p['scenes']},'Motif scope')
    need(all(all(len(f[key])==len(set(f[key]))==n for key,n in [('verbs',4),('objects',4),('adverbs',8)]) and f['source']['url'].startswith('https://kieransimkin.co.uk/bass-ben/') and f['source']['title'] and f['source']['basis'] for f in motif_frames.values()),'Motif vocabulary and provenance')
    episode_raw=(HERE/'bass-ben-catalogue-episodes-v1.json').read_bytes();episodes=json.loads(episode_raw)
    episode_frames={f['id']:f for f in episodes['scenes']}
    need(episodes['schema']=='BFL-bass-ben-catalogue-episodes/1' and episodes['status']=='source-linked-editorial-draft' and len(episodes['scenes'])==len(episode_frames)==8 and set(episode_frames)=={s['id'] for s in p['scenes']},'Episode scope')
    need(len({tuple(f['closing']) for f in episodes['scenes']})==8,'Distinct resolutions')
    route_raw=(HERE/'bass-ben-episode-routes-v1.json').read_bytes();routes=json.loads(route_raw)
    route_frames={f['id']:f for f in routes['scenes']}
    need(routes['schema']=='BFL-bass-ben-episode-routes/1' and routes['status']=='authored-research-draft' and len(routes['scenes'])==len(route_frames)==8 and set(route_frames)==set(episode_frames),'Route scope')
    need(len({f['routeId'] for f in routes['scenes']})==8 and all(f['routeId']!='original' for f in routes['scenes']),'Alternate route IDs')
    def families(k):
        return [dict(episode_frames[k],routeId='original'),route_frames[k]]
    report=json.loads((directory/'report.json').read_bytes())
    need(report['schema']=='BFL-glimmerfable-episode-routes/1' and report['sourceSha256']==sha256(raw).hexdigest() and report['inventorySha256']==sha256(invraw).hexdigest() and report['roleSha256']==sha256(role_raw).hexdigest() and report['interactionSha256']==sha256(interaction_raw).hexdigest() and report['causeSha256']==sha256(cause_raw).hexdigest() and report['goalSha256']==sha256(goal_raw).hexdigest() and report['progressSha256']==sha256(progress_raw).hexdigest() and report['setbackSha256']==sha256(setback_raw).hexdigest() and report['compactSha256']==sha256(compact_raw).hexdigest() and report['denseSha256']==sha256(dense_raw).hexdigest() and report['signatureSha256']==sha256(signature_raw).hexdigest() and report['motifSha256']==sha256(motif_raw).hexdigest() and report['episodeSha256']==sha256(episode_raw).hexdigest() and report['routeSha256']==sha256(route_raw).hexdigest(),'Source identity')
    need(report['selectedModel'] is None and report['finalModelEligible'] is False and report['humanMemorabilityMeasured'] is False,'Scope')
    mode='episode-routes'
    r=report['record'];need(r['status']=='research-qualified' and r['mode']==mode,'Qualification')
    g=json.loads((directory/(r['id']+'.genome.json')).read_bytes())
    need(g['schema']=='BFL/0-large' and a.a.canonical_hash(g)==r['id'],'Genome schema and hash')
    need(r['certificate']['status']=='construction-verified' and r['certificate']['checksumBits']==32 and r['language']['status']=='open-research' and r['validation']['status']=='tested' and r['validation']['tests']==28 and r['validation']['mutationAccepts']==0,'Codec receipts')
    chars={c['id'] for c in inv['characters']};settings={s['id'] for s in inv['settings']}
    need(set(p['aliases'])==chars and len(set(p['aliases'].values()))==len(chars),'Cast roster')
    need({s['id'] for s in p['scenes']}==settings and set().union(*(set(s['characters']) for s in p['scenes']))==chars,'Scene roster')
    langs={};coord_frames={};context_frames={};states=[{'accept':False,'edges':[]}];alias={v:k for k,v in p['aliases'].items()}
    for i,s in enumerate(p['scenes'],1):
        k=s['id'];entry=k+'-entry';action=k+'-action'
        goal=goal_by_scene[k];resolution=k+'-resolution'
        need(len(goal['opening'])==len(goal['closing'])==4 and goal['opening'][0]==s['opener'][0] and goal['closing'][0]=='finally','Goal pair')
        ep=episode_frames[k]
        need(len(ep['opening'])==4 and ep['opening'][0]==s['opener'][0] and len(ep['closing'])==3 and ep['source']['url'].startswith('https://kieransimkin.co.uk/bass-ben/') and ep['source']['title'] and ep['source']['basis'],'Episode source and shape')
        need(all(len(ep[key])==len({tuple(x) for x in ep[key]})==4 and all(len(x)==n for x in ep[key]) for key,n in [('steps',3),('actions',2)]),'Episode alternatives')
        langs[entry]={tuple(ep['opening'])}
        short=compact_by_scene[k];need(short['closing']==goal['closing'][1:] and len(short['closing'])==3,'Short ending')
        langs[resolution]={tuple(ep['closing'])}
        actors=[p['aliases'][c] for c in s['characters']]
        f=progress_by_scene[k];need(len(f['actions'])==4 and len({x[0] for x in f['actions']})==4 and all(len(x)==2 for x in f['actions']),'Progress action roster')
        pairs=setback_by_scene[k]['pairs']
        need(len(pairs)==4 and len({x[0] for x in pairs})==4 and all(len(x)==4 and x[0]==x[3] for x in pairs),'Setback pairs')
        adjectives={(x['obstacle'],x['failure']):x['adjective'] for x in short['adjectives']}
        need(len(short['adjectives'])==len(adjectives)==4 and set(adjectives)=={(x[0],x[1]) for x in pairs},'Adjective mapping')
        fs=families(k)
        for key,n in [('steps',3),('actions',2)]:
            need(all(len(f[key])==4 and all(len(x)==n and all(w.isascii() and w.isalpha() and w.islower() for w in x) for x in f[key]) for f in fs),'Route shape')
            need(len({tuple(x) for f in fs for x in f[key]})==8,'Disjoint route choices')
        langs[k+'-progress']={('then',actor,*step,'and',*action) for f in fs for actor in actors for step in f['steps'] for action in f['actions']}
        need(len(langs[k+'-progress'])==128,'Matched route clauses')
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
        competing=set(frame_by_scene[k]['verbs'])|set(triggers)
        marked=k+'-interaction'
        langs[marked]={('meanwhile',*t) for t in langs[action] if t[1] in competing}
        need(len(langs[marked])==1680,'Marked interaction choices')
        langs[action]={t for t in langs[action] if t[1] not in competing}
        for character,actor in zip(s['characters'],actors):
            f=signature_frames[character]
            need(not set(f['verbs']) & ({t[1] for t in langs[action] if t[0]==actor}|competing),'Signature verb collision')
            extra={(actor,v) for v in f['verbs']}|{(actor,v,adv) for v in f['verbs'] for adv in f['adverbs']}
            need(len(extra)==72 and not extra & langs[action],'Distinct signature choices')
            langs[action]|=extra
        f=motif_frames[k]
        need(not set(f['verbs']) & ({t[1] for t in langs[action]}|competing),'Motif verb collision')
        extra=set(product(actors,f['verbs'],f['objects']))|set(product(actors,f['verbs'],f['objects'],f['adverbs']))
        need(len(extra)==576 and not extra & langs[action],'Distinct motif choices')
        langs[action]|=extra
        for j,actor in enumerate(actors):
            context_frames[k+'-named-'+str(j)]=(action,actor,False)
            context_frames[k+'-implicit-'+str(j)]=(action,actor,True)
        states[0]['edges'].append({'grammar':entry,'to':1+(i-1)*5,'maxWords':4})
    def state_id(phase,i,focus):
        return 1+phase*40+i*5+focus
    for phase in (0,1):
        for i,s in enumerate(p['scenes']):
            k=s['id']
            for focus in range(5):
                edges=[{'grammar':k+'-named-'+str(j),'to':state_id(phase,i,j+1),'maxWords':7} for j in range(4)]
                if focus:edges.append({'grammar':k+'-implicit-'+str(focus-1),'to':state_id(phase,i,focus),'maxWords':7})
                edges.append({'grammar':k+'-progress','to':state_id(1,i,0),'maxWords':8} if phase==0 else {'grammar':k+'-resolution','to':81,'maxWords':3})
                edges.append({'grammar':k+'-interaction','to':state_id(phase,i,0),'maxWords':7})
                states.append({'accept':False,'edges':edges})
    states.append({'accept':True,'edges':[]})
    res=g['resources'];graphs={s['id']:s['graph'] for s in res['sentences']}
    expected_ids=(set(langs)-set(coord_frames))|set(context_frames)
    need(len(res['sentences'])==96 and set(graphs)==expected_ids and res['stories']==[{'id':'story','states':states}],'Resources')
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
    def accepted_context(k,tokens):
        if k not in context_frames:return accepted(k,tokens)
        source,actor,implicit=context_frames[k]
        if not implicit:return bool(tokens and tokens[0]==actor and accepted(source,tokens))
        if tokens and tokens[0]=='they':return accepted(source,(actor,*tokens[1:]))
        return accepted(source,(actor,*tokens))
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
                need(accepted_context(k,prefix),'Unexpected clause '+k)
                need(len(prefix) in actual,'Unexpected length')
                actual[len(prefix)]+=1
            for e in v['edges']:
                for word in e['words']:walk(e['to'],(*prefix,word))
        walk(graph['start'],())
        need(actual==expected,'Exact clause counts '+k)
    counts={}
    for k,graph in graphs.items():
        if k not in context_frames:
            counts[k]={w:sum(len(t)==w for t in langs[k]) for w in range(1,9)}
        else:
            source,actor,implicit=context_frames[k];shift=0
            counts[k]={w:sum(t[0]==actor and len(t)==w+shift for t in langs[source]) for w in range(1,9)}
            pairs=sum(len(objects)*(len(objects)-1) for (who,_),(objects,modifiers) in coord_frames[source].items() if who==actor)
            need(pairs==2368,'Actor-specific pair capacity')
            for w,n in [(5,pairs),(6,pairs*16),(7,pairs*64)]:counts[k][w]+=n
            if implicit:
                named=counts[k].copy()
                for w in range(1,8):counts[k][w]+=named[w+1]
        audit_graph(k,graph,counts[k])
    # The compiler requires disjoint first tokens for every outgoing grammar.
    for state in states:
        seen=set()
        for edge in state['edges']:
            graph=graphs[edge['grammar']]
            roots={w for e in graph['nodes'][graph['start']]['edges'] for w in e['words']}
            need(not seen.intersection(roots),'Disjoint story roots');seen.update(roots)
    schedule=r['capacity'];need([v['size'] for v in schedule]==[32,33,256,264],'Widths')
    maxw=max(v['words'] for v in schedule);need(maxw<=1024,'Bound')
    dp=[[0]*len(states) for _ in range(maxw+1)];dp[0][0]=1
    for w,row in enumerate(dp):
        for i,s in enumerate(states):
            for e in s['edges']:
                for k,n in counts[e['grammar']].items():
                    if w+k<=maxw:dp[w+k][e['to']]+=row[i]*n
    totals=[row[81] for row in dp];prev=0
    cap_fn=next(f for f in g['program']['functions'] if f['name']=='capacityFor')
    body=cap_fn['body']
    for i,v in enumerate(schedule):
        need(body['op']=='if' and body['test']['name']=='natEq' and body['test']['args'][0]=={'op':'var','name':'size'} and int(body['test']['args'][1]['value'])==v['size'] and int(body['then']['value'])==int(v['exactCapacity']),'Literal capacity binding')
        body=body['else']
        w=v['words'];target=1<<(8*(v['size']+4))
        need(w>prev and totals[w]>=target and all(n<target for n in totals[prev+1:w]),'Minimum schedule')
        need(int(v['exactCapacity'])==totals[w] and int(v['target'])==target,'Exact count')
        c=r['certificate']['sizes'][i]
        need(c['size']==v['size'] and c['maxWords']==w and int(c['capacity'])==totals[w] and int(c['frameCount'])==target,'Certificate counts')
        prev=w
    need(body=={'op':'nat','value':'1'},'Literal capacity default')
    def inspect(row):
        text=row['text'];need(text.endswith('.') and sha256(text.encode()).hexdigest()==row['textSha256'],'Text digest')
        clauses=[tuple(c.lower().split(' ')) for c in text[:-1].split('. ')]
        matches=[s['id'] for s in p['scenes'] if clauses[0] in langs[s['id']+'-entry']]
        need(len(matches)==1 and len(clauses)>2,'Unique entry')
        sid=matches[0]
        scene=next(s for s in p['scenes'] if s['id']==sid)
        actors=[p['aliases'][c] for c in scene['characters']]
        original_words=sum(map(len,clauses));focus=None;implicit_n=0;pronoun_n=0;fragment_n=0;marked_n=0
        expected_path=[sid+'-entry']
        for i,c in enumerate(clauses[1:-1],1):
            if c in langs[sid+'-progress']:
                expected_path.append(sid+'-progress');focus=None
            elif c[0]=='meanwhile':
                need(c in langs[sid+'-interaction'],'Marked interaction')
                expected_path.append(sid+'-interaction');focus=None;marked_n+=1;clauses[i]=c[1:]
            elif c[0] in actors:
                focus=actors.index(c[0]);expected_path.append(sid+'-named-'+str(focus))
                need(accepted_context(expected_path[-1],c),'Named clause')
            else:
                need(focus is not None,'Unbound implicit actor')
                expected_path.append(sid+'-implicit-'+str(focus))
                need(accepted_context(expected_path[-1],c),'Implicit clause')
                if c[0]=='they':
                    clauses[i]=(actors[focus],*c[1:]);pronoun_n+=1
                else:
                    clauses[i]=(actors[focus],*c);fragment_n+=1
                implicit_n+=1
        expected_path.append(sid+'-resolution')
        context_text='. '.join(' '.join(c).capitalize() for c in clauses)+'.'
        context_hash=sha256(context_text.encode()).hexdigest()
        positions=[i for i,c in enumerate(clauses[1:-1],1) if c in langs[sid+'-progress']]
        need(len(positions)==1,'Exactly one progress action');pos=positions[0]
        middle=[c for i,c in enumerate(clauses[1:-1],1) if i!=pos]
        need(clauses[-1] in langs[sid+'-resolution'] and all(accepted(sid+'-action',c) or ('meanwhile',*c) in langs[sid+'-interaction'] for c in middle),'Scene-locked actions and resolution')
        step=clauses[pos];progress_actor=alias[step[1]]
        ep=episode_frames[sid]
        matches=[f for f in families(sid) if list(step[2:5]) in f['steps'] and list(step[6:]) in f['actions']]
        need(len(matches)==1,'Unique matched route');route=matches[0]
        step_index=route['steps'].index(list(step[2:5]));action_index=route['actions'].index(list(step[6:]))
        need(len(step)==8 and step[5]=='and','Episode action shape')
        short=compact_by_scene[sid]
        subject,failure,repair,obj=setback_by_scene[sid]['pairs'][step_index]
        old_action=progress_by_scene[sid]['actions'][action_index]
        scene=next(s for s in p['scenes'] if s['id']==sid)
        dense_verbs={v for f in dense['frames'] if f['scene']==sid for v in f['verbs']}
        dense_n=0;coord_n=0;signature_n=0;motif_n=0;expanded=list(clauses)
        for i,c in enumerate(clauses[1:-1],1):
            if i==pos:continue
            if c[1] in motif_frames[sid]['verbs']:
                motif_n+=1;expanded[i]=(c[0],scene['verbs'][0],scene['objects'][0])
            if c[1] in signature_frames[alias[c[0]]]['verbs']:
                signature_n+=1;expanded[i]=(c[0],scene['verbs'][0],scene['objects'][0])
            if 'and' in c:
                coord_n+=1;expanded[i]=c[:c.index('and')]
            if c[1] in dense_verbs:
                dense_n+=1;expanded[i]=(c[0],scene['verbs'][0],scene['objects'][0])
        expanded[0]=tuple(goal_by_scene[sid]['opening'])
        expanded[pos]=('then',subject,failure,'but',step[1],repair,obj,'and',*old_action)
        expanded[-1]=('finally',*short['closing'])
        expanded_text='. '.join(' '.join(x).capitalize() for x in expanded)+'.'
        need(original_words==next(v['words'] for v in schedule if v['size']==row['bytes']),'Word count')
        ids={alias[c[0]] for c in middle}|{progress_actor};pairs=set();n=0;cause_n=0
        for c in middle:
            if c[1] in frame_by_scene[sid]['verbs'] or c[1] in triggers:
                need(c[0]!=c[2] and c[2] in alias,'Distinct interaction target')
                ids.add(alias[c[2]]);pairs.add(alias[c[0]]+'>'+alias[c[2]]);n+=1
                if c[1] in triggers:
                    need(len(c)==6 and c[3]=='so' and c[2]==c[4],'Linked responder');cause_n+=1
        return sid,sorted(ids),sorted(pairs),n,cause_n,pos,progress_actor,subject,repair,sha256(expanded_text.encode()).hexdigest(),dense_n,coord_n,implicit_n,context_hash,pronoun_n,fragment_n,marked_n,signature_n,motif_n,step_index,action_index,ep['source']['url'],route['routeId'],expected_path
    need([(x['bytes'],x['index']) for x in r['examples']]==[(n,i) for n in (32,33) for i in range(8)],'Example roster')
    for row in r['examples']:
        result=inspect(row)
        need(row['path']==result[-1],'Example path')
    rows=report['coverage']['rows']
    need([(x['bytes'],x['index']) for x in rows]==[(n,i) for n in (32,33) for i in range(64)],'Coverage roster')
    observed=[]
    for row in rows:
        sid,cids,pairs,n,cause_n,pos,actor,obstacle,repair,parent_hash,dense_n,coord_n,implicit_n,context_hash,pronoun_n,fragment_n,marked_n,signature_n,motif_n,step_index,action_index,source_url,route_id,_=inspect(row);need(row['settingId']==sid and row['characterIds']==cids and row['pairs']==pairs and row['interactionClauses']==n and row['causeClauses']==cause_n and row['goalResolved'] is True and row['progressCount']==1 and row['progressPosition']==pos and row['progressCharacter']==actor and row['recoveryCharacter']==actor and row['setback']==obstacle and row['recoveryVerb']==repair and row['setbackRecovered'] is True and row['projectedParentTextSha256']==parent_hash and row['denseClauses']==dense_n and row['coordinatedClauses']==coord_n and row['implicitClauses']==implicit_n and row['contextExpandedSha256']==context_hash and row['pronounClauses']==pronoun_n and row['fragmentClauses']==fragment_n and row['markedInteractions']==marked_n==n and row['signatureClauses']==signature_n and row['motifClauses']==motif_n and row['episodeStepIndex']==step_index and row['episodeActionIndex']==action_index and row['episodeSource']==source_url and row['episodeRoute']==route_id and row['episodeCompleted'] is True,'Witness coverage')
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
        implicit_n=sum(x['implicitClauses'] for x in group);context_stories=sum(x['implicitClauses']>0 for x in group)
        need(w['implicitClauses']==implicit_n and w['storiesWithContext']==context_stories,'Context summary')
        pronoun_n=sum(x['pronounClauses'] for x in group);fragment_n=sum(x['fragmentClauses'] for x in group)
        need(w['pronounClauses']==pronoun_n and w['fragmentClauses']==fragment_n and implicit_n==pronoun_n+fragment_n,'Pronoun and fragment summary')
        need(w['storiesWithPronouns']==sum(x['pronounClauses']>0 for x in group) and w['storiesWithFragments']==sum(x['fragmentClauses']>0 for x in group),'Pronoun and fragment story counts')
        need(w['markedInteractions']==sum(x['markedInteractions'] for x in group)==n,'Marked interaction summary')
        signature_n=sum(x['signatureClauses'] for x in group);signature_stories=sum(x['signatureClauses']>0 for x in group)
        need(w['signatureClauses']==signature_n and w['storiesWithSignatures']==signature_stories,'Signature summary')
        motif_n=sum(x['motifClauses'] for x in group);motif_stories=sum(x['motifClauses']>0 for x in group)
        need(w['motifClauses']==motif_n and w['storiesWithMotifs']==motif_stories,'Motif summary')
        need(w['completedEpisodes']==len(group),'Mandatory episode summary')
        original=sum(x['episodeRoute']=='original' for x in group);alternate=len(group)-original
        route_pairs=sorted({x['settingId']+':'+x['episodeRoute'] for x in group})
        need(w['originalRoutes']==original and w['alternateRoutes']==alternate and w['routePairs']==route_pairs,'Route coverage summary')
        observed.append({'originalRoutes':original,'alternateRoutes':alternate,'routePairs':route_pairs,'completedEpisodes':len(group),'motifClauses':motif_n,'storiesWithMotifs':motif_stories,'signatureClauses':signature_n,'storiesWithSignatures':signature_stories,'pronounClauses':pronoun_n,'fragmentClauses':fragment_n,'implicitClauses':implicit_n,'storiesWithContext':context_stories,'coordinatedClauses':coord_n,'storiesWithCoordination':coord_stories,'denseClauses':dense_n,'storiesWithDenseClauses':dense_stories,'recoveredStories':len(group),'resolvedStories':len(group),'causeClauses':cause_n,'storiesWithCauses':cause_stories,'bytes':w['bytes'],'characters':len(c),'settings':len(s),'directedScenePairs':len(pairs),'interactionClauses':n,'storiesWithInteractions':stories,'missingCharacters':sorted(chars-c),'missingSettings':sorted(settings-s)})
    return {'schema':'BFL-glimmerfable-episode-routes-audit/1','mode':mode,'languageChecks':96,'capacityChecks':4,'witnessChecks':len(rows),'exampleChecks':len(r['examples']),'observed':observed,'finalModelEligible':False,'limitations':'Independent language, count and witness-text checks; recovery is hosted producer evidence, not independently executed here.'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory',type=Path)
    print(json.dumps(audit(p.parse_args().directory),indent=2,sort_keys=True))
