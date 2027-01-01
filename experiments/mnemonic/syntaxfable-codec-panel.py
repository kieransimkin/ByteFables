"""Fixed descriptive SyntaxFable scores for reconstructed public codec stories."""
import argparse
import hashlib
import importlib.metadata as metadata
import importlib.util
import json
import math
from pathlib import Path

spec=importlib.util.spec_from_file_location('sad_transfer',Path(__file__).with_name('syntaxfable-sad-transfer.py'))
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
DOC=m.DOC
ARMS=m.ARMS
PROXIES=('coherent','recallDistinctiveness','semanticDistinctiveness')
TOL=1e-12

def need(ok,msg):
    if not ok:
        raise ValueError(msg)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def validate(panel,ledger):
    need(panel['schema']=='BFL-syntaxfable-codec-panel/1','Panel schema')
    expected={k:ledger['source'][k] for k in ('reportSha256','lockSha256','fixtureDigest')}
    need(panel['source']==expected,'Historical panel identity')
    catalogue=json.loads((DOC/'model-catalogue-v1.json').read_bytes())
    base=[v['genomeId'] for v in catalogue['families'][0]['versions']]
    ids=base+[v['id'] for v in ledger['candidates']]
    models=panel['models']
    need(len(ids)==len(set(ids))==10 and [v['id'] for v in models]==ids,'Frozen roster')
    need([v['role'] for v in models]==['Compact23','Control24']+['extended-finalist']*8,'Roles')
    expected_keys={(v,b,i) for v in ids for b in (32,33) for i in range(32)}
    seen=set()
    for r in panel['rows']:
        k=(r['genomeId'],r['bytes'],r['index'])
        need(k in expected_keys and k not in seen,'Fixture identity')
        seen.add(k)
        model=models[ids.index(k[0])]
        need(r['family']==model['family'] and r['role']==model['role'],'Model identity')
        need(r['fixture']==f'{k[1]}:{k[2]}' and r['textSha256']==sha(r['text'].encode())
             and r['words']==len(r['text'].split()) and r['words']>0,'Text identity')
        need(set(r['historicalProxies'])==set(PROXIES) and
             all(type(v) in (float,int) and math.isfinite(v) and 0<=v<=1
                 for v in r['historicalProxies'].values()),'Historical proxies')
    need(seen==expected_keys and len(panel['rows'])==640,'Panel completeness')
    return ids

def summarize(rows,ids,arms=ARMS):
    bykey={(r['genomeId'],r['bytes'],r['index']):r for r in rows}
    result={}
    for width in (32,33):
        models={}
        for genome in ids:
            sample=[bykey[(genome,width,i)] for i in range(32)]
            values={}
            for a in arms:
                scores=[r['scores'][a] for r in sample]
                comparisons={}
                for base in ids[:2]:
                    differences=[r['scores'][a]-bykey[(base,width,r['index'])]['scores'][a] for r in sample]
                    comparisons[base]=dict(meanDelta=math.fsum(differences)/32,
                        higher=sum(v>TOL for v in differences),lower=sum(v< -TOL for v in differences),
                        tied=sum(abs(v)<=TOL for v in differences))
                values[a]=dict(mean=math.fsum(scores)/32,minimum=min(scores),maximum=max(scores),
                    distinctScores=len(set(scores)),paired=comparisons)
            models[genome]=dict(rows=len(sample),scores=values)
        cohort=[r for r in rows if r['bytes']==width]
        correlations={}
        for a in arms:
            # Paired stimuli and related genomes are dependent. Descriptive only.
            s=[r['scores'][a] for r in cohort]
            correlations[a]={k:m.spearman(s,[r['historicalProxies'][k] for r in cohort]) for k in PROXIES}
        result[str(width)]=dict(rows=len(cohort),models=models,proxyRankAssociation=correlations)
    return result

def evaluate(panel,models,nlp,ids):
    inputs=[('public-codec',0,r['text']) for r in panel['rows']]
    cache=m.g.ab.extend_cache(inputs,m.f.cache_features(inputs,nlp))
    rows=[dict(**{k:v for k,v in r.items() if k!='text'},scores=m.score(r['text'],c,models))
          for r,c in zip(panel['rows'],cache,strict=True)]
    return dict(rows=rows,summary=summarize(rows,ids))

def main():
    import spacy
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('panel',type=Path)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('--model-wheel',type=Path,required=True)
    a=p.parse_args()
    need(sha(a.model_wheel.read_bytes())==m.g.original.MODEL_SHA256,'Model wheel')
    need(spacy.__version__==m.g.original.SPACY_VERSION and
         metadata.version('en-core-web-sm')==m.g.original.MODEL_VERSION,'Parser version')
    spacy.require_cpu()
    nlp=spacy.load('en_core_web_sm',exclude=['ner','lemmatizer'])
    need(nlp.meta['version']==m.g.original.MODEL_VERSION and
         {'tagger','parser','attribute_ruler'}<=set(nlp.pipe_names),'Pipeline')
    train_raw=a.train_tsv.read_bytes()
    train=m.b.parse(train_raw,m.b.SOURCES['in_domain_train'])
    ledger=json.loads((DOC/'syntaxfable-factorized-morphology-hosted-summary-v1.json').read_bytes())
    models,digests=m.fit_training(train,nlp,ledger)
    panel_raw=a.panel.read_bytes()
    panel=json.loads(panel_raw)
    ids=validate(panel,json.loads((DOC/'fixed-fitness-panel-results-v1.json').read_bytes()))
    report=evaluate(panel,models,nlp,ids)
    report.update(schema='BFL-syntaxfable-codec-panel-scores/1',modelFamily='SyntaxFable',
        panelSha256=sha(panel_raw),source=panel['source'],models=panel['models'],arms=list(ARMS),
        featureDigests=digests,trainingRows=len(train),trainingBlob=m.pre.git_blob(train_raw),
        vocabularySizes={a:len(v) for a,v in models.items()},
        selectedModel=None,developmentRead=False,sadRead=False,blimpRead=False,
        panelFitted=False,humanMemorabilityMeasured=False,humanAcceptabilityMeasured=False,
        limitations='Whole-story out-of-domain scores and descriptive paired differences; existing proxies are not human judgments. No fit or selection.')
    print(json.dumps(report,sort_keys=True,separators=(',',':')))

if __name__=='__main__':
    main()
