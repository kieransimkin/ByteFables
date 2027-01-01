"""Fixed coarse POS and morphology-bundle comparison on frozen parser features."""
import argparse
import hashlib
import importlib.metadata as metadata
import importlib.util
import json
import math
from pathlib import Path

_spec=importlib.util.spec_from_file_location('ablation',Path(__file__).with_name('syntaxfable-parser-ablation.py'))
ab=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ab)
original=ab.original
b=ab.b
NEW=('coarse-pos','coarse-morph','combined-coarse','combined-coarse-morph')
PREVIOUS=original.ARMS+ab.NEW
KINDS=('p','q','r','d','w','b','c','t','s','u','v','m','n')


def sequence(tags, prefixes):
    seq=['^',*tags,'$']
    return ([prefixes[0]+':'+a+' '+c for a,c in zip(seq,seq[1:])] +
            [prefixes[1]+':'+a+' '+c+' '+d for a,c,d in zip(seq,seq[1:],seq[2:])])


def coarse_features(doc):
    tokens=[t for t in doc if not t.is_space and not t.is_punct]
    b.need(all(t.pos_ for t in tokens),'Missing coarse POS')
    coarse=[t.pos_ for t in tokens]
    # Canonical morphology bundle, including an explicit empty-bundle marker.
    morph=[t.pos_+'|'+('|'.join(sorted(str(t.morph).split('|'))) if str(t.morph) else '_')
           for t in tokens]
    return sequence(coarse,('u','v')),sequence(morph,('m','n'))


def cache_features(rows,nlp):
    cache=[]
    for (_,_,text),doc in zip(rows,nlp.pipe((r[2] for r in rows),batch_size=64,n_process=1),strict=True):
        b.need(doc.text==text,'Parser input mismatch')
        pos,edges=original.parser_features(doc)
        coarse,morph=coarse_features(doc)
        base=original.structural.features(text,ab.BASE)
        cache.append({'pos-sequence':pos,'dependency-edges':edges,'pos-dependency':pos+edges,
                      'combined-parser':base+pos+edges,'coarse-pos':coarse,'coarse-morph':morph,
                      'combined-coarse':base+coarse,'combined-coarse-morph':base+morph})
    return cache


def prior_digest(report):
    projection=[{'source':f['source'],'byArm':{
        a:{k:v[k] for k in ('n','positive','negative','concordant','discordant','tied')}
        for a,v in f['byArm'].items() if a in PREVIOUS}} for f in report['folds']]
    return hashlib.sha256(json.dumps(projection,sort_keys=True,separators=(',',':')).encode()).hexdigest()


def evaluate(rows,cache,structural,parser,expected):
    report=ab.evaluate(rows,cache,structural,parser)
    b.need(prior_digest(report)==expected['foldIntegerCountsSha256'],'Ablation fold mismatch')
    b.need(report['parserFeatureSha256']==expected['parserFeatureSha256'],'Parser features mismatch')
    for fold in report['folds']:
        g=fold['source']
        held=[i for i,r in enumerate(rows) if r[0]==g]
        texts={b.normalized(rows[i][2]) for i in held}
        train=[i for i,r in enumerate(rows) if r[0]!=g and b.normalized(r[2]) not in texts]
        b.need(len(train)==fold['trainingRows'],'Matched training rows')
        for arm in NEW:
            model=original.fit_features(rows,cache,train,arm)
            fold['vocabularySizes'][arm]=len(model)
            coverage={k:{'known':0,'total':0} for k in KINDS}
            zero=0
            for row,i in zip(fold['rows'],held,strict=True):
                b.need(row['textSha256']==hashlib.sha256(rows[i][2].encode()).hexdigest(),'Row identity')
                fs=cache[i][arm]
                known=[model[f] for f in fs if f in model]
                row['scores'][arm]=math.fsum(known)/len(known) if known else 0.
                zero+=int(not known)
                for f in fs:
                    coverage[f[0]]['total']+=1
                    coverage[f[0]]['known']+=int(f in model)
            fold['parserCoverage'][arm]={'featureMass':coverage,'zeroKnownRows':zero}
            fold['byArm'][arm]=b.auc(fold['rows'],arm)
    folds=report['folds']
    for arm in NEW:
        valid=[f['byArm'][arm] for f in folds if f['byArm'][arm]['auc'] is not None]
        counts={k:sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n=sum(counts.values())
        report['summary'][arm]={'definedSources':len(valid),'macroAuc':math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
            'withinSourcePairWeightedAuc':(counts['concordant']+.5*counts['tied'])/n if n else None,
            'comparableWithinSourcePairs':n,**counts}
        report['paired'][arm]={}
        for c in ('pos-sequence','combined-pos','combined-structure'):
            ds=[{'source':f['source'],'delta':f['byArm'][arm]['auc']-f['byArm'][c]['auc']}
                for f in folds if f['byArm'][arm]['auc'] is not None and f['byArm'][c]['auc'] is not None]
            report['paired'][arm][c]={'sources':ds,'improved':sum(v['delta']>1e-12 for v in ds),
                'worsened':sum(v['delta']< -1e-12 for v in ds),'tied':sum(abs(v['delta'])<=1e-12 for v in ds),
                'macroDelta':math.fsum(v['delta'] for v in ds)/len(ds) if ds else None}
    payload=json.dumps([[c['coarse-pos'],c['coarse-morph']] for c in cache],ensure_ascii=True,separators=(',',':')).encode()
    report.update(schema='BFL-syntaxfable-pos-granularity/1',priorAblationReproduced=True,
        coarseFeatureSha256=hashlib.sha256(payload).hexdigest(),
        limitations='Frozen predicted tags and morphology, not gold annotations; reused source folds and unknown parser pretraining overlap. No selection.')
    return report


def main():
    import spacy
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('structural_ledger',type=Path)
    p.add_argument('parser_ledger',type=Path)
    p.add_argument('ablation_ledger',type=Path)
    p.add_argument('--model-wheel',type=Path,required=True)
    args=p.parse_args()
    b.need(hashlib.sha256(args.model_wheel.read_bytes()).hexdigest()==original.MODEL_SHA256,'Wheel identity')
    b.need(spacy.__version__==original.SPACY_VERSION and metadata.version('en-core-web-sm')==original.MODEL_VERSION,'Parser version')
    spacy.require_cpu()
    nlp=spacy.load('en_core_web_sm',exclude=['ner','lemmatizer'])
    b.need(nlp.meta['version']==original.MODEL_VERSION and {'tagger','parser','attribute_ruler'}<=set(nlp.pipe_names),'Pipeline')
    rows=b.parse(args.train_tsv.read_bytes(),b.SOURCES['in_domain_train'])
    report=evaluate(rows,cache_features(rows,nlp),*(json.loads(x.read_bytes()) for x in
                    (args.structural_ledger,args.parser_ledger,args.ablation_ledger)))
    print(json.dumps(report,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
