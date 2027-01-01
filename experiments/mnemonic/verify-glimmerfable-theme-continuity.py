"""Audit theme restrictions against exact source graphs and independent state DP."""
import argparse
from hashlib import sha256
from pathlib import Path
from collections import Counter
import importlib.util
import json

HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('clauses',HERE/'verify-glimmerfable-reviewed-clauses.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
DOC=HERE.parents[1]/'docs/research-paper'
THEMES=('records','inspection','laboratory')
SIZES=(32,33,256,264)
FORMS=('triples','modified')


def need(ok,msg):
    if not ok: raise ValueError(msg)


def restrict(graph,theme):
    # Copy the reachable subgraph after independently applying the two
    # allowed theme-selection filters. No other edge or token changes.
    result={'start':graph['start'],'nodes':{}}
    def visit(n):
        if n in result['nodes']:return
        node=graph['nodes'][n]
        edges=[e for e in node['edges'] if
               n not in (graph['start'],'actor') or
               e['to']==theme+'-action' or (n==graph['start'] and e['to']=='actor')]
        result['nodes'][n]={'accept':node['accept'],'edges':edges}
        for e in edges:visit(e['to'])
    visit(graph['start'])
    return result


def audit(source,out):
    ledger=json.loads((DOC/'glimmerfable-reviewed-clauses-hosted-v1.json').read_bytes())
    def load(name):
        r=next(x for x in ledger['variants'] if x['name']==name)
        raw=(source/(r['id']+'.genome.json')).read_bytes()
        need(sha256(raw).hexdigest()==r['fileSha256'],'Source bytes')
        g=json.loads(raw)
        need(a.canonical_hash(g)==r['id'],'Source ID')
        return r,g['resources']['sentences'][0]['graph']
    raw=(out/'report.json').read_bytes();report=json.loads(raw)
    need(report['schema']=='BFL-glimmerfable-theme-continuity/1' and
         report['selectedModel'] is None and report['humanMemorabilityMeasured'] is False,'Scope')
    need([r['form'] for r in report['records']]==list(FORMS),'Roster')
    opening,first=load('diligent-triples')
    examples=capacities=0
    for r in report['records']:
        need(r['status']=='research-qualified','Unqualified variant')
        control,tail=load('diligent-'+r['form'])
        need(r['sourceOpeningId']==opening['id'] and r['sourceControlId']==control['id'],'Parent identity')
        g=json.loads((out/(r['id']+'.genome.json')).read_bytes())
        need(a.canonical_hash(g)==r['id'],'New identity')
        resources=g['resources'];graphs={s['id']:s['graph'] for s in resources['sentences']}
        expected={t+'-'+suffix:restrict(graph,t) for t in THEMES
                  for suffix,graph in [('first',first),('tail',tail)]}
        need(graphs==expected and len(resources['sentences'])==6,'Exact restricted languages')
        states=[{'accept':False,'edges':[{'grammar':t+'-first','to':i+1,'maxWords':3}
                                         for i,t in enumerate(THEMES)]}]
        states += [{'accept':True,'edges':[{'grammar':t+'-tail','to':i+1,'maxWords':5}]}
                   for i,t in enumerate(THEMES)]
        need(resources['stories']==[{'id':'story','states':states}],'Theme lock automaton')
        counts={};transitions={}
        for name,graph in graphs.items():counts[name],transitions[name]=a.graph_counts(graph)
        def entries(name):return [{'words':w,'capacity':str(n)} for w,n in sorted(counts[name].items())]
        need(r['byTheme']=={t:{'first':entries(t+'-first'),'tail':entries(t+'-tail')} for t in THEMES},'Clause counts')
        roots=[set(transitions[t+'-first'][graphs[t+'-first']['start']]) for t in THEMES]
        need(sum(map(len,roots))==len(set.union(*roots)),'Disjoint openings')
        # Forward path propagation over (total words, story state).
        schedule=r['capacity'];need([v['size'] for v in schedule]==list(SIZES),'Widths')
        maxw=max(v['words'] for v in schedule)
        need(0<maxw<=1024,'Word bound')
        dp=[[0]*4 for _ in range(maxw+1)];dp[0][0]=1
        for w in range(maxw+1):
            for s,node in enumerate(states):
                for edge in node['edges']:
                    for length,n in counts[edge['grammar']].items():
                        if length<=edge['maxWords'] and w+length<=maxw:
                            dp[w+length][edge['to']]+=dp[w][s]*n
        total=[sum(row[1:]) for row in dp]
        prev=0
        cert=r['certificate'];need(cert['status']=='construction-verified' and cert['checksumBits']==32,'Certificate')
        need(r['language']['status']=='reference-qualified' and r['validation']['status']=='tested' and
             r['validation']['tests']==28 and r['validation']['mutationAccepts']==0,'Validation receipt')
        for i,v in enumerate(schedule):
            w=v['words'];target=1<<(8*(SIZES[i]+4))
            need(w>prev and total[w]>=target and all(n<target for n in total[prev+1:w]),'Exact schedule')
            need(int(v['target'])==target and int(v['exactCapacity'])==total[w] and
                 v['controlWords']==control['words'][i] and v['extraWords']==w-control['words'][i],'Capacity')
            c=cert['sizes'][i]
            need(c['size']==SIZES[i] and c['maxWords']==w and int(c['capacity'])==total[w] and int(c['frameCount'])==target,'Certificate capacity')
            prev=w;capacities+=1
        need([(e['bytes'],e['index']) for e in r['examples']]==[(w,i) for w in (32,33) for i in range(8)],'Examples')
        def accepts(name,tokens):
            graph=graphs[name];state=graph['start']
            for token in tokens:
                if token not in transitions[name][state]:return False
                state=transitions[name][state][token]
            return graph['nodes'][state]['accept']
        for e in r['examples']:
            text=e['text']
            need(sha256(text.encode()).hexdigest()==e['textSha256'],'Story hash')
            import re
            need(re.fullmatch(r'[A-Z][a-z]*(?: [a-z]+)*\.(?: [A-Z][a-z]*(?: [a-z]+)*\.)*',text) is not None,'Canonical text')
            clauses=[s.lower().split(' ') for s in text[:-1].split('. ')]
            matches=[t for t in THEMES if accepts(t+'-first',clauses[0])]
            need(matches==[e['theme']] and all(accepts(e['theme']+'-tail',c) for c in clauses[1:]),'Theme trace')
            need(sum(map(len,clauses))==next(v['words'] for v in schedule if v['size']==e['bytes']),'Exact length')
            examples+=1
    need(len(list(out.glob('*.genome.json')))==2,'Genome files')
    return dict(schema='BFL-glimmerfable-theme-continuity-audit/1',reportSha256=sha256(raw).hexdigest(),
                arithmeticMatched=True,variants=2,capacityChecks=capacities,examplePathChecks=examples,
                limitations='Independent graph and path arithmetic; recovery and inclusion proof are producer receipts.')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',type=Path);p.add_argument('out',type=Path)
    args=p.parse_args();print(json.dumps(audit(args.source,args.out),indent=2,sort_keys=True))
