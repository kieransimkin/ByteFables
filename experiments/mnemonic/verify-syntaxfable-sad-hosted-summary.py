"""Reconcile the fixed SAD report with independently verified historical evidence."""
import argparse
import hashlib
import json
import math
from pathlib import Path

TOL=1e-12
ROW_KEYS=('id','textSha256','normalizedSha256','trainOverlap','blimpOverlap',
          'eligible','uniqueEligible','grammaticality','meanRating','normalizedRating',
          'publishedBinaryRating','ruleBinaryRating')
AUC_KEYS=('grammaticalityAuc','publishedRuleBinaryAcceptabilityAuc')
PRIMARY='journalWithoutTrainOrBlimpOverlap'
DOC=Path(__file__).resolve().parents[2]/'docs/research-paper'

def need(ok,message):
    if not ok:
        raise ValueError(message)

def digest(report):
    projection={'rows':[{k:r[k] for k in ROW_KEYS} for r in report['rows']],
        'counts':{subset:{arm:{'rows':v['rows'],'distinctScores':v['distinctScores'],
                   **{key:{k:x for k,x in v[key].items() if k!='auc'} for key in AUC_KEYS}}
                  for arm,v in arms.items()} for subset,arms in report['summary'].items()}}
    return hashlib.sha256(json.dumps(projection,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def same(a,b,path=''):
    if isinstance(b,dict):
        need(isinstance(a,dict) and set(a)==set(b),f'{path}: keys')
        for k,v in b.items():
            same(a[k],v,path+'/'+k)
    elif type(b) is float:
        need(type(a) in (int,float) and math.isfinite(a) and abs(a-b)<=TOL,f'{path}: metric')
    else:
        need(type(a) is type(b) and a==b,f'{path}: value')

def rank_association(x,y):
    keys=sorted((set(x)&set(y))-{'constant'})
    n=len(keys)
    need(n>1 and all(type(v[k]) in (int,float) and math.isfinite(v[k])
         for v in (x,y) for k in keys),'Rank metric')
    need(all(len({v[k] for k in keys})==n for v in (x,y)),'Unexpected rank tie')
    def ranks(v):
        return {k:i+1 for i,k in enumerate(sorted(keys,key=v.__getitem__,reverse=True))}
    a,b=ranks(x),ranks(y)
    return dict(arms=n,rho=1-6*sum((a[k]-b[k])**2 for k in keys)/(n*(n*n-1)))

def compare_tasks(cola,blimp,sad):
    def vals(s,key):
        return {a:v[key] for a,v in s.items()}
    y=vals(sad,'spearmanMeanRating')
    return dict(colaMacroVsSadMean=rank_association(vals(cola,'macroAuc'),y),
        colaWeightedVsSadMean=rank_association(vals(cola,'withinSourcePairWeightedAuc'),y),
        blimpStrictVsSadMean=rank_association(vals(blimp,'macroStrictAccuracy'),y),
        blimpHalfTieVsSadMean=rank_association(vals(blimp,'macroTieHalfAccuracy'),y))

def verify(report,receipt,report_sha,ledger,cola,blimp):
    need(report['schema']=='BFL-syntaxfable-sad-transfer/1' and
         receipt['schema']=='BFL-syntaxfable-sad-audit/1' and
         ledger['schema']=='BFL-syntaxfable-sad-hosted-summary/1','Schema')
    need(receipt['reportSha256']==report_sha,'Receipt identity')
    need(receipt['sourceIdentityMatched'] is True and receipt['scoreArithmeticMatched'] is True,
         'Incomplete independent audit')
    for k,v in ledger['auditCounts'].items():
        same(receipt[k],v,k)
    need(report['modelFamily']=='SyntaxFable' and report['selectedModel'] is None and
         report['sadFitted'] is False and report['developmentRead'] is False and
         report['humanMemorabilityMeasured'] is False,'Scope')
    for k in ('primary','protocolSha256','sadSha256','trainingBlob','featureDigests'):
        same(report[k],ledger[k],k)
    need(report['trainingRows']==8551 and report['tieTolerance']==TOL,'Training scope')
    need(len(report['arms'])==24 and set(report['arms'])==set(ledger['summary'][PRIMARY]),'Arms')
    need(digest(report)==ledger['integerProjectionSha256'],'Integer projection digest')
    same(report['summary'],ledger['summary'],'Summary')
    same(report['binaryDiagnostics'],ledger['binaryDiagnostics'],'Binary diagnostics')
    cross=compare_tasks(cola['summary'],blimp['summary'],report['summary'][PRIMARY])
    same(cross,ledger['crossBenchmark'],'Cross-benchmark')
    return dict(schema='BFL-syntaxfable-sad-replay-audit/1',
                historicalIntegerProjectionMatched=True,historicalSummaryMatched=True,
                crossBenchmarkMatched=True,integerProjectionSha256=digest(report),
                originalReportSha256=ledger['reportSha256'],replayReportSha256=report_sha,
                crossBenchmark=cross,selectedModel=None,
                limitations='Descriptive rank association across dependent configurations and different tasks; no inference or selection.')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('report',type=Path)
    p.add_argument('audit',type=Path)
    args=p.parse_args()
    raw=args.report.read_bytes()
    names=('syntaxfable-sad-hosted-summary-v1.json',
           'syntaxfable-factorized-morphology-hosted-summary-v1.json',
           'syntaxfable-blimp-hosted-summary-v1.json')
    print(json.dumps(verify(json.loads(raw),json.loads(args.audit.read_bytes()),
          hashlib.sha256(raw).hexdigest(),*(json.loads((DOC/n).read_bytes()) for n in names)),
          sort_keys=True,indent=2))

if __name__=='__main__':
    main()
