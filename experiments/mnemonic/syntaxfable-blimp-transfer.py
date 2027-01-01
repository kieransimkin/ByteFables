"""Fixed external BLiMP minimal-pair transfer; no fitting on challenge examples."""
import argparse
import hashlib
import importlib.metadata as metadata
import importlib.util
import json
import math
from pathlib import Path
import subprocess

_spec=importlib.util.spec_from_file_location('granularity',Path(__file__).with_name('syntaxfable-pos-granularity.py'))
g=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(g)
b=g.b
structural=g.original.structural
ARMS=structural.ARMS+g.original.NEW+g.ab.NEW+g.NEW
PARSER_ARMS=g.original.NEW+g.ab.NEW+g.NEW
BLIMP_COMMIT='3e56b06fcabca9b30822fc66435fca6b1aa40bb1'
FIELDS={'morphology','syntax','syntax-semantics','semantics'}
TOL=1e-12


def canonical_field(value):
    # The README uses a hyphen; pinned JSONL uses underscore and slash.
    b.need(isinstance(value,str),'Field type')
    result='syntax-semantics' if value in ('syntax_semantics','syntax/semantics') else value
    b.need(result in FIELDS,f'Unknown BLiMP field: {value!r}')
    return result


def canonical_category(value):
    # Table 2 of Warstadt et al. groups selectional restrictions with argument structure.
    return 'argument_structure' if value=='s-selection' else value


def verify_source_metadata(manifest,ledger):
    b.need(ledger['schema']=='BFL-syntaxfable-blimp-source-metadata/1' and
           ledger['blimpCommit']==BLIMP_COMMIT,'Source metadata ledger identity')
    keys=('uid','sourceField','sourceCategory','pairs','rawIdentical')
    actual=[{k:p[k] for k in keys} for p in manifest]
    b.need(actual==ledger['paradigms'],'Source metadata differs from independently inspected ledger')


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def load_paradigm(path, expected=1000):
    raw=path.read_bytes()
    records=[json.loads(line) for line in raw.splitlines() if line.strip()]
    b.need(len(records)==expected,'Paradigm row count')
    ids=set()
    terms=set()
    fields=set()
    for r in records:
        b.need(r['UID']==path.stem,f'{path.stem}: Paradigm UID')
        canonical_field(r['field'])
        b.need(isinstance(r['linguistics_term'],str) and bool(r['linguistics_term']),
               f'{path.stem}: Paradigm metadata')
        for key in ('sentence_good','sentence_bad'):
            b.need(isinstance(r[key],str) and bool(r[key].strip()),'Sentence')
        i=r['pairID']
        b.need(type(i) is int or isinstance(i,str) and i.isdecimal(),'Pair ID type')
        i=int(i)
        b.need(0<=i<expected and i not in ids,'Pair ID range or duplicate')
        ids.add(i)
        terms.add(r['linguistics_term'])
        fields.add(r['field'])
    b.need(ids==set(range(expected)) and len(terms)==len(fields)==1,'Paradigm consistency')
    return sorted(records,key=lambda r:int(r['pairID'])),digest(raw)


def check_checkout(root):
    def git(*args):
        return subprocess.check_output(['git','-C',str(root),*args],text=True).strip()
    b.need(git('rev-parse','HEAD')==BLIMP_COMMIT,'BLiMP commit mismatch')
    b.need(not git('status','--porcelain','--untracked-files=all'),'Modified BLiMP checkout')
    paths=sorted((root/'data').glob('*.jsonl'))
    b.need(len(paths)==67,'Expected 67 paradigms')
    return paths


def preflight(paths):
    """Check the complete challenge schema before computing any challenge scores."""
    manifest=[]
    errors=[]
    for path in paths:
        try:
            records,sha=load_paradigm(path)
        except (ValueError,KeyError,TypeError) as exc:
            errors.append(f'{path.name}: {exc}')
            continue
        manifest.append(dict(uid=path.stem,sourceField=records[0]['field'],
            field=canonical_field(records[0]['field']),sourceCategory=records[0]['linguistics_term'],
            category=canonical_category(records[0]['linguistics_term']),
            dataSha256=sha,pairs=len(records),
            rawIdentical=sum(r['sentence_good']==r['sentence_bad'] for r in records)))
    b.need(not errors,'Challenge preflight errors: '+'; '.join(errors))
    b.need(len(manifest)==67 and sum(p['pairs'] for p in manifest)==67000,'Challenge coverage')
    b.need(len({p['category'] for p in manifest})==12 and {p['field'] for p in manifest}==FIELDS,
           'Challenge metadata coverage')
    return manifest


