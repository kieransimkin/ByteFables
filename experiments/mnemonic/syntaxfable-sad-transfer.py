"""Frozen 24-arm SAD journal transfer; fit exclusively on CoLA training."""
import argparse
from decimal import Decimal
import hashlib
import importlib.metadata as metadata
import importlib.util
import json
import math
from pathlib import Path

def load(name,file):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).with_name(file))
    m=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m

pre=load('preflight','syntaxfable-sad-preflight.py')
f=load('factor','syntaxfable-factorized-morphology.py')
g=f.g
b=f.b
structural=g.original.structural
ARMS=f.PREVIOUS+f.NEW
PARSER_ARMS=g.original.NEW+g.ab.NEW+g.NEW+f.NEW
TOL=1e-12
ROOT=pre.ROOT
DOC=ROOT/'docs/research-paper'
SUBSETS=('journalAll','journalWithoutTrainOrBlimpOverlap','exactDuplicateSensitivity')

def feature_digests(cache):
    def sha(keys):
        return pre.sha(json.dumps([[c[k] for k in keys] for c in cache],
                                  ensure_ascii=True,separators=(',',':')).encode())
    return dict(parserFeatureSha256=sha(('pos-sequence','dependency-edges')),
                coarseFeatureSha256=sha(('coarse-pos','coarse-morph')),
                factorFeatureSha256=sha(('factor-morph-sequence','factor-morph-edge')))

def fit_training(rows,nlp,ledger):
    cache=f.cache_features(rows,nlp)
    digests=feature_digests(cache)
    pre.need(all(ledger[k]==v for k,v in digests.items()),'Frozen training features')
    g.ab.extend_cache(rows,cache)
    models={a:structural.fit(rows,a) for a in structural.ARMS if a!='constant'}
    models.update({a:g.original.fit_features(rows,cache,range(len(rows)),a) for a in PARSER_ARMS})
    pre.need(set(models)==set(ARMS)-{'constant'} and set(ledger['summary'])==set(ARMS),'Frozen arm roster')
    return models,digests

def score(text,cache,models):
    result={'constant':0.}
    for a,model in models.items():
        features=cache[a] if a in PARSER_ARMS else structural.features(text,a)
        known=[model[k] for k in features if k in model]
        result[a]=math.fsum(known)/len(known) if known else 0.
    pre.need(all(math.isfinite(v) for v in result.values()),'Nonfinite score')
    return result

def ranks(values):
    order=sorted(range(len(values)),key=values.__getitem__)
    result=[0.]*len(values)
    i=0
    while i<len(order):
        j=i+1
        while j<len(order) and values[order[j]]==values[order[i]]:
            j+=1
        for k in order[i:j]:
            result[k]=(i+1+j)/2
        i=j
    return result

def spearman(x,y):
    pre.need(len(x)==len(y),'Correlation length')
    if len(x)<2:
        return None
    a,b=ranks(x),ranks(y)
    mean=(len(a)+1)/2
    da=[v-mean for v in a]
    db=[v-mean for v in b]
    norm=math.sqrt(math.fsum(v*v for v in da)*math.fsum(v*v for v in db))
    return math.fsum(u*v for u,v in zip(da,db,strict=True))/norm if norm else None

def auc(scores,labels):
    pre.need(len(scores)==len(labels) and all(x in (0,1) for x in labels),'AUC inputs')
    pos=[x for x,y in zip(scores,labels,strict=True) if y==1]
    neg=[x for x,y in zip(scores,labels,strict=True) if y==0]
    c=d=t=0
    for x in pos:
        for y in neg:
            gap=x-y
            if gap>TOL: c+=1
            elif gap< -TOL: d+=1
            else: t+=1
    n=c+d+t
    return dict(positive=len(pos),negative=len(neg),concordant=c,discordant=d,tied=t,
                pairs=n,auc=(c+.5*t)/n if n else None)

def binary_rule(norm,grammar):
    return 1 if norm>Decimal('.5') else 0 if norm<Decimal('.5') else grammar

def metrics(rows,arms=ARMS):
    result={}
    for a in arms:
        scores=[r['scores'][a] for r in rows]
        mean=[Decimal(r['meanRating']) for r in rows]
        norm=[Decimal(r['normalizedRating']) for r in rows]
        result[a]=dict(rows=len(rows),distinctScores=len(set(scores)),
            spearmanMeanRating=spearman(scores,mean),normalizedRatingSpearman=spearman(scores,norm),
            grammaticalityAuc=auc(scores,[r['grammaticality'] for r in rows]),
            publishedRuleBinaryAcceptabilityAuc=auc(scores,[r['ruleBinaryRating'] for r in rows]))
    return result

