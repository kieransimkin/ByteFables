"""Audit external minimal-pair results from source files and stored score vectors."""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess

COMMIT='3e56b06fcabca9b30822fc66435fca6b1aa40bb1'
TRAIN_BLOB='d5722199f4dae228941f31c3bbadc00feb0ede93'
ARMS={'class-bigram','lexical-bigram','combined','class-plus-trigram',
      'class-plus-skip','class-structure','combined-structure','constant',
      'pos-sequence','dependency-edges','pos-dependency','combined-parser',
      'combined-pos','combined-dependency','pos-bigram','pos-trigram',
      'coarse-pos','coarse-morph','combined-coarse','combined-coarse-morph'}
TOL=1e-12
FIELDS={'morphology','syntax','syntax-semantics','semantics'}


def canonical_field(value):
    need(isinstance(value,str),'Field type')
    field={'syntax_semantics':'syntax-semantics','syntax/semantics':'syntax-semantics'}.get(value,value)
    need(field in FIELDS,'Unknown field')
    return field


def canonical_category(value):
    return {'s-selection':'argument_structure'}.get(value,value)


def need(ok,message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def normalized(text):
    return ' '.join(re.findall(r"[a-z]+(?:'[a-z]+)?",text.lower()))


def equal(actual,expected):
    if isinstance(expected,dict):
        need(isinstance(actual,dict) and set(actual)==set(expected),'Metric keys')
        for k,v in expected.items():
            equal(actual[k],v)
    elif type(expected) is float:
        need(type(actual) in (int,float) and math.isfinite(actual) and
             abs(actual-expected)<=TOL,'Metric mismatch')
    else:
        need(type(actual) is type(expected) and actual==expected,'Count or scope mismatch')


def metrics(c,d,t):
    n=c+d+t
    return dict(correct=c,incorrect=d,tied=t,pairs=n,
                strictAccuracy=c/n if n else None,
                tieHalfAccuracy=(c+t/2)/n if n else None)


def totals(paradigms,arm,subset):
    values=[p[subset][arm] for p in paradigms]
    valid=[v for v in values if v['pairs']]
    r=metrics(*(sum(v[k] for v in valid) for k in ('correct','incorrect','tied')))
    r.update(definedParadigms=len(valid),
        macroStrictAccuracy=math.fsum(v['strictAccuracy'] for v in valid)/len(valid) if valid else None,
        macroTieHalfAccuracy=math.fsum(v['tieHalfAccuracy'] for v in valid)/len(valid) if valid else None)
    return r


def verify(report,root,train,source_metadata):
    metadata_raw=source_metadata.read_bytes()
    metadata=json.loads(metadata_raw)
    need(metadata['schema']=='BFL-syntaxfable-blimp-source-metadata/1' and
         metadata['blimpCommit']==COMMIT and report['sourceMetadataSha256']==sha(metadata_raw),
         'Source metadata identity')
    raw=train.read_bytes()
    need(hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()==TRAIN_BLOB,'Training identity')
    train_rows=[line.split('\t') for line in raw.decode().splitlines() if line]
    need(len(train_rows)==8551,'Training count')
    train_texts={normalized(r[3]) for r in train_rows}
    need(subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()==COMMIT,
         'Challenge revision')
    need(not subprocess.check_output(['git','-C',str(root),'status','--porcelain','--untracked-files=all'],
                                     text=True).strip(),'Modified challenge')
    need(report['schema']=='BFL-syntaxfable-blimp-transfer/1' and
         report['modelFamily']=='SyntaxFable' and report['blimpCommit']==COMMIT and
         report['trainingBlob']==TRAIN_BLOB and report['trainingRows']==8551 and
         report['tieTolerance']==TOL and report['developmentRead'] is False and
         report['challengeFitted'] is False and report['selectedModel'] is None and
         report['humanMemorabilityMeasured'] is False and
         report['primary']=='withoutTrainOverlap.macroStrictAccuracy','Report scope')
    need(len(report['arms'])==20 and set(report['arms'])==ARMS,'Arm roster')
    paths=sorted((root/'data').glob('*.jsonl'))
    paradigms=report['paradigms']
    need(len(paths)==len(paradigms)==67,'Paradigm coverage')
    manifest=[]
    pair_checks=0
    overlaps=0
    identical=0
    raw_identical=0
    for p,path in zip(paradigms,paths,strict=True):
        data=path.read_bytes()
        source=sorted([json.loads(line) for line in data.splitlines() if line.strip()],
                      key=lambda r:int(r['pairID']))
        need(p['uid']==path.stem and p['dataSha256']==sha(data) and
             len(source)==len(p['rows'])==p['pairs']==1000,'Paradigm identity')
        need(canonical_field(p['sourceField'])==p['field'],'Canonical field')
        need(canonical_category(p['sourceCategory'])==p['category'],'Canonical category')
        manifest.append({k:p[k] for k in ('uid','sourceField','field','sourceCategory','category','dataSha256','pairs','rawIdentical')})
        counts={s:{a:Counter() for a in ARMS} for s in ('all','withoutTrainOverlap')}
        excluded=same=raw_same=0
        for i,(r,x) in enumerate(zip(p['rows'],source,strict=True)):
            good,bad=x['sentence_good'],x['sentence_bad']
            gn,bn=normalized(good),normalized(bad)
            overlap=gn in train_texts or bn in train_texts
            need(x['UID']==p['uid'] and x['field']==p['sourceField'] and
                 canonical_field(x['field'])==p['field'] and
                 x['linguistics_term']==p['sourceCategory'] and
                 canonical_category(x['linguistics_term'])==p['category'] and int(x['pairID'])==r['pairID']==i and
                 r['goodSha256']==sha(good.encode()) and r['badSha256']==sha(bad.encode()) and
                 r['trainOverlap'] is overlap and r['rawIdentical'] is (good==bad) and
                 r['normalizedIdentical'] is (gn==bn),'Pair identity')
            excluded+=overlap
            same+=gn==bn
            raw_same+=good==bad
            for key in ('goodScores','badScores'):
                need(set(r[key])==ARMS and r[key]['constant']==0 and
                     all(type(v) in (int,float) and math.isfinite(v) for v in r[key].values()),
                     'Score vector')
            if good==bad:
                need(r['goodScores']==r['badScores'],'Identical inputs must have identical scores')
            for a in ARMS:
                gap=r['goodScores'][a]-r['badScores'][a]
                k='correct' if gap>TOL else 'incorrect' if gap< -TOL else 'tied'
                counts['all'][a][k]+=1
                if not overlap:
                    counts['withoutTrainOverlap'][a][k]+=1
                pair_checks+=1
        equal(p['excludedTrainOverlap'],excluded)
        equal(p['normalizedIdentical'],same)
        equal(p['rawIdentical'],raw_same)
        overlaps+=excluded
        identical+=same
        raw_identical+=raw_same
        for s,arms in counts.items():
            equal(p[s],{a:metrics(*(c[k] for k in ('correct','incorrect','tied')))
                        for a,c in arms.items()})
    need(report['preflightManifest']==manifest,'Preflight manifest mismatch')
    keys=('uid','sourceField','sourceCategory','pairs','rawIdentical')
    need([{k:p[k] for k in keys} for p in manifest]==metadata['paradigms'],
         'Independent metadata ledger mismatch')
    need({p['field'] for p in paradigms}==FIELDS,'Field coverage')
    subsets=('all','withoutTrainOverlap')
    agg=lambda ps:{s:{a:totals(ps,a,s) for a in ARMS} for s in subsets}
    equal(report['summary'],agg(paradigms))
    for k,field,expected in (('byCategory','category',12),('bySourceCategory','sourceCategory',13),('byField','field',4)):
        groups=sorted({p[field] for p in paradigms})
        need(len(groups)==expected,'Group count')
        equal(report[k],{g:agg([p for p in paradigms if p[field]==g]) for g in groups})
    need(pair_checks==1340000,'Pair-arm coverage')
    return dict(schema='BFL-syntaxfable-blimp-audit/1',paradigms=67,pairs=67000,
                pairArmChecks=pair_checks,excludedTrainOverlap=overlaps,
                normalizedIdentical=identical,rawIdentical=raw_identical,sourceIdentityMatched=True,preflightManifestMatched=True,
                scoreArithmeticMatched=True,groupAggregatesMatched=True,sourceMetadataMatched=True,
                limitations='Source and score arithmetic audit, not independent regeneration of model scores.')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('report',type=Path)
    p.add_argument('blimp_checkout',type=Path)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('--source-metadata',type=Path,required=True)
    args=p.parse_args()
    raw=args.report.read_bytes()
    result=verify(json.loads(raw),args.blimp_checkout,args.train_tsv,args.source_metadata)
    result['reportSha256']=sha(raw)
    print(json.dumps(result,sort_keys=True,indent=2))
