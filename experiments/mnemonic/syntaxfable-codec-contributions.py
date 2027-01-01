"""Decompose existing scores into feature-namespace contributions, without refitting."""
import argparse
from collections import defaultdict
import importlib.metadata as metadata
import importlib.util
import json
import math
from pathlib import Path

spec=importlib.util.spec_from_file_location('coverage',Path(__file__).with_name('syntaxfable-codec-coverage.py'))
c=importlib.util.module_from_spec(spec)
spec.loader.exec_module(c)
p,m,DOC=c.p,c.m,c.DOC
TOL=p.TOL


def canonical_sha(value):
    return p.sha(json.dumps(value,sort_keys=True,separators=(',',':')).encode())


def projection(rows):
    return [{**{k:r[k] for k in ('genomeId','bytes','index','textSha256')},
             'support':{a:{k:v[k] for k in ('known','total','byKind')}
                        for a,v in r['support'].items()}} for r in rows]


def breakdown(features,model):
    support=c.feature_support(features,model)
    weights=defaultdict(list)
    for f in features:
        if f in model:
            weights[f.partition(':')[0]].append(model[f])
    n=support['known']
    base=support['replayScore']
    parts={}
    for kind,counts in support['byKind'].items():
        own=weights[kind]
        remaining=[w for k,values in weights.items() if k!=kind for w in values]
        total=math.fsum(own)
        k=counts['known']
        omitted=math.fsum(remaining)/len(remaining) if remaining else 0.
        parts[kind]=dict(weightSum=total,knownShare=k/n if n else None,
            meanKnownWeight=total/k if k else None,contribution=total/n if n else 0.,
            withoutKindScore=omitted,omissionDelta=omitted-base,
            omissionFallback=(not remaining))
    p.need(abs(math.fsum(v['contribution'] for v in parts.values())-base)<=TOL,
           'Contribution sum differs from score')
    return support,parts


def summarize_group(rows,arm):
    supports=[r['support'][arm] for r in rows]
    records=[r['contributions'][arm] for r in rows]
    kinds=sorted({k for record in records for k in record})
    n=len(rows)
    total_known=sum(v['known'] for v in supports)
    result={}
    for k in kinds:
        present=[(s,r[k]) for s,r in zip(supports,records,strict=True) if k in r]
        parts=[v for _,v in present]
        known=sum(s['byKind'][k]['known'] for s,_ in present)
        result[k]=dict(storiesGenerated=len(parts),
            storiesWithKnown=sum(s['byKind'][k]['known']>0 for s,_ in present),
            knownOccurrences=known,pooledKnownShare=known/total_known if total_known else None,
            meanContribution=math.fsum(v['contribution'] for v in parts)/n,
            meanAbsoluteContribution=math.fsum(abs(v['contribution']) for v in parts)/n,
            meanOmissionDelta=math.fsum(v['omissionDelta'] for v in parts)/n,
            meanAbsoluteOmissionDelta=math.fsum(abs(v['omissionDelta']) for v in parts)/n,
            omissionCreatesFallback=sum(s['known']>0 and v['omissionFallback'] for s,v in present))
    return dict(stories=n,meanScore=math.fsum(s['replayScore'] for s in supports)/n,
                knownOccurrences=total_known,byKind=result)


def summarize(rows,ids,arms):
    result={}
    for w in (32,33):
        cohort=[r for r in rows if r['bytes']==w]
        groups={'all':cohort,**{g:[r for r in cohort if r['genomeId']==g] for g in ids}}
        result[str(w)]={g:{a:summarize_group(sample,a) for a in arms}
                        for g,sample in groups.items()}
    return result


