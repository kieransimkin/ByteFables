"""Independent exact source-graph restriction and subject-lock capacity audit."""
import argparse
from hashlib import sha256
from pathlib import Path
import importlib.util
import json
import re

HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('clauses',HERE/'verify-glimmerfable-reviewed-clauses.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
SUBJECTS=[['records','accountants'],['records','archivists'],['inspection','engineers'],
          ['inspection','mechanics'],['laboratory','biologists'],['laboratory','chemists']]
SIZES=(32,33,256,264)
FORMS=('triples','modified')
DOC=HERE.parents[1]/'docs/research-paper'

def need(ok,msg):
    if not ok:raise ValueError(msg)

def restrict(graph,theme,subject):
    # Independently reconstruct each edge, preserving all other tokens.
    nodes={}
    changed=0
    for key,node in graph['nodes'].items():
        edges=[]
        for e in node['edges']:
            words=e['words']
            if key in (graph['start'],'actor') and e['to']==theme+'-action':
                need(subject in words,'Subject missing in parent')
                words=[subject];changed+=1
            edges.append({**e,'words':words})
        nodes[key]={**node,'edges':edges}
    need(changed>0,'Restriction')
    return {**graph,'nodes':nodes}

def audit(source,out):
    ledger=json.loads((DOC/'glimmerfable-theme-continuity-hosted-v1.json').read_bytes())
    raw=(out/'report.json').read_bytes();report=json.loads(raw)
    need(report['schema']=='BFL-glimmerfable-subject-continuity/1' and
         report['subjects']==SUBJECTS and report['selectedModel'] is None and
         report['humanMemorabilityMeasured'] is False,'Scope')
    need([r['form'] for r in report['records']]==list(FORMS),'Forms')
    capacities=examples=0
    for r in report['records']:
        need(r['status']=='research-qualified','Unqualified variant')
        parent=next(x for x in ledger['variants'] if x['form']==r['form'])
        b=(source/(parent['id']+'.genome.json')).read_bytes()
        need(sha256(b).hexdigest()==parent['fileSha256'],'Source bytes')
        g=json.loads(b)
        need(a.canonical_hash(g)==parent['id']==r['sourceId'],'Parent identity')
        src={s['id']:s['graph'] for s in g['resources']['sentences']}
        child=json.loads((out/(r['id']+'.genome.json')).read_bytes())
        need(a.canonical_hash(child)==r['id']!=parent['id'],'Child identity')
        resources=child['resources']
        graphs={s['id']:s['graph'] for s in resources['sentences']}
        expected={s+'-'+k:restrict(src[t+'-'+k],t,s) for t,s in SUBJECTS for k in ('first','tail')}
        need(graphs==expected and len(resources['sentences'])==12,'Graph restrictions')
        states=[{'accept':False,'edges':[{'grammar':s+'-first','to':i+1,'maxWords':3}
                                         for i,(_,s) in enumerate(SUBJECTS)]}]
        states += [{'accept':True,'edges':[{'grammar':s+'-tail','to':i+1,'maxWords':5}]}
                   for i,(_,s) in enumerate(SUBJECTS)]
        need(resources['stories']==[{'id':'story','states':states}],'Subject state lock')
        counts={};transitions={}
        for name,graph in graphs.items():
            counts[name],transitions[name]=a.graph_counts(graph)
        def entries(name):return [{'words':w,'capacity':str(n)} for w,n in sorted(counts[name].items())]
        need(r['bySubject']=={s:{'theme':t,'first':entries(s+'-first'),'tail':entries(s+'-tail')}
                              for t,s in SUBJECTS},'Counts')
        for _,s in SUBJECTS:
            need(set(transitions[s+'-first'][graphs[s+'-first']['start']])=={s},'Unique opening')
        schedule=r['capacity']
        need([v['size'] for v in schedule]==list(SIZES),'Sizes')
        maxw=max(v['words'] for v in schedule);need(0<maxw<=1024,'Bound')
        dp=[[0]*len(states) for _ in range(maxw+1)];dp[0][0]=1
        for w,row in enumerate(dp):
            for i,st in enumerate(states):
                for e in st['edges']:
                    for k,n in counts[e['grammar']].items():
                        if k<=e['maxWords'] and w+k<=maxw:dp[w+k][e['to']]+=row[i]*n
        total=[sum(row[1:]) for row in dp]
        cert=r['certificate'];need(cert['status']=='construction-verified' and cert['checksumBits']==32,'Certificate')
        need(r['language']['status']=='reference-qualified' and r['validation']['status']=='tested' and
             r['validation']['tests']==28 and r['validation']['mutationAccepts']==0,'Validation')
        prev=0
        for i,v in enumerate(schedule):
            w=v['words'];target=1<<(8*(SIZES[i]+4))
            need(w>prev and total[w]>=target and all(n<target for n in total[prev+1:w]),'Schedule')
            need(int(v['target'])==target and int(v['exactCapacity'])==total[w] and
                 v['parentWords']==parent['words'][i] and v['extraWords']==w-parent['words'][i],'Capacity')
            c=cert['sizes'][i]
            need(c['size']==SIZES[i] and c['maxWords']==w and int(c['capacity'])==total[w] and
                 int(c['frameCount'])==target,'Certificate counts')
            prev=w;capacities+=1
        need([(e['bytes'],e['index']) for e in r['examples']]==[(w,i) for w in (32,33) for i in range(8)],'Example roster')
        def accepts(name,tokens):
            graph=graphs[name];state=graph['start']
            for token in tokens:
                if token not in transitions[name][state]:return False
                state=transitions[name][state][token]
            return graph['nodes'][state]['accept']
        for e in r['examples']:
            text=e['text']
            need(sha256(text.encode()).hexdigest()==e['textSha256'] and
                 re.fullmatch(r'[A-Z][a-z]*(?: [a-z]+)*\.(?: [A-Z][a-z]*(?: [a-z]+)*\.)*',text) is not None,'Canonical story')
            clauses=[s.lower().split(' ') for s in text[:-1].split('. ')]
            matches=[[t,s] for t,s in SUBJECTS if accepts(s+'-first',clauses[0])]
            need(matches==[[e['theme'],e['subject']]] and
                 all(accepts(e['subject']+'-tail',c) for c in clauses[1:]),'Subject trace')
            need(sum(map(len,clauses))==next(v['words'] for v in schedule if v['size']==e['bytes']),'Length')
            examples+=1
    need({p.name for p in out.glob('*.genome.json')}=={r['id']+'.genome.json' for r in report['records']},'Genome files')
    return dict(schema='BFL-glimmerfable-subject-continuity-audit/1',reportSha256=sha256(raw).hexdigest(),
                arithmeticMatched=True,variants=2,capacityChecks=capacities,examplePathChecks=examples,
                limitations='Independent graph and path counts, not independent codec execution or human narrative judgments.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',type=Path);p.add_argument('out',type=Path)
    args=p.parse_args();print(json.dumps(audit(args.source,args.out),indent=2,sort_keys=True))
