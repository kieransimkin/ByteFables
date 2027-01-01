"""Independent source-identity and NumPy arithmetic audit of the fixed SAD transfer."""
import argparse
from decimal import Decimal
import hashlib
import json
from pathlib import Path
import re
import subprocess
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
DOC=ROOT/'docs/research-paper'
TOL=1e-12

def need(ok,message):
    if not ok:
        raise ValueError(message)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def normalize(s):
    return ' '.join(re.findall(r"[a-z]+(?:'[a-z]+)?",s.lower()))

def numeric_equal(a,b):
    return a is None and b is None or (type(a) in (float,int) and b is not None
        and np.isfinite(a) and abs(a-b)<=TOL)

def rank_correlation(a,b):
    if len(a)<2:
        return None
    def midranks(x):
        _,inverse,counts=np.unique(x,return_inverse=True,return_counts=True)
        return (np.cumsum(counts)-(counts-1)/2)[inverse]
    x,y=midranks(a),midranks(b)
    if np.ptp(x)==0 or np.ptp(y)==0:
        return None
    return float(np.corrcoef(x,y)[0,1])

def binary_counts(scores,labels):
    s=np.asarray(scores,dtype=float)
    y=np.asarray(labels)
    pos,neg=s[y==1],s[y==0]
    dif=pos[:,None]-neg
    c=int(np.count_nonzero(dif>TOL))
    d=int(np.count_nonzero(dif< -TOL))
    t=int(dif.size)-c-d
    return dict(positive=len(pos),negative=len(neg),concordant=c,discordant=d,tied=t,
                pairs=int(dif.size),auc=(c+.5*t)/dif.size if dif.size else None)

def verify_metrics(rows,record,arms):
    need(set(record)==set(arms),'Metric roster')
    comparisons=0
    for a in arms:
        scores=[r['scores'][a] for r in rows]
        r=record[a]
        need(r['rows']==len(rows) and r['distinctScores']==len(set(scores)),'Score counts')
        for field,key in (('meanRating','spearmanMeanRating'),('normalizedRating','normalizedRatingSpearman')):
            expected=rank_correlation(scores,[Decimal(row[field]) for row in rows])
            need(numeric_equal(r[key],expected),'Rank correlation')
        for field,key in (('grammaticality','grammaticalityAuc'),('ruleBinaryRating','publishedRuleBinaryAcceptabilityAuc')):
            expected=binary_counts(scores,[row[field] for row in rows])
            actual=r[key]
            need(set(actual)==set(expected),'AUC keys')
            for k,v in expected.items():
                need(numeric_equal(actual[k],v) if k=='auc' else
                     type(actual[k]) is int and actual[k]==v,'AUC arithmetic')
            comparisons+=expected['pairs']
    return comparisons