def evaluate(panel,prior,models,nlp,ids,ledger):
    arms=[a for a in p.ARMS if a!='constant']
    p.need(set(models)==set(arms) and prior['arms']==list(p.ARMS),'Frozen roster')
    p.need(prior['vocabularySizes']=={a:len(v) for a,v in models.items()},'Vocabulary sizes')
    inputs=[('public-codec',0,r['text']) for r in panel['rows']]
    cache=m.g.ab.extend_cache(inputs,m.f.cache_features(inputs,nlp))
    rows=[]
    for row,old,features in zip(panel['rows'],prior['rows'],cache,strict=True):
        p.need({k:v for k,v in row.items() if k!='text'}==
               {k:v for k,v in old.items() if k!='scores'},'Row identity')
        p.need(old['scores']['constant']==0.,'Constant score')
        support,parts={},{}
        for a in arms:
            fs=features[a] if a in m.PARSER_ARMS else m.structural.features(row['text'],a)
            support[a],parts[a]=breakdown(fs,models[a])
            p.need(support[a]['replayScore']==old['scores'][a],'Historical score differs')
        rows.append(dict(**{k:row[k] for k in ('genomeId','bytes','index','textSha256')},
                         support=support,contributions=parts))
    p.need(canonical_sha(projection(rows))==ledger['integerProjectionSha256'],'Coverage count replay')
    p.need(canonical_sha(c.summarize(rows,ids,arms))==ledger['summaryCanonicalSha256'],
           'Coverage summary replay')
    return dict(rows=rows,arms=arms,summary=summarize(rows,ids,arms),
        coverageIntegerProjectionSha256=canonical_sha(projection(rows)),
        coverageSummarySha256=ledger['summaryCanonicalSha256'],scoreReplayChecks=len(rows)*24,
        coverageReproduced=True)


def main():
    import spacy
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ('panel','scores','train_tsv'):
        parser.add_argument(name,type=Path)
    parser.add_argument('--model-wheel',type=Path,required=True)
    a=parser.parse_args()
    hosted=json.loads((DOC/'syntaxfable-codec-panel-hosted-v1.json').read_bytes())
    ledger=json.loads((DOC/'syntaxfable-codec-coverage-hosted-v1.json').read_bytes())
    panel_raw,score_raw=a.panel.read_bytes(),a.scores.read_bytes()
    p.need(p.sha(panel_raw)==hosted['panelSha256'] and p.sha(score_raw)==hosted['reportSha256']
           ==ledger['scoreReportSha256'],'Exact original inputs')
    prior=json.loads(score_raw)
    p.need(prior['panelSha256']==p.sha(panel_raw) and prior['selectedModel'] is None,'Scope')
    p.need(p.sha(a.model_wheel.read_bytes())==m.g.original.MODEL_SHA256,'Wheel identity')
    p.need(spacy.__version__==m.g.original.SPACY_VERSION and
           metadata.version('en-core-web-sm')==m.g.original.MODEL_VERSION,'Parser version')
    spacy.require_cpu()
    nlp=spacy.load('en_core_web_sm',exclude=['ner','lemmatizer'])
    p.need(nlp.meta['version']==m.g.original.MODEL_VERSION and
           {'tagger','parser','attribute_ruler'}<=set(nlp.pipe_names),'Pipeline')
    train_raw=a.train_tsv.read_bytes()
    train=m.b.parse(train_raw,m.b.SOURCES['in_domain_train'])
    models,digests=m.fit_training(train,nlp,json.loads(
        (DOC/'syntaxfable-factorized-morphology-hosted-summary-v1.json').read_bytes()))
    p.need(digests==prior['featureDigests'],'Historical features')
    panel=json.loads(panel_raw)
    ids=p.validate(panel,json.loads((DOC/'fixed-fitness-panel-results-v1.json').read_bytes()))
    report=evaluate(panel,prior,models,nlp,ids,ledger)
    report.update(schema='BFL-syntaxfable-codec-contributions/1',panelSha256=p.sha(panel_raw),
        scoreReportSha256=p.sha(score_raw),trainingBlob=m.pre.git_blob(train_raw),
        featureDigests=digests,trainingRows=len(train),models=panel['models'],
        selectedModel=None,panelFitted=False,humanAcceptabilityMeasured=False,
        humanMemorabilityMeasured=False,
        limitations='Additive occurrence accounting and hypothetical omission with fixed learned weights; not causal importance, refit, or human evaluation.')
    print(json.dumps(report,sort_keys=True,separators=(',',':')))


if __name__=='__main__':
    main()