def feature_digests(cache):
    payload=lambda keys:json.dumps([[c[k] for k in keys] for c in cache],
                                    ensure_ascii=True,separators=(',',':')).encode()
    return (digest(payload(('pos-sequence','dependency-edges'))),
            digest(payload(('coarse-pos','coarse-morph'))))


def fit_training(rows,nlp,ledger):
    cache=g.cache_features(rows,nlp)
    parser,coarse=feature_digests(cache)
    b.need(parser==ledger['parserFeatureSha256'] and coarse==ledger['coarseFeatureSha256'],
           'Training parser features differ from frozen experiment')
    g.ab.extend_cache(rows,cache)
    indices=range(len(rows))
    models={a:structural.fit(rows,a) for a in structural.ARMS if a!='constant'}
    models.update({a:g.original.fit_features(rows,cache,indices,a) for a in PARSER_ARMS})
    b.need(set(models)==set(ARMS)-{'constant'},'Training arms')
    return models,parser,coarse


def scores(text,cache,models):
    out={'constant':0.}
    for a,model in models.items():
        fs=cache[a] if a in PARSER_ARMS else structural.features(text,a)
        known=[model[f] for f in fs if f in model]
        out[a]=math.fsum(known)/len(known) if known else 0.
    b.need(all(math.isfinite(x) for x in out.values()),'Nonfinite score')
    return out


def pair_scores(good,bad,good_cache,bad_cache,models):
    good_scores=scores(good,good_cache,models)
    # Equal input must receive equal scores; retain the source pair as a tie.
    bad_scores=dict(good_scores) if good==bad else scores(bad,bad_cache,models)
    return good_scores,bad_scores


def outcome(good,bad):
    gap=good-bad
    return 'correct' if gap>TOL else 'incorrect' if gap< -TOL else 'tied'


def pair_counts(records,arms=ARMS):
    result={}
    for a in arms:
        counts=dict(correct=0,incorrect=0,tied=0)
        for r in records:
            counts[outcome(r['goodScores'][a],r['badScores'][a])]+=1
        n=sum(counts.values())
        result[a]=dict(**counts,pairs=n,
                       strictAccuracy=counts['correct']/n if n else None,
                       tieHalfAccuracy=(counts['correct']+.5*counts['tied'])/n if n else None)
    return result


def aggregate(paradigms,subset):
    result={}
    for a in ARMS:
        values=[p[subset][a] for p in paradigms]
        valid=[v for v in values if v['pairs']]
        counts={k:sum(v[k] for v in valid) for k in ('correct','incorrect','tied')}
        n=sum(counts.values())
        result[a]=dict(**counts,pairs=n,definedParadigms=len(valid),
            strictAccuracy=counts['correct']/n if n else None,
            tieHalfAccuracy=(counts['correct']+.5*counts['tied'])/n if n else None,
            macroStrictAccuracy=math.fsum(v['strictAccuracy'] for v in valid)/len(valid) if valid else None,
            macroTieHalfAccuracy=math.fsum(v['tieHalfAccuracy'] for v in valid)/len(valid) if valid else None)
    return result


