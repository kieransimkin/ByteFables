"""Independent graph/path and capacity audit for reviewed clause experiments."""
import argparse
from collections import Counter
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
import re

DOMAIN='BFL-glimmerfable-reviewed-clauses/1'
SIZES=(32,33,256,264)
VARIANTS=[f'{s}-{m}' for s in ('absurd','diligent','mixed') for m in ('triples','modified')]
BUDGETS=(23,24,30,36,48,64)


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def canonical_hash(x):
    return sha256(json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()


def graph_counts(graph):
    nodes=graph['nodes']
    # Validate the complete graph independently, including disjoint tokens.
    transitions={}
    for key,node in nodes.items():
        need(type(node['accept']) is bool,'Acceptance flag')
        t={}
        for edge in node['edges']:
            need(edge['to'] in nodes and edge['words'],'Edge')
            for token in edge['words']:
                need(re.fullmatch('[a-z]{1,64}',token) is not None and token not in t,'Deterministic token')
                t[token]=edge['to']
        transitions[key]=t
    visiting=set()
    reached=set()

    @lru_cache(None)
    def paths(state):
        need(state not in visiting,'Graph cycle')
        visiting.add(state)
        reached.add(state)
        result=Counter({0:1}) if nodes[state]['accept'] else Counter()
        # Independently sum over grouped transitions with multiplicities.
        for dest,mult in Counter(transitions[state].values()).items():
            for length,n in paths(dest):
                result[length+1]+=n*mult
        visiting.remove(state)
        need(result,'Unproductive state')
        return tuple(sorted(result.items()))

    counts=dict(paths(graph['start']))
    need(reached==set(nodes),'Unreachable states')
    need(counts and all(3<=w<=5 and n>0 for w,n in counts.items()),'Clause lengths')
    return counts,transitions


def exact_story_counts(clauses,limit):
    # Independent forward propagation rather than backward convolution.
    counts=[0]*(limit+1)
    counts[0]=1
    for w,n in enumerate(counts):
        for k,capacity in clauses.items():
            if w+k<=limit:
                counts[w+k]+=n*capacity
    return counts


def audit_record(r,directory):
    if r['status']=='construction-error':
        need(isinstance(r['reason'],str) and bool(r['reason']),'Construction error reason')
        return 0,0,0
    clauses={v['words']:int(v['capacity']) for v in r['clauseCounts']}
    need(len(clauses)==len(r['clauseCounts']) and clauses and
         all(type(w) is int and 3<=w<=5 and n>0 for w,n in clauses.items()),'Clause count roster')
    if r['name'].endswith('-triples'):
        need(set(clauses)=={3},'Triple resource')
    need(set(r['capacity'])==set(map(str,SIZES)),'Width roster')
    words=[r['capacity'][str(w)]['words'] for w in SIZES]
    need(all(type(w) is int and 1<=w<=1024 for w in words) and
         words==sorted(set(words)),'Distinct schedule')
    counts=exact_story_counts(clauses,max(64,*words))
    prior=0
    for size,w in zip(SIZES,words,strict=True):
        record=r['capacity'][str(size)]
        target=1<<(8*(size+4))
        need(int(record['target'])==target and int(record['exactCapacity'])==counts[w] and
             counts[w]>=target and all(n<target for n in counts[prior+1:w]),'Exact schedule')
        prior=w
    need(r['qualifies23'] is (words[0]<=23) and r['qualifies24'] is (words[1]<=24),'Word-cap flags')
    need([v['words'] for v in r['budgets']]==list(BUDGETS),'Budget roster')
    for v in r['budgets']:
        n=counts[v['words']]
        need(int(v['exactCapacity'])==n and v['enough256'] is (n>=1<<288) and
             v['enough264'] is (n>=1<<296),'Budget capacity')
    if r['status']!='research-qualified':
        need(r['status'] in ('rejected-before-sampling','rejected-validation'),'Disposition')
        need(not (directory/(r['id']+'.genome.json')).exists(),'Rejected genome must not be emitted')
        return 10,0,0
    need(r['certificate']['status']=='construction-verified' and r['certificate']['checksumBits']==32 and
         r['language']['status']=='reference-qualified','Qualification flags')
    need(r['validation']['status']=='tested' and r['validation']['mutationAccepts']==0 and
         r['validation']['tests']==28,'Public boundary and transfer fixture receipts')
    need(re.fullmatch('[0-9a-f]{64}',r['id']) is not None,'Genome identity')
    genome=json.loads((directory/(r['id']+'.genome.json')).read_bytes())
    need(canonical_hash(genome)==r['id'] and canonical_hash(genome['resources'])==r['grammarSha256'],'Genome digest')
    resources=genome['resources']
    need(len(resources['sentences'])==1 and resources['stories']==[
        {'id':'story','states':[{'accept':True,'edges':[{'grammar':'reviewed-clause','to':0,'maxWords':5}]}]}],
        'Repeating clause resource')
    graph=resources['sentences'][0]['graph']
    actual,transitions=graph_counts(graph)
    need(clauses==actual,'Independent graph cardinality')
    cert=r['certificate']['sizes']
    need([v['size'] for v in cert]==list(SIZES),'Certificate width')
    for v in cert:
        k=r['capacity'][str(v['size'])]
        need(v['maxWords']==k['words'] and int(v['capacity'])==int(k['exactCapacity']) and
             int(v['frameCount'])==int(k['target']),'Certificate capacity receipt')
    examples=r['examples']
    need([(e['bytes'],e['index']) for e in examples]==[(w,i) for w in SIZES[:2] for i in range(8)],'Examples')
    for e in examples:
        text=e['text']
        need(re.fullmatch(r'[A-Z][a-z]*(?: [a-z]+)*\.(?: [A-Z][a-z]*(?: [a-z]+)*\.)*',text) is not None and
             sha256(text.encode()).hexdigest()==e['textSha256'],'Canonical story digest')
        lengths=[]
        for clause in text[:-1].split('. '):
            tokens=clause.lower().split(' ')
            state=graph['start']
            for token in tokens:
                need(token in transitions[state],'Invalid clause path')
                state=transitions[state][token]
            need(graph['nodes'][state]['accept'] and 3<=len(tokens)<=5,'Complete clause')
            lengths.append(len(tokens))
        need(lengths==e['clauses'] and sum(lengths)==r['capacity'][str(e['bytes'])]['words'],'Story schedule')
    return 10,1,len(examples)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('directory',type=Path)
    a=p.parse_args()
    raw=(a.directory/'report.json').read_bytes()
    report=json.loads(raw)
    need(report['schema']==DOMAIN and report['variants']==VARIANTS and
         report['selectedModel'] is None and report['humanAcceptabilityMeasured'] is False and
         report['humanMemorabilityMeasured'] is False,'Scope')
    records=report['records']
    need([r['name'] for r in records]==VARIANTS,'Variant roster')
    capacity=graphs=examples=0
    for r in records:
        c,g,e=audit_record(r,a.directory)
        capacity+=c;graphs+=g;examples+=e
    need(graphs>0,'No qualified construction')
    need({p.name for p in a.directory.glob('*.genome.json')}==
         {r['id']+'.genome.json' for r in records if r['status']=='research-qualified'},'Emitted genomes')
    result=dict(schema='BFL-glimmerfable-reviewed-clauses-audit/1',reportSha256=sha256(raw).hexdigest(),
        variantChecks=6,capacityChecks=capacity,qualifiedGraphChecks=graphs,examplePathChecks=examples,
        arithmeticMatched=True,limitations='Independent graph/cardinality and example path checks; codec executions and reference inclusion are producer receipts, not independently reimplemented.')
    print(json.dumps(result,indent=2,sort_keys=True))

if __name__=='__main__':
    main()
