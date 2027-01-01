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
    journey_raw=(HERE/'bass-ben-journeys-v1.json').read_bytes();journeys=json.loads(journey_raw)
    trips={f['from']:f for f in journeys['routes']}
    scene_by_id={s['id']:s for s in p['scenes']}
    need(journeys['schema']=='BFL-bass-ben-journeys/1' and journeys['status']=='authored-research-draft' and len(journeys['routes'])==len(trips)==8 and set(trips)==set(scene_by_id) and {t['to'] for t in trips.values()}==set(trips),'Journey scope')
    for k,t in trips.items():
        need(t['to']!=k and trips[t['to']]['to']==k and trips[t['to']]['character']==t['character'] and t['character'] in scene_by_id[k]['characters'] and t['character'] in scene_by_id[t['to']]['characters'],'Shared protagonist')
        expected=['the',t['to']] if t['to'] in ('pond','moon','farmyard') else episode_frames[t['to']]['opening'][:2]
        need(t['destination']==expected,'Travel destination binding')
    handoff_raw=(HERE/'bass-ben-causal-handoffs-v1.json').read_bytes();handoffs=json.loads(handoff_raw)
    links={h['from']:h for h in handoffs['handoffs']}
    need(handoffs['schema']=='BFL-bass-ben-causal-handoffs/1' and handoffs['status']=='authored-research-draft' and len(handoffs['handoffs'])==len(links)==8 and set(links)==set(trips),'Handoff scope')
    need(len({h['resource'] for h in links.values()})==8,'Distinct resources')
    for k,h in links.items():
        need(h['to']==trips[k]['to'] and h['resource'].isascii() and h['resource'].isalpha() and h['resource'].islower() and h['acquire'] in ('collected','saved','packed'),'Resource binding')
        need(len(h['actions'])==len({tuple(x) for x in h['actions']})==4 and all(len(x)==2 and all(w.isascii() and w.isalpha() and w.islower() for w in x) for x in h['actions']),'Resource actions')
        need(len(h['adverbs'])==len(set(h['adverbs']))==8 and all(w.isascii() and w.isalpha() and w.islower() for w in h['adverbs']),'Resource manners')
    variable_raw=(HERE/'bass-ben-variable-handoffs-v1.json').read_bytes();variables=json.loads(variable_raw)
    alternatives={h['from']:h for h in variables['alternatives']}
    need(variables['schema']=='BFL-bass-ben-variable-handoffs/1' and variables['status']=='authored-research-draft' and len(variables['alternatives'])==len(alternatives)==8 and set(alternatives)==set(links),'Variable scope')
    need(len({h['resource'] for h in [*links.values(),*alternatives.values()]})==16,'Distinct resources')
    for h in alternatives.values():
        need(h['resource'].isascii() and h['resource'].isalpha() and h['resource'].islower(),'Alternate resource')
        need(len(h['actions'])==len({tuple(x) for x in h['actions']})==4 and all(len(x)==2 and all(w.isascii() and w.isalpha() and w.islower() for w in x) for x in h['actions']),'Alternate actions')
    def choices(k):return [links[k],dict(links[k],**alternatives[k])]
    object_raw=(HERE/'bass-ben-object-context-v1.json').read_bytes();context=json.loads(object_raw)
    all_resources=[h for k in trips for h in choices(k)]
    need(context['schema']=='BFL-bass-ben-object-context/1' and context['status']=='authored-research-draft','Object context scope')
    need(context['pronouns']=={h['resource']:('it' if h['resource']=='oil' else 'them') for h in all_resources},'Object number agreement')
    past=context['past']
    need(set(past)=={x[0] for h in all_resources for x in h['actions']} and len(set(past.values()))==len(past) and all(w.isascii() and w.isalpha() and w.islower() for w in past.values()),'Inflection mapping')
    destination_raw=(HERE/'bass-ben-compact-destinations-v1.json').read_bytes();destinations=json.loads(destination_raw)
    purposes=destinations['purposes']
    need(destinations['schema']=='BFL-bass-ben-compact-destinations/1' and destinations['status']=='authored-research-draft','Destination scope')
    need(set(purposes)==set(trips) and len({tuple(x) for x in purposes.values()})==8 and all(len(x)==2 and all(w.isascii() and w.isalpha() and w.islower() for w in x) for x in purposes.values()),'Purpose vocabulary')
    event_raw=(HERE/'bass-ben-compact-events-v1.json').read_bytes();events=json.loads(event_raw)
    closings=events['closings']
    need(events['schema']=='BFL-bass-ben-compact-events/1' and events['status']=='authored-research-draft','Event scope')
    need(set(closings)==set(trips) and len({tuple(x) for x in closings.values()})==8 and all(len(x)==2 and all(w.isascii() and w.isalpha() and w.islower() for w in x) for x in closings.values()),'Closing vocabulary')
    def short_step(step):return [step[0],step[2]]
    short_role_raw=(HERE/'bass-ben-short-role-actions-v1.json').read_bytes();short_roles=json.loads(short_role_raw)
    short_frames={f['character']:f for f in short_roles['roles']}
    need(short_roles['schema']=='BFL-bass-ben-short-role-actions/1' and short_roles['status']=='authored-research-draft' and len(short_roles['roles'])==len(short_frames)==10 and set(short_frames)==set(p['aliases']),'Short role scope')
    need(all(len(f['verbs'])==len(set(f['verbs']))==16 and all(w.isascii() and w.isalpha() and w.islower() for w in f['verbs']) for f in short_frames.values()),'Short role vocabulary')
    vivid_raw=(HERE/'bass-ben-vivid-role-objects-v1.json').read_bytes();vivid=json.loads(vivid_raw)
    vivid_frames={f['character']:f['frames'] for f in vivid['roles']}
    need(vivid['schema']=='BFL-bass-ben-vivid-role-objects/1' and vivid['status']=='authored-research-draft' and len(vivid['roles'])==len(vivid_frames)==10 and set(vivid_frames)==set(p['aliases']),'Vivid role scope')
    for frames in vivid_frames.values():
        need(len(frames)==4 and len({v for f in frames for v in f['verbs']})==16,'Vivid verb groups')
        need(all(len(f['verbs'])==4 and len(f['objects'])==len(set(f['objects']))==8 and all(w.isascii() and w.isalpha() and w.islower() for w in f['verbs']+f['objects']) for f in frames),'Vivid vocabulary')
    report=json.loads((directory/'report.json').read_bytes())
    need(report['schema']=='BFL-glimmerfable-vivid-role-objects/1' and report['sourceSha256']==sha256(raw).hexdigest() and report['inventorySha256']==sha256(invraw).hexdigest() and report['roleSha256']==sha256(role_raw).hexdigest() and report['interactionSha256']==sha256(interaction_raw).hexdigest() and report['causeSha256']==sha256(cause_raw).hexdigest() and report['goalSha256']==sha256(goal_raw).hexdigest() and report['progressSha256']==sha256(progress_raw).hexdigest() and report['setbackSha256']==sha256(setback_raw).hexdigest() and report['compactSha256']==sha256(compact_raw).hexdigest() and report['denseSha256']==sha256(dense_raw).hexdigest() and report['signatureSha256']==sha256(signature_raw).hexdigest() and report['motifSha256']==sha256(motif_raw).hexdigest() and report['episodeSha256']==sha256(episode_raw).hexdigest() and report['routeSha256']==sha256(route_raw).hexdigest() and report['journeySha256']==sha256(journey_raw).hexdigest() and report['handoffSha256']==sha256(handoff_raw).hexdigest() and report['variableSha256']==sha256(variable_raw).hexdigest() and report['objectSha256']==sha256(object_raw).hexdigest() and report['destinationSha256']==sha256(destination_raw).hexdigest() and report['eventSha256']==sha256(event_raw).hexdigest() and report['shortRoleSha256']==sha256(short_role_raw).hexdigest() and report['vividRoleSha256']==sha256(vivid_raw).hexdigest(),'Source identity')
    need(report['selectedModel'] is None and report['finalModelEligible'] is False and report['humanMemorabilityMeasured'] is False,'Scope')
    mode='vivid-role-objects'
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
        langs[resolution]={tuple(closings[k])}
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
        need(len({tuple(short_step(step)) for f in fs for step in f['steps']})==8,'Short step collision')
        langs[k+'-progress']={('then',actor,*short_step(step),'and',*action) for f in fs for actor in [p['aliases'][trips[k]['character']]] for step in f['steps'] for action in f['actions']}
        need(len(langs[k+'-progress'])==32,'Protagonist route clauses')
        h=links[k];actor=p['aliases'][trips[k]['character']]
        langs[k+'-acquire']={(*closings[k],'and',actor,h['acquire'],h['resource'])}
        langs[k+'-travel']={('carried',ref,'to',*trips[k]['destination'],*purposes[trips[k]['to']]) for ref in (h['resource'],context['pronouns'][h['resource']])}
        langs[h['to']+'-use']={(actor,adv,past[verb],obj,'with',ref) for verb,obj in h['actions'] for adv in h['adverbs'] for ref in (h['resource'],context['pronouns'][h['resource']])}
        need(len(langs[h['to']+'-use'])==64,'Resource use choices')
        h=choices(k)[1]
        langs[k+'-alt-progress']={('next',*t[1:]) for t in langs[k+'-progress']}
        langs[k+'-alt-acquire']={(*closings[k],'and',actor,h['acquire'],h['resource'])}
        langs[k+'-alt-travel']={('carried',ref,'to',*trips[k]['destination'],*purposes[trips[k]['to']]) for ref in (h['resource'],context['pronouns'][h['resource']])}
        langs[h['to']+'-alt-use']={(actor,adv,past[verb],obj,'with',ref) for verb,obj in h['actions'] for adv in h['adverbs'] for ref in (h['resource'],context['pronouns'][h['resource']])}
        need(len(langs[h['to']+'-alt-use'])==64,'Alternate use choices')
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
            compound={(actor,v,*m,'and',u,*n) for v in f['verbs'] for u in f['verbs'] if v!=u for m in [(),*((x,) for x in f['adverbs'])] for n in [(),*((x,) for x in f['adverbs'])]}
            need(len(compound)==4536 and not compound & langs[action],'Distinct compound signature choices')
            langs[action]|=compound
            verbs=short_frames[character]['verbs']
            need(not set(verbs) & ({t[1] for t in langs[action] if t[0]==actor}|competing),'Short role collision')
            extra={(actor,v) for v in verbs}|{(actor,v,adv) for v in verbs for adv in f['adverbs']}
            need(len(extra)==144 and not extra & langs[action],'Distinct short role choices')
            langs[action]|=extra
            frames=vivid_frames[character]
            need(not {v for g in frames for v in g['verbs']} & ({t[1] for t in langs[action] if t[0]==actor}|competing),'Vivid role collision')
            pairs={(actor,v,o) for g in frames for v in g['verbs'] for o in g['objects']}
            extra=pairs|{(*t,adv) for t in pairs for adv in f['adverbs']}
            need(len(extra)==1152 and not extra & langs[action],'Distinct vivid role choices')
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
    def state_id(phase,i,focus):return 1+phase*40+i*5+focus
    states=[{'accept':i==113,'edges':[]} for i in range(146)]
    indices={s['id']:i for i,s in enumerate(p['scenes'])}
    def edge(grammar,to,max_words):return {'grammar':grammar,'to':to,'maxWords':max_words}
    for i,s in enumerate(p['scenes']):
        k=s['id'];dest=trips[k]['to'];d=indices[dest]
        states[0]['edges'].append(edge(k+'-entry',state_id(0,i,0),4))
        for phase in (0,1):
            for focus in range(5):
                edges=[edge(k+'-named-'+str(j),state_id(phase,i,j+1),7) for j in range(4)]
                if focus:edges.append(edge(k+'-implicit-'+str(focus-1),state_id(phase,i,focus),7))
                edges.extend([edge(k+'-resolution' if phase else k+'-progress',113 if phase else 81+i,2 if phase else 7),edge(k+'-interaction',state_id(phase,i,0),7)])
                if not phase:edges.append(edge(k+'-alt-progress',114+i,7))
                states[state_id(phase,i,focus)]['edges']=edges
        states[81+i]['edges']=[edge(k+'-acquire',89+i,6)]
        states[89+i]['edges']=[edge(k+'-travel',105+d,7)]
        states[105+d]['edges']=[edge(dest+'-use',state_id(1,d,0),6)]
        states[114+i]['edges']=[edge(k+'-alt-acquire',122+i,6)]
        states[122+i]['edges']=[edge(k+'-alt-travel',138+d,7)]
        states[138+d]['edges']=[edge(dest+'-alt-use',state_id(1,d,0),6)]
    kept=[i for i in range(146) if not (97<=i<105 or 130<=i<138)]
    indices={old:new for new,old in enumerate(kept)}
    terminal=indices[113]
    states=[{'accept':states[i]['accept'],'edges':[dict(e,to=indices[e['to']]) for e in states[i]['edges']]} for i in kept]
    need(len(states)==130,'Compact automaton size')
    res=g['resources'];graphs={s['id']:s['graph'] for s in res['sentences']}
    expected_ids=(set(langs)-set(coord_frames))|set(context_frames)
    need(len(res['sentences'])==152 and set(graphs)==expected_ids and res['stories']==[{'id':'story','states':states}],'Resources')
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
    totals=[row[terminal] for row in dp];prev=0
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
        need(sum(map(len,clauses))==next(v['words'] for v in schedule if v['size']==row['bytes']),'Word count')
        state=0;path=[];legs=[];travel=None;handoff=None;selected=None;object_pronouns=0;compound_n=0;short_role_n=0;vivid_n=0;characters=set();pronoun_n=0;fragment_n=0
        for c in clauses:
            matches=[e for e in states[state]['edges'] if len(c)<=e['maxWords'] and accepted_context(e['grammar'],c)]
            need(len(matches)==1,'Unique legal transition');e=matches[0];key=e['grammar'];path.append(key);state=e['to']
            if key.endswith('-entry'):
                leg={'settingId':key[:-6],'progressCharacter':None,'routeId':None,'stepIndex':None,'actionIndex':None,'completed':False}
                legs.append(leg)
            elif key.endswith('-acquire'):
                h=choices(leg['settingId'])[selected]
                need(c[-1]==h['resource'] and leg['progressCharacter']==trips[leg['settingId']]['character'],'Acquisition')
                leg['completed']=True;handoff={'resource':h['resource'],'acquire':h['acquire'],'acquired':True,'carried':False,'used':False,'actionIndex':None,'mannerIndex':None}
            elif key.endswith('-travel'):
                need(handoff is not None and handoff['acquired'] and c[0]=='carried' and c[1] in (handoff['resource'],context['pronouns'][handoff['resource']]),'Carry acquired resource')
                object_pronouns+=int(c[1]!=handoff['resource'])
                handoff['carried']=True
                t=trips[leg['settingId']];travel={x:t[x] for x in ('from','to','character')};characters.add(t['character'])
                need(list(c[3:5])==t['destination'] and list(c[5:])==purposes[t['to']],'Destination purpose binding')
                leg={'settingId':t['to'],'progressCharacter':None,'routeId':None,'stepIndex':None,'actionIndex':None,'completed':False};legs.append(leg)
            elif key.endswith('-use'):
                need(travel is not None and handoff is not None and handoff['carried'] and c[4]=='with' and c[5] in (handoff['resource'],context['pronouns'][handoff['resource']]) and alias[c[0]]==travel['character'],'Use carried resource')
                object_pronouns+=int(c[5]!=handoff['resource'])
                h=choices(travel['from'])[selected]
                action_index=next(i for i,(verb,obj) in enumerate(h['actions']) if (past[verb],obj)==tuple(c[2:4]));manner_index=h['adverbs'].index(c[1])
                handoff.update(used=True,actionIndex=action_index,mannerIndex=manner_index)
                leg.update(progressCharacter=travel['character'],routeId='resource-use',actionIndex=action_index);characters.add(travel['character'])
            elif key.endswith('-progress'):
                selected=int(key.endswith('-alt-progress'))
                found=[f for f in families(leg['settingId']) if list(c[2:4]) in [short_step(step) for step in f['steps']] and list(c[5:]) in f['actions']]
                need(len(found)==1,'Unique route');f=found[0];actor=alias[c[1]];characters.add(actor)
                leg.update(progressCharacter=actor,routeId=f['routeId'],stepIndex=[short_step(step) for step in f['steps']].index(list(c[2:4])),actionIndex=f['actions'].index(list(c[5:])))
            elif key.endswith('-resolution'):leg['completed']=True
            elif key.endswith('-interaction'):characters.update((alias[c[1]],alias[c[3]]))
            elif key in context_frames:
                _,actor,implicit=context_frames[key];characters.add(alias[actor])
                if implicit:
                    if c[0]=='they':pronoun_n+=1
                    else:fragment_n+=1
                body=c[1:] if not implicit or c[0]=='they' else c
                if body[0] in signature_frames[alias[actor]]['verbs'] and 'and' in body:compound_n+=1
                if body[0] in short_frames[alias[actor]]['verbs']:short_role_n+=1
                if any(body[0] in f['verbs'] for f in vivid_frames[alias[actor]]):vivid_n+=1
        need(state==terminal and len(legs)==2 and travel is not None and [x['settingId'] for x in legs]==[travel['from'],travel['to']] and all(x['completed'] and x['progressCharacter']==travel['character'] for x in legs),'Completed linked episodes')
        need(handoff is not None and handoff['acquired'] and handoff['carried'] and handoff['used'],'Completed handoff')
        return path,{'legs':legs,'travel':travel,'handoff':handoff,'resourceVariant':selected,'objectPronouns':object_pronouns,'destinationPurpose':' '.join(purposes[travel['to']]),'compoundClauses':compound_n,'shortRoleClauses':short_role_n,'vividRoleClauses':vivid_n,'characterIds':sorted(characters),'implicitClauses':pronoun_n+fragment_n,'pronounClauses':pronoun_n,'fragmentClauses':fragment_n}
    need([(x['bytes'],x['index']) for x in r['examples']]==[(n,i) for n in (32,33) for i in range(8)],'Example roster')
    for row in r['examples']:need(row['path']==inspect(row)[0],'Example path')
    rows=report['coverage']['rows']
    need([(x['bytes'],x['index']) for x in rows]==[(n,i) for n in (32,33) for i in range(64)],'Coverage roster')
    for row in rows:
        _,expected=inspect(row)
        need(all(row[k]==v for k,v in expected.items()),'Journey witness coverage')
    observed=[]
    need([w['bytes'] for w in report['coverage']['byWidth']]==[32,33],'Width roster')
    for w in report['coverage']['byWidth']:
        group=[x for x in rows if x['bytes']==w['bytes']]
        c=set().union(*(set(x['characterIds']) for x in group));s={l['settingId'] for x in group for l in x['legs']}
        pairs=sorted({x['travel']['from']+'>'+x['travel']['to'] for x in group})
        protagonists=sorted({x['travel']['character'] for x in group})
        resources=sorted({x['handoff']['resource'] for x in group})
        alternate=sum(x['resourceVariant']==1 for x in group)
        need(w['alternateResources']==alternate,'Alternate resource coverage')
        object_count=sum(x['objectPronouns'] for x in group);object_stories=sum(x['objectPronouns']>0 for x in group)
        need(w['objectPronouns']==object_count and w['storiesWithObjectPronouns']==object_stories,'Object reference coverage')
        compound_count=sum(x['compoundClauses'] for x in group);compound_stories=sum(x['compoundClauses']>0 for x in group)
        need(w['compoundClauses']==compound_count and w['storiesWithCompounds']==compound_stories,'Compound summary')
        short_count=sum(x['shortRoleClauses'] for x in group);short_stories=sum(x['shortRoleClauses']>0 for x in group)
        need(w['shortRoleClauses']==short_count and w['storiesWithShortRoles']==short_stories,'Short role summary')
        vivid_count=sum(x['vividRoleClauses'] for x in group);vivid_stories=sum(x['vividRoleClauses']>0 for x in group)
        need(w['vividRoleClauses']==vivid_count and w['storiesWithVividRoles']==vivid_stories,'Vivid role summary')
        need(w['completedHandoffs']==len(group) and w['resources']==resources,'Resource summary')
        need(w['completedJourneys']==len(group) and w['completedEpisodes']==2*len(group) and w['journeyPairs']==pairs and w['protagonists']==protagonists,'Journey summary')
        need(w['characterIds']==sorted(c) and w['settingIds']==sorted(s) and set(w['missingCharacters'])==chars-c and set(w['missingSettings'])==settings-s and w['finalModelEligible'] is False,'Coverage summary')
        observed.append({'bytes':w['bytes'],'completedHandoffs':len(group),'compoundClauses':compound_count,'storiesWithCompounds':compound_stories,'shortRoleClauses':short_count,'storiesWithShortRoles':short_stories,'vividRoleClauses':vivid_count,'storiesWithVividRoles':vivid_stories,'alternateResources':alternate,'objectPronouns':object_count,'storiesWithObjectPronouns':object_stories,'resources':resources,'completedJourneys':len(group),'completedEpisodes':2*len(group),'journeyPairs':pairs,'protagonists':protagonists,'characters':len(c),'settings':len(s)})
    return {'schema':'BFL-glimmerfable-vivid-role-objects-audit/1','mode':mode,'languageChecks':152,'capacityChecks':4,'witnessChecks':len(rows),'exampleChecks':len(r['examples']),'observed':observed,'finalModelEligible':False,'limitations':'Independent language, capacity and witness path audit; codec recovery uses producer evidence.'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory',type=Path)
    print(json.dumps(audit(p.parse_args().directory),indent=2,sort_keys=True))