def evaluate(paths,models,nlp,train_texts,source_metadata):
    manifest=preflight(paths)
    verify_source_metadata(manifest,source_metadata)
    paradigms=[]
    for path,meta in zip(paths,manifest,strict=True):
        records,sha=load_paradigm(path)
        b.need(sha==meta['dataSha256'],'Challenge file changed after preflight')
        # Parser receives text only. Dummy labels are never used in fitting.
        texts=[('external',0,r[key]) for r in records for key in ('sentence_good','sentence_bad')]
        cache=g.ab.extend_cache(texts,g.cache_features(texts,nlp))
        rows=[]
        for i,r in enumerate(records):
            good,bad=r['sentence_good'],r['sentence_bad']
            gn,bn=b.normalized(good),b.normalized(bad)
            raw_identical=good==bad
            good_scores,bad_scores=pair_scores(good,bad,cache[2*i],cache[2*i+1],models)
            rows.append(dict(pairID=int(r['pairID']),goodSha256=digest(good.encode()),
                badSha256=digest(bad.encode()),trainOverlap=gn in train_texts or bn in train_texts,
                rawIdentical=raw_identical,normalizedIdentical=gn==bn,
                goodScores=good_scores,badScores=bad_scores))
        b.need(sum(r['rawIdentical'] for r in rows)==meta['rawIdentical'],'Raw-identical manifest count')
        distinct=[r for r in rows if not r['trainOverlap']]
        paradigms.append(dict(**meta,
            excludedTrainOverlap=len(rows)-len(distinct),
            normalizedIdentical=sum(r['normalizedIdentical'] for r in rows),
            all=pair_counts(rows),withoutTrainOverlap=pair_counts(distinct),rows=rows))
    b.need(len(paradigms)==67 and sum(p['pairs'] for p in paradigms)==67000,'Challenge coverage')
    b.need(len({p['category'] for p in paradigms})==12 and {p['field'] for p in paradigms}==FIELDS,
           'Challenge metadata coverage')
    group=lambda key:{k:{s:aggregate([p for p in paradigms if p[key]==k],s)
                         for s in ('all','withoutTrainOverlap')}
                      for k in sorted({p[key] for p in paradigms})}
    return dict(paradigms=paradigms,preflightManifest=manifest,summary={s:aggregate(paradigms,s) for s in ('all','withoutTrainOverlap')},
                byCategory=group('category'),bySourceCategory=group('sourceCategory'),byField=group('field'))


def main():
    import spacy
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('blimp_checkout',type=Path)
    p.add_argument('granularity_ledger',type=Path)
    p.add_argument('--source-metadata',type=Path,required=True)
    p.add_argument('--model-wheel',type=Path,required=True)
    args=p.parse_args()
    b.need(digest(args.model_wheel.read_bytes())==g.original.MODEL_SHA256,'Wheel identity')
    b.need(spacy.__version__==g.original.SPACY_VERSION and
           metadata.version('en-core-web-sm')==g.original.MODEL_VERSION,'Parser version')
    spacy.require_cpu()
    nlp=spacy.load('en_core_web_sm',exclude=['ner','lemmatizer'])
    b.need(nlp.meta['version']==g.original.MODEL_VERSION and
           {'tagger','parser','attribute_ruler'}<=set(nlp.pipe_names),'Pipeline')
    rows=b.parse(args.train_tsv.read_bytes(),b.SOURCES['in_domain_train'])
    ledger=json.loads(args.granularity_ledger.read_bytes())
    b.need(set(ledger['summary'])==set(ARMS),'Frozen comparator roster')
    # Freeze all model weights before opening the external challenge data.
    models,parser,coarse=fit_training(rows,nlp,ledger)
    paths=check_checkout(args.blimp_checkout)
    source_raw=args.source_metadata.read_bytes()
    result=evaluate(paths,models,nlp,{b.normalized(r[2]) for r in rows},json.loads(source_raw))
    result.update(schema='BFL-syntaxfable-blimp-transfer/1',modelFamily='SyntaxFable',
        blimpCommit=BLIMP_COMMIT,corpusCommit=b.COMMIT,trainingBlob=b.SOURCES['in_domain_train'][0],
        trainingRows=len(rows),sourceMetadataSha256=digest(source_raw),parserFeatureSha256=parser,coarseFeatureSha256=coarse,
        vocabularySizes={a:len(m) for a,m in models.items()},arms=list(ARMS),
        parser={'libraryVersion':spacy.__version__,'modelVersion':nlp.meta['version'],
                'wheelSha256':g.original.MODEL_SHA256,'pipeline':nlp.pipe_names},
        tieTolerance=TOL,primary='withoutTrainOverlap.macroStrictAccuracy',
        developmentRead=False,challengeFitted=False,selectedModel=None,humanMemorabilityMeasured=False,
        limitations='External generated challenge pairs, not independent human memory outcomes. Exact normalized CoLA training overlap screened; parser pretraining overlap unknown. Public benchmark not a private untouched test.')
    print(json.dumps(result,sort_keys=True,separators=(',',':')))


if __name__=='__main__':
    main()
