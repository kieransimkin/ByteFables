"""Describe feature support on the original 640 public stories without changing scores."""
import argparse
from collections import defaultdict
import importlib.metadata as metadata
import importlib.util
import json
import math
from pathlib import Path

spec=importlib.util.spec_from_file_location('panel',Path(__file__).with_name('syntaxfable-codec-panel.py'))
p=importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)
m=p.m
DOC=p.DOC


def feature_support(features,model):
    groups=defaultdict(lambda:dict(total=0,known=0))
    weights=[]
    for feature in features:
        kind,sep,_=feature.partition(':')
        p.need(bool(kind) and sep==':','Feature namespace')
        groups[kind]['total']+=1
        if feature in model:
            groups[kind]['known']+=1
            weights.append(model[feature])
    total=len(features)
    known=len(weights)
    return dict(total=total,known=known,byKind=dict(groups),
                replayScore=math.fsum(weights)/known if known else 0.)


def aggregate(items):
    total=sum(v['total'] for v in items)
    known=sum(v['known'] for v in items)
    by_kind=defaultdict(lambda:dict(total=0,known=0))
    for v in items:
        for k,c in v['byKind'].items():
            by_kind[k]['total']+=c['total']
            by_kind[k]['known']+=c['known']
    fractions=[v['known']/v['total'] for v in items if v['total']]
    return dict(rows=len(items),total=total,known=known,unknown=total-known,
        pooledCoverage=known/total if total else None,
        meanStoryCoverage=math.fsum(fractions)/len(fractions) if fractions else None,
        storiesWithFeatures=len(fractions),
        noGeneratedFeatures=sum(v['total']==0 for v in items),
        noKnownFeatures=sum(v['known']==0 for v in items),
        noKnownDespiteGenerated=sum(v['total']>0 and v['known']==0 for v in items),
        byKind=dict(by_kind))


def summarize(rows,ids,arms):
    result={}
    for width in (32,33):
        cohort=[r for r in rows if r['bytes']==width]
        groups={'all':cohort}
        groups.update({g:[r for r in cohort if r['genomeId']==g] for g in ids})
        result[str(width)]={g:{a:aggregate([r['support'][a] for r in sample])
                               for a in arms} for g,sample in groups.items()}
    return result


def evaluate(panel,prior,models,nlp,ids):
    arms=[a for a in p.ARMS if a!='constant']
    p.need(set(models)==set(arms),'Frozen model roster')
    p.need(prior['arms']==list(p.ARMS) and prior['models']==panel['models'],'Prior roster')
    p.need(prior['vocabularySizes']=={a:len(v) for a,v in models.items()},'Vocabulary sizes')
    inputs=[('public-codec',0,r['text']) for r in panel['rows']]
    cache=m.g.ab.extend_cache(inputs,m.f.cache_features(inputs,nlp))
    rows=[]
    max_delta=0.
    for row,old,c in zip(panel['rows'],prior['rows'],cache,strict=True):
        identity={k:v for k,v in row.items() if k!='text'}
        p.need(identity=={k:v for k,v in old.items() if k!='scores'},'Historical row identity')
        p.need(old['scores']['constant']==0. and set(old['scores'])==set(p.ARMS),'Historical scores')
        support={}
        for a in arms:
            features=c[a] if a in m.PARSER_ARMS else m.structural.features(row['text'],a)
            record=feature_support(features,models[a])
            delta=abs(record['replayScore']-old['scores'][a])
            p.need(math.isfinite(delta) and delta<=p.TOL,'Frozen score mismatch: '+a)
            max_delta=max(max_delta,delta)
            support[a]=record
        rows.append(dict(genomeId=row['genomeId'],bytes=row['bytes'],index=row['index'],
                         textSha256=row['textSha256'],support=support))
    return dict(rows=rows,arms=arms,constantExcludedFromCoverage=True,
                scoreReplayChecks=len(rows)*len(p.ARMS),maxScoreDelta=max_delta,
                summary=summarize(rows,ids,arms))


def main():
    import spacy
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ('panel','scores','train_tsv'):
        parser.add_argument(name,type=Path)
    parser.add_argument('--model-wheel',required=True,type=Path)
    a=parser.parse_args()
    hosted=json.loads((DOC/'syntaxfable-codec-panel-hosted-v1.json').read_bytes())
    panel_raw=a.panel.read_bytes()
    score_raw=a.scores.read_bytes()
    p.need(p.sha(panel_raw)==hosted['panelSha256'] and
           p.sha(score_raw)==hosted['reportSha256'],'Exact historical panel and scores')
    prior=json.loads(score_raw)
    p.need(prior['panelSha256']==p.sha(panel_raw) and prior['selectedModel'] is None,'Score scope')
    p.need(p.sha(a.model_wheel.read_bytes())==m.g.original.MODEL_SHA256,'Wheel identity')
    p.need(spacy.__version__==m.g.original.SPACY_VERSION and
           metadata.version('en-core-web-sm')==m.g.original.MODEL_VERSION,'Parser version')
    spacy.require_cpu()
    nlp=spacy.load('en_core_web_sm',exclude=['ner','lemmatizer'])
    p.need(nlp.meta['version']==m.g.original.MODEL_VERSION and
           {'tagger','parser','attribute_ruler'}<=set(nlp.pipe_names),'Pipeline')
    train_raw=a.train_tsv.read_bytes()
    train=m.b.parse(train_raw,m.b.SOURCES['in_domain_train'])
    ledger=json.loads((DOC/'syntaxfable-factorized-morphology-hosted-summary-v1.json').read_bytes())
    models,digests=m.fit_training(train,nlp,ledger)
    p.need(digests==prior['featureDigests'],'Historical feature digests')
    panel=json.loads(panel_raw)
    ids=p.validate(panel,json.loads((DOC/'fixed-fitness-panel-results-v1.json').read_bytes()))
    report=evaluate(panel,prior,models,nlp,ids)
    report.update(schema='BFL-syntaxfable-codec-coverage/1',panelSha256=p.sha(panel_raw),
        scoreReportSha256=p.sha(score_raw),featureDigests=digests,
        trainingBlob=m.pre.git_blob(train_raw),trainingRows=len(train),models=panel['models'],
        panelFitted=False,selectedModel=None,humanAcceptabilityMeasured=False,
        humanMemorabilityMeasured=False,
        limitations='Occurrence support in retained training vocabulary, not grammaticality, confidence or memorability. Related stories; descriptive only.')
    print(json.dumps(report,sort_keys=True,separators=(',',':')))

if __name__=='__main__':
    main()
