"""Fixed parser feature-family ablation; preserve the successful v1 experiment."""
import argparse
import hashlib
import importlib.metadata as metadata
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    'original', Path(__file__).with_name('syntaxfable-parser-features.py'))
original = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(original)
b = original.b
NEW = ('combined-pos','combined-dependency','pos-bigram','pos-trigram')
BASE = 'combined-structure'


def extend_cache(rows, cache):
    for (_, _, text), c in zip(rows, cache, strict=True):
        base = original.structural.features(text, BASE)
        c['combined-pos'] = base + c['pos-sequence']
        c['combined-dependency'] = base + c['dependency-edges']
        c['pos-bigram'] = [f for f in c['pos-sequence'] if f.startswith('p:')]
        c['pos-trigram'] = [f for f in c['pos-sequence'] if f.startswith('q:')]
    return cache


def fold_counts_sha256(report):
    projection=[{'source':f['source'],'byArm':{
        a:{k:v[k] for k in ('n','positive','negative','concordant','discordant','tied')}
        for a,v in f['byArm'].items() if a in original.ARMS}}
        for f in report['folds']]
    return hashlib.sha256(json.dumps(projection,sort_keys=True,separators=(',',':')).encode()).hexdigest()


def evaluate(rows, cache, prior, expected):
    report = original.evaluate(rows, cache, prior)
    b.need(report['parserFeatureSha256'] == expected['parserFeatureSha256'],
           'Parser feature reproduction failed')
    for a in original.ARMS:
        for k in ('concordant','discordant','tied'):
            b.need(report['summary'][a][k]==expected['summary'][a][k], 'Prior summary mismatch')
    b.need(fold_counts_sha256(report)==expected['foldIntegerCountsSha256'],'Prior fold counts mismatch')
    extend_cache(rows,cache)
    for fold in report['folds']:
        g = fold['source']
        held = [i for i,r in enumerate(rows) if r[0]==g]
        texts = {b.normalized(rows[i][2]) for i in held}
        train = [i for i,r in enumerate(rows) if r[0]!=g and b.normalized(r[2]) not in texts]
        b.need(len(train)==fold['trainingRows'],'Matched training rows')
        for a in NEW:
            model=original.fit_features(rows,cache,train,a)
            fold['vocabularySizes'][a]=len(model)
            coverage={k:{'known':0,'total':0} for k in ('p','q','r','d','w','b','c','t','s')}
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
            fold['parserCoverage'][a]={'featureMass':coverage,'zeroKnownRows':zero}
            fold['byArm'][a]=b.auc(fold['rows'],a)
    folds=report['folds']
    for a in NEW:
        valid=[f['byArm'][a] for f in folds if f['byArm'][a]['auc'] is not None]
        counts={k:sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n=sum(counts.values())
        report['summary'][a]={'definedSources':len(valid),'macroAuc':math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
            'withinSourcePairWeightedAuc':(counts['concordant']+.5*counts['tied'])/n if n else None,
            'comparableWithinSourcePairs':n,**counts}
        report['paired'][a]={}
        for control in (BASE,'combined-parser','pos-sequence'):
            ds=[{'source':f['source'],'delta':f['byArm'][a]['auc']-f['byArm'][control]['auc']}
                for f in folds if f['byArm'][a]['auc'] is not None and f['byArm'][control]['auc'] is not None]
            report['paired'][a][control]={'sources':ds,'improved':sum(v['delta']>1e-12 for v in ds),
                'worsened':sum(v['delta']< -1e-12 for v in ds),'tied':sum(abs(v['delta'])<=1e-12 for v in ds),
                'macroDelta':math.fsum(v['delta'] for v in ds)/len(ds) if ds else None}
    report.update(schema='BFL-syntaxfable-parser-ablation/1',priorParserReproduced=True,
        limitations='Exploratory family ablation on reused source folds; changes feature mass and normalization. External parser pretraining overlap unknown. No selection.')
    return report


def main():
    import spacy
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('structural_ledger',type=Path)
    p.add_argument('parser_ledger',type=Path)
    p.add_argument('--model-wheel',type=Path,required=True)
    args=p.parse_args()
    b.need(hashlib.sha256(args.model_wheel.read_bytes()).hexdigest()==original.MODEL_SHA256,'Wheel identity')
    b.need(spacy.__version__==original.SPACY_VERSION and metadata.version('en-core-web-sm')==original.MODEL_VERSION,'Parser version')
    spacy.require_cpu()
    nlp=spacy.load('en_core_web_sm',exclude=['ner','lemmatizer'])
    b.need(nlp.meta['version']==original.MODEL_VERSION and {'tagger','parser'}<=set(nlp.pipe_names),'Pipeline')
    rows=b.parse(args.train_tsv.read_bytes(),b.SOURCES['in_domain_train'])
    report=evaluate(rows,original.cache_features(rows,nlp),json.loads(args.structural_ledger.read_bytes()),
                    json.loads(args.parser_ledger.read_bytes()))
    print(json.dumps(report,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