def verify(report,sad_raw,train_raw,blimp_root):
    protocol_raw=(DOC/'syntaxfable-sad-protocol-v1.json').read_bytes()
    protocol=json.loads(protocol_raw)
    frozen=json.loads((DOC/'syntaxfable-sad-preflight-hosted-v1.json').read_bytes())['receipt']
    ledger=json.loads((DOC/protocol['comparatorLedger']).read_bytes())
    need(report['schema']=='BFL-syntaxfable-sad-transfer/1' and report['modelFamily']=='SyntaxFable'
         and report['primary']==protocol['primary'] and report['tieTolerance']==TOL
         and report['sadFitted'] is False and report['developmentRead'] is False
         and report['selectedModel'] is None and report['humanMemorabilityMeasured'] is False,'Scope')
    need(report['preflight']==frozen and report['protocolSha256']==sha(protocol_raw)==frozen['protocolSha256']
         and report['sadSha256']==sha(sad_raw)==frozen['sadSha256'],'Pinned challenge')
    blob=hashlib.sha1(f'blob {len(train_raw)}\0'.encode()+train_raw).hexdigest()
    need(blob==report['trainingBlob']==protocol['training']['gitBlob'],'Training blob')
    train_lines=train_raw.decode().splitlines()
    need(len(train_lines)==report['trainingRows']==8551,'Training rows')
    train={normalize(line.split('\t')[3]) for line in train_lines}
    need(subprocess.check_output(['git','-C',str(blimp_root),'rev-parse','HEAD'],text=True).strip()
         ==protocol['historicalChallenge']['commit'],'BLiMP revision')
    need(not subprocess.check_output(['git','-C',str(blimp_root),'status','--porcelain','--untracked-files=all'],
         text=True).strip(),'BLiMP checkout modified')
    paths=sorted((blimp_root/'data').glob('*.jsonl'))
    need(len(paths)==67,'BLiMP files')
    blimp=set()
    for path in paths:
        source=[json.loads(line) for line in path.read_bytes().splitlines() if line.strip()]
        need(len(source)==1000,'BLiMP rows')
        for r in source:
            blimp.update(normalize(r[k]) for k in ('sentence_good','sentence_bad'))
    need(len(train)==frozen['trainingUniqueNormalized'] and len(blimp)==frozen['blimpUniqueNormalized'],
         'Overlap corpus counts')
    for k in ('parserFeatureSha256','coarseFeatureSha256','factorFeatureSha256'):
        need(report['featureDigests'][k]==ledger[k],'Historical feature digest')
    arms=report['arms']
    need(len(arms)==24 and set(arms)==set(ledger['summary']),'Arm roster')
    need(set(report['vocabularySizes'])==set(arms)-{'constant'} and
         all(type(v) is int and v>=0 for v in report['vocabularySizes'].values()),'Vocabulary sizes')
    all_source=[line.split('\t') for line in sad_raw.decode().splitlines()]
    source=sorted((r for r in all_source if r[5]==protocol['dataset']['journalSource']),key=lambda r:int(r[0]))
    rows=report['rows']
    need(len(all_source)==1000 and len(source)==len(rows)==500,'Challenge coverage')
    seen=set()
    for r,x in zip(rows,source,strict=True):
        ident,grammar,mean,norm,binary,_,text=x
        mean,norm=Decimal(mean.replace(',','.')),Decimal(norm.replace(',','.'))
        normalized=normalize(text)
        eligible=normalized not in train and normalized not in blimp
        unique=eligible and normalized not in seen
        if eligible:
            seen.add(normalized)
        rule=int(norm>Decimal('.5')) if norm!=Decimal('.5') else int(grammar)
        expected=dict(id=int(ident),textSha256=sha(text.encode()),normalizedSha256=sha(normalized.encode()),
            trainOverlap=normalized in train,blimpOverlap=normalized in blimp,eligible=eligible,
            uniqueEligible=unique,grammaticality=int(grammar),meanRating=str(mean),normalizedRating=str(norm),
            publishedBinaryRating=None if binary=='' else int(binary),ruleBinaryRating=rule)
        need(set(r)==set(expected)|{'scores'} and all(r[k]==v for k,v in expected.items()),'Source row identity')
        need(set(r['scores'])==set(arms) and r['scores']['constant']==0. and
             all(type(v) in (int,float) and np.isfinite(v) for v in r['scores'].values()),'Score vector')
    subsets=dict(journalAll=rows,journalWithoutTrainOrBlimpOverlap=[r for r in rows if r['eligible']],
                 exactDuplicateSensitivity=[r for r in rows if r['uniqueEligible']])
    need(len(subsets['journalWithoutTrainOrBlimpOverlap'])==frozen['journalEligible'] and
         len(subsets['exactDuplicateSensitivity'])==frozen['eligibleUniqueNormalized'],'Eligibility')
    need(set(report['summary'])==set(report['binaryDiagnostics'])==set(subsets),'Subset coverage')
    checks=0
    for k,v in subsets.items():
        checks+=verify_metrics(v,report['summary'][k],arms)
        expected=dict(rows=len(v),missingPublishedBinary=sum(r['publishedBinaryRating'] is None for r in v),
            midpoint=sum(Decimal(r['normalizedRating'])==Decimal('.5') for r in v),
            publishedRuleDisagreement=sum(r['publishedBinaryRating'] is not None and
                 r['publishedBinaryRating']!=r['ruleBinaryRating'] for r in v))
        need(report['binaryDiagnostics'][k]==expected,'Binary diagnostics')
    return dict(schema='BFL-syntaxfable-sad-audit/1',sourceRowsMatched=500,
        eligibleRows=frozen['journalEligible'],scoreVectorChecks=len(rows)*len(arms),
        metricArmSubsetChecks=len(arms)*len(subsets),rankCorrelationChecks=2*len(arms)*len(subsets),
        aucPairComparisons=checks,sourceIdentityMatched=True,scoreArithmeticMatched=True,
        limitations='Independent source identity and metric arithmetic, not independent parser or model regeneration.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('report',type=Path)
    p.add_argument('sad_tsv',type=Path)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('blimp_checkout',type=Path)
    a=p.parse_args()
    raw=a.report.read_bytes()
    result=verify(json.loads(raw),a.sad_tsv.read_bytes(),a.train_tsv.read_bytes(),a.blimp_checkout)
    result['reportSha256']=sha(raw)
    print(json.dumps(result,sort_keys=True,indent=2))