def evaluate(rows,models,nlp,train,blimp,protocol):
    journal=sorted((r for r in rows if r['source']==protocol['dataset']['journalSource']),
                   key=lambda r:r['id'])
    # Only unlabeled text enters the parser and frozen scoring functions.
    inputs=[('external',0,r['text']) for r in journal]
    cache=g.ab.extend_cache(inputs,f.cache_features(inputs,nlp))
    eligible,unique,_=pre.eligibility(rows,train,blimp,protocol['dataset']['journalSource'])
    eligible_ids={r['id'] for r in eligible}
    unique_ids={r['id'] for r in unique}
    output=[]
    for r,c in zip(journal,cache,strict=True):
        normalized=pre.normalize(r['text'])
        output.append(dict(id=r['id'],textSha256=pre.sha(r['text'].encode()),
            normalizedSha256=pre.sha(normalized.encode()),trainOverlap=normalized in train,
            blimpOverlap=normalized in blimp,eligible=r['id'] in eligible_ids,
            uniqueEligible=r['id'] in unique_ids,grammaticality=r['grammar'],
            meanRating=str(r['mean']),normalizedRating=str(r['norm']),
            publishedBinaryRating=r['binary'],ruleBinaryRating=binary_rule(r['norm'],r['grammar']),
            scores=score(r['text'],c,models)))
    subsets=dict(journalAll=output,
        journalWithoutTrainOrBlimpOverlap=[r for r in output if r['eligible']],
        exactDuplicateSensitivity=[r for r in output if r['uniqueEligible']])
    binary_counts={k:dict(rows=len(v),missingPublishedBinary=sum(r['publishedBinaryRating'] is None for r in v),
        midpoint=sum(Decimal(r['normalizedRating'])==Decimal('.5') for r in v),
        publishedRuleDisagreement=sum(r['publishedBinaryRating'] is not None and
            r['publishedBinaryRating']!=r['ruleBinaryRating'] for r in v)) for k,v in subsets.items()}
    return dict(rows=output,summary={k:metrics(v) for k,v in subsets.items()},binaryDiagnostics=binary_counts)

def main():
    import spacy
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('sad_tsv',type=Path)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('blimp_checkout',type=Path)
    p.add_argument('--model-wheel',type=Path,required=True)
    a=p.parse_args()
    protocol_raw=pre.PROTOCOL.read_bytes()
    protocol=json.loads(protocol_raw)
    frozen=json.loads((DOC/'syntaxfable-sad-preflight-hosted-v1.json').read_bytes())['receipt']
    pre.need(pre.sha(protocol_raw)==frozen['protocolSha256'],'Protocol identity')
    ledger=json.loads((DOC/protocol['comparatorLedger']).read_bytes())
    pre.need(pre.sha(a.model_wheel.read_bytes())==g.original.MODEL_SHA256,'Wheel identity')
    pre.need(spacy.__version__==g.original.SPACY_VERSION and
             metadata.version('en-core-web-sm')==g.original.MODEL_VERSION,'Parser version')
    spacy.require_cpu()
    nlp=spacy.load('en_core_web_sm',exclude=['ner','lemmatizer'])
    pre.need(nlp.meta['version']==g.original.MODEL_VERSION and
             {'tagger','parser','attribute_ruler'}<=set(nlp.pipe_names),'Pipeline')
    train_raw=a.train_tsv.read_bytes()
    train_rows=b.parse(train_raw,b.SOURCES['in_domain_train'])
    models,digests=fit_training(train_rows,nlp,ledger)
    # Model weights are fixed before opening the challenge bytes.
    sad_raw=a.sad_tsv.read_bytes()
    rows=pre.read_sad(sad_raw,protocol)
    train=pre.training_texts(train_raw,protocol)
    blimp=pre.blimp_texts(a.blimp_checkout,protocol)
    receipt=pre.preflight(rows,train,blimp,protocol)
    receipt.update(protocolSha256=pre.sha(protocol_raw),sadSha256=pre.sha(sad_raw),
                   sadGitBlob=pre.git_blob(sad_raw))
    pre.need(receipt==frozen,'Frozen metadata receipt differs')
    result=evaluate(rows,models,nlp,train,blimp,protocol)
    result.update(schema='BFL-syntaxfable-sad-transfer/1',modelFamily='SyntaxFable',
        protocolSha256=pre.sha(protocol_raw),sadSha256=pre.sha(sad_raw),
        trainingBlob=pre.git_blob(train_raw),trainingRows=len(train_rows),
        preflight=receipt,featureDigests=digests,arms=list(ARMS),primary=protocol['primary'],
        vocabularySizes={a:len(v) for a,v in models.items()},tieTolerance=TOL,
        parser=dict(libraryVersion=spacy.__version__,modelVersion=nlp.meta['version'],
                    wheelSha256=g.original.MODEL_SHA256,pipeline=nlp.pipe_names),
        sadFitted=False,developmentRead=False,selectedModel=None,humanMemorabilityMeasured=False,
        limitations='Public journal challenge, exact overlap screen only, unknown parser pretraining overlap. Human acceptability not human memorability.')
    print(json.dumps(result,sort_keys=True,separators=(',',':')))

if __name__=='__main__':
    main()
