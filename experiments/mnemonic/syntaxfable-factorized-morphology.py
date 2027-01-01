"""Fixed exploratory factorized morphology and dependency attribute features."""
import argparse
import hashlib
import importlib.metadata as metadata
import importlib.util
import json
import math
from pathlib import Path

def load(name,file):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).with_name(file))
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

g=load('granularity','syntaxfable-pos-granularity.py')
audit=load('source_influence','syntaxfable-source-influence.py')
b=g.b
NEW=('factor-morph-sequence','factor-morph-edge','combined-factor-sequence','combined-factor-edge')
PREVIOUS=g.PREVIOUS+g.NEW
BASE='combined-coarse-morph'
ATTRIBUTES=('Case','Degree','Gender','Mood','Number','Person','PronType','Tense','VerbForm','Voice')
KINDS=g.KINDS+('x','y','z')


def morph_values(token):
    values=token.morph.to_dict()
    return {k:','.join(sorted(values[k].split(','))) for k in ATTRIBUTES if k in values}


def factor_features(doc):
    tokens=[t for t in doc if not t.is_space and not t.is_punct]
    b.need(all(t.pos_ and t.dep_ for t in tokens),'Missing predicted annotation')
    by_id={t.i:t for t in tokens}
    b.need(len(by_id)==len(tokens),'Duplicate token index')
    values={t.i:morph_values(t) for t in tokens}
    # Boundary symbols carry no attributes. Skip windows with no observation
    # of the attribute; an absent value in a populated window is explicit.
    seq=[('^',{}),*((t.pos_,values[t.i]) for t in tokens),('$',{})]
    local=[]
    for n,prefix in ((2,'x'),(3,'y')):
        for i in range(len(seq)-n+1):
            window=seq[i:i+n]
            for k in ATTRIBUTES:
                if any(k in v for _,v in window):
                    local.append(prefix+':'+k+' '+' '.join(p+'|'+v.get(k,'_') for p,v in window))
    edges=[]
    for child in tokens:
        head=by_id.get(child.head.i)
        if head is None or head.i==child.i:
            continue
        h,c=values[head.i],values[child.i]
        direction='L' if child.i<head.i else 'R'
        for k in ATTRIBUTES:
            if k in h or k in c:
                edges.append('z:'+k+' '+head.pos_+'|'+h.get(k,'_')+' '+child.dep_+
                             ' '+child.pos_+'|'+c.get(k,'_')+' '+direction)
    return local,edges


def cache_features(rows,nlp):
    extra=[]
    class Capture:
        def pipe(self,*args,**kwargs):
            for doc in nlp.pipe(*args,**kwargs):
                extra.append(factor_features(doc))
                yield doc
    cache=g.cache_features(rows,Capture())
    for c,(local,edges) in zip(cache,extra,strict=True):
        c['factor-morph-sequence']=local
        c['factor-morph-edge']=edges
        c['combined-factor-sequence']=c[BASE]+local
        c['combined-factor-edge']=c[BASE]+edges
    return cache


def evaluate(rows,cache,structural,parser,ablation,expected):
    report=g.evaluate(rows,cache,structural,parser,ablation)
    b.need(audit.fold_digest(report)==expected['foldIntegerCountsSha256'],'Prior twenty-arm counts')
    b.need(report['parserFeatureSha256']==expected['parserFeatureSha256'] and
           report['coarseFeatureSha256']==expected['coarseFeatureSha256'],'Prior parser feature digests')
    audit.verify_receipt(report,audit.sensitivity(report),expected)
    for fold in report['folds']:
        group=fold['source']
        held=[i for i,r in enumerate(rows) if r[0]==group]
        texts={b.normalized(rows[i][2]) for i in held}
        train=[i for i,r in enumerate(rows) if r[0]!=group and b.normalized(r[2]) not in texts]
        b.need(len(train)==fold['trainingRows'],'Matched training rows')
        for a in NEW:
            model=g.original.fit_features(rows,cache,train,a)
            fold['vocabularySizes'][a]=len(model)
            coverage={k:dict(known=0,total=0) for k in KINDS}
            zero=0
            for row,i in zip(fold['rows'],held,strict=True):
                b.need(row['textSha256']==hashlib.sha256(rows[i][2].encode()).hexdigest(),'Row identity')
                fs=cache[i][a]
                known=[model[f] for f in fs if f in model]
                row['scores'][a]=math.fsum(known)/len(known) if known else 0.
                zero+=int(not known)
                for f in fs:
                    coverage[f[0]]['total']+=1
                    coverage[f[0]]['known']+=int(f in model)
            fold['parserCoverage'][a]=dict(featureMass=coverage,zeroKnownRows=zero)
            fold['byArm'][a]=b.auc(fold['rows'],a)
    for a in NEW:
        valid=[f['byArm'][a] for f in report['folds'] if f['byArm'][a]['auc'] is not None]
        counts={k:sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n=sum(counts.values())
        report['summary'][a]=dict(definedSources=len(valid),
            macroAuc=math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
            withinSourcePairWeightedAuc=(counts['concordant']+.5*counts['tied'])/n if n else None,
            comparableWithinSourcePairs=n,**counts)
        report['paired'][a]={}
        for control in (BASE,'combined-pos','coarse-morph'):
            ds=[dict(source=f['source'],delta=f['byArm'][a]['auc']-f['byArm'][control]['auc'])
                for f in report['folds'] if f['byArm'][a]['auc'] is not None and
                f['byArm'][control]['auc'] is not None]
            report['paired'][a][control]=dict(sources=ds,improved=sum(v['delta']>1e-12 for v in ds),
                worsened=sum(v['delta']< -1e-12 for v in ds),tied=sum(abs(v['delta'])<=1e-12 for v in ds),
                macroDelta=math.fsum(v['delta'] for v in ds)/len(ds) if ds else None)
    payload=json.dumps([[c['factor-morph-sequence'],c['factor-morph-edge']] for c in cache],
                       ensure_ascii=True,separators=(',',':')).encode()
    report.update(schema='BFL-syntaxfable-factorized-morphology/1',
        factorFeatureSha256=hashlib.sha256(payload).hexdigest(),attributes=list(ATTRIBUTES),
        priorGranularityReproduced=True,blimpRead=False,sadRead=False,
        limitations='Exploratory reused CoLA folds; predicted, not gold annotations. Feature mass changes. Public parser pretraining overlap unknown; no selection.')
    return report


def main():
    import spacy
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    for name in ('structural','parser','ablation','granularity'):
        p.add_argument(name+'_ledger',type=Path)
    p.add_argument('--model-wheel',type=Path,required=True)
    a=p.parse_args()
    b.need(hashlib.sha256(a.model_wheel.read_bytes()).hexdigest()==g.original.MODEL_SHA256,'Wheel identity')
    b.need(spacy.__version__==g.original.SPACY_VERSION and
           metadata.version('en-core-web-sm')==g.original.MODEL_VERSION,'Parser version')
    spacy.require_cpu()
    nlp=spacy.load('en_core_web_sm',exclude=['ner','lemmatizer'])
    b.need(nlp.meta['version']==g.original.MODEL_VERSION and
           {'tagger','parser','attribute_ruler'}<=set(nlp.pipe_names),'Pipeline')
    rows=b.parse(a.train_tsv.read_bytes(),b.SOURCES['in_domain_train'])
    report=evaluate(rows,cache_features(rows,nlp),*(json.loads(p.read_bytes()) for p in
        (a.structural_ledger,a.parser_ledger,a.ablation_ledger,a.granularity_ledger)))
    print(json.dumps(report,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
