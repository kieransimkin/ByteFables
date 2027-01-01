"""Audit exact authored clause sets, story automata and frame schedules."""
import argparse
from hashlib import sha256
from itertools import product
from pathlib import Path
import importlib.util
import json

HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('clauses',HERE/'verify-glimmerfable-reviewed-clauses.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
SIZES=(32,33,256,264)
STAGES=('opening','middle','ending')
MODES=('sequence',)

def need(ok,msg):
    if not ok:raise ValueError(msg)

def expected_language(stage):
    result=set()
    for f in stage['frames']:
        for v,o in product(f['verbs'],f['objects']):
            result.add((stage['subject'],v,o))
            for m in f['modifiers']:
                result.add((stage['subject'],v,m,o))
    return result

def enumerate_graph(graph):
    # Enumerate the small authored language independently; reject cycles.
    def walk(node,active):
        need(node not in active,'Graph cycle')
        v=graph['nodes'][node]
        if v['accept']:yield ()
        for e in v['edges']:
            for suffix in walk(e['to'],active|{node}):
                for w in e['words']:yield (w,*suffix)
    paths=list(walk(graph['start'],set()))
    need(len(paths)==len(set(paths)),'Duplicate paths')
    return set(paths)

def audit(directory):
    source_raw=(HERE/'bass-ben-story-sources-v1.json').read_bytes()
    source=json.loads(source_raw)
    need(source['schema']=='BFL-bass-ben-story-sources/1' and source['status']=='authored-research-draft','Source scope')
    expected={t['id']+'-'+k:expected_language(t[k]) for t in source['themes'] for k in STAGES}
    for t in source['themes']:
        name=t['id'];opening=1 if name=='racing' else 0
        expected[name+'-prep']=expected_language(dict(t['opening'],frames=[t['opening']['frames'][opening]]))
        expected[name+'-action']=expected_language(dict(t['middle'],frames=[t['middle']['frames'][1]]))
    raw=(directory/'report.json').read_bytes();report=json.loads(raw)
    digest=sha256(source_raw).hexdigest()
    need(report['schema']=='BFL-glimmerfable-bass-ben-sequence/1' and report['sourceSha256']==digest and
         report['selectedModel'] is None and report['humanMemorabilityMeasured'] is False,'Report scope')
    need([r['mode'] for r in report['records']]==list(MODES),'Roster')
    capacities=examples=language_checks=0
    for r in report['records']:
        need(r['status']=='research-qualified' and r['sourceSha256']==digest,'Qualification')
        g=json.loads((directory/(r['id']+'.genome.json')).read_bytes())
        need(a.canonical_hash(g)==r['id'],'Genome identity')
        res=g['resources'];graphs={s['id']:s['graph'] for s in res['sentences']}
        langs=expected
        states=[{'accept':False,'edges':[]}]
        for i,t in enumerate(source['themes']):
            name=t['id'];required=1+3*i;loop=required+1;closing=required+2
            def edge(stage,to):
                return {'grammar':name+'-'+stage,'to':to,'maxWords':4}
            states[0]['edges'].append(edge('prep',required))
            states.append({'accept':False,'edges':[edge('action',loop)]})
            for accept in (False,True):
                states.append({'accept':accept,'edges':[edge('middle',loop),edge('opening',loop),edge('ending',closing)]})
        need(len(res['sentences'])==len(langs) and set(graphs)==set(langs),'Grammar roster')
        need(res['stories']==[{'id':'story','states':states}],'Story states')
        for name,graph in graphs.items():
            need(enumerate_graph(graph)==langs[name],'Exact authored language')
            language_checks+=1
        counts={name:{w:sum(len(x)==w for x in lang) for w in (3,4)} for name,lang in langs.items()}
        schedule=r['capacity'];need([v['size'] for v in schedule]==list(SIZES),'Sizes')
        maxw=max(v['words'] for v in schedule);need(0<maxw<=1024,'Bound')
        dp=[[0]*len(states) for _ in range(maxw+1)];dp[0][0]=1
        for w,row in enumerate(dp):
            for i,s in enumerate(states):
                for e in s['edges']:
                    for k,n in counts[e['grammar']].items():
                        if w+k<=maxw:dp[w+k][e['to']]+=row[i]*n
        total=[sum(row[i] for i,s in enumerate(states) if s['accept']) for row in dp]
        cert=r['certificate'];need(cert['status']=='construction-verified' and cert['checksumBits']==32,'Certificate')
        need(r['language']['status']=='open-research' and r['validation']['status']=='tested' and
             r['validation']['tests']==28 and r['validation']['mutationAccepts']==0,'Validation receipts')
        prev=0
        for i,v in enumerate(schedule):
            w=v['words'];target=1<<(8*(v['size']+4))
            need(w>prev and total[w]>=target and all(n<target for n in total[prev+1:w]),'Minimum schedule')
            need(int(v['target'])==target and int(v['exactCapacity'])==total[w],'Capacity')
            c=cert['sizes'][i]
            need(c['size']==v['size'] and c['maxWords']==w and int(c['capacity'])==total[w] and int(c['frameCount'])==target,'Certificate counts')
            prev=w;capacities+=1
        need([(e['bytes'],e['index']) for e in r['examples']]==[(w,i) for w in (32,33) for i in range(8)],'Example roster')
        for e in r['examples']:
            text=e['text']
            need(sha256(text.encode()).hexdigest()==e['textSha256'] and text.endswith('.'),'Text identity')
            clauses=[tuple(c.lower().split(' ')) for c in text[:-1].split('. ')]
            state=0;path=[]
            for tokens in clauses:
                matches=[edge for edge in states[state]['edges'] if tokens in langs[edge['grammar']]]
                need(len(matches)==1,'Unique clause transition')
                edge=matches[0];path.append(edge['grammar']);state=edge['to']
            need(states[state]['accept'] and path==e['path'],'Accepted narrative path')
            theme=path[0].removesuffix('-prep')
            need(path[1]==theme+'-action' and path[-1]==theme+'-ending' and all(x.startswith(theme+'-') for x in path),'Cast and theme invariants')
            need(sum(map(len,clauses))==next(v['words'] for v in schedule if v['size']==e['bytes']),'Exact length')
            examples+=1
    need({p.name for p in directory.glob('*.genome.json')}=={r['id']+'.genome.json' for r in report['records']},'Genome roster')
    return dict(schema='BFL-glimmerfable-bass-ben-sequence-audit/1',reportSha256=sha256(raw).hexdigest(),
      arithmeticMatched=True,variants=1,languageChecks=language_checks,capacityChecks=capacities,examplePathChecks=examples,
      limitations='Independent authored-language enumeration and path arithmetic, not independent codec execution or linguistic or human validation.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory',type=Path)
    print(json.dumps(audit(p.parse_args().directory),indent=2,sort_keys=True))
