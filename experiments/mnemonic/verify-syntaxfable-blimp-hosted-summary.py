"""Verify replay of the independently audited BLiMP integer projection and rankings."""
import argparse
import hashlib
import json
import math
from pathlib import Path

SUBSETS=('all','withoutTrainOverlap')
COUNT_KEYS=('correct','incorrect','tied','pairs')
TOL=1e-12


def need(condition,message):
    if not condition:
        raise ValueError(message)


def integer_projection(paired):
    return {'paradigms':[dict(uid=p['uid'],sourceField=p['sourceField'],
        sourceCategory=p['sourceCategory'],dataSha256=p['dataSha256'],
        counts={s:{k:[v[x] for x in COUNT_KEYS] for k,v in p[s].items()}
                for s in SUBSETS},
        matrices={s:[v['matrix'] for v in p['contrasts'][s]] for s in SUBSETS})
        for p in paired['paradigms']]}


def projection_digest(paired):
    return hashlib.sha256(json.dumps(integer_projection(paired),sort_keys=True,
                                    separators=(',',':')).encode()).hexdigest()


def ranks(values):
    need(len(set(values.values()))==len(values),'Unexpected rank tie; fixed ordinal protocol')
    need(all(math.isfinite(v) for v in values.values()),'Nonfinite metric')
    return {a:i+1 for i,a in enumerate(sorted(values,key=values.get,reverse=True))}


def spearman(a,b):
    need(set(a)==set(b) and len(a)>1,'Rank roster')
    n=len(a)
    need(set(a.values())==set(b.values())==set(range(1,n+1)),'Invalid ranks')
    return 1-6*sum((a[k]-b[k])**2 for k in a)/(n*(n*n-1))


def compare_ranks(cola,blimp):
    arms=set(blimp)-{'constant'}
    need(arms==set(cola)-{'constant'} and len(arms)==19,'Nonconstant arm roster')
    cm=ranks({a:cola[a]['macroAuc'] for a in arms})
    cw=ranks({a:cola[a]['withinSourcePairWeightedAuc'] for a in arms})
    bs=ranks({a:blimp[a]['macroStrictAccuracy'] for a in arms})
    bh=ranks({a:blimp[a]['macroTieHalfAccuracy'] for a in arms})
    return dict(ranks={a:dict(colaMacro=cm[a],colaWeighted=cw[a],
                             blimpStrict=bs[a],blimpHalfTie=bh[a]) for a in arms},
                correlations=dict(colaMacroVsBlimpStrict=spearman(cm,bs),
                                  colaMacroVsBlimpHalfTie=spearman(cm,bh),
                                  colaWeightedVsBlimpStrict=spearman(cw,bs),
                                  colaWeightedVsBlimpHalfTie=spearman(cw,bh)))


def verify(paired,ledger,cola):
    need(paired['schema']=='BFL-syntaxfable-blimp-paired-results/1' and
         ledger['schema']=='BFL-syntaxfable-blimp-hosted-summary/1','Schema')
    need(paired['primary']==ledger['primary'] and paired['selectedModel'] is None and
         paired['challengeFitted'] is False and paired['developmentRead'] is False and
         paired['humanMemorabilityMeasured'] is False,'Scope')
    a=paired['sourceAudit']
    for k in ('paradigms','pairs','excludedTrainOverlap','normalizedIdentical','rawIdentical','pairArmChecks'):
        need(a[k]==ledger[k],f'Audit mismatch: {k}')
    for k in ('sourceIdentityMatched','preflightManifestMatched','sourceMetadataMatched',
              'scoreArithmeticMatched','groupAggregatesMatched'):
        need(a[k] is True,f'Audit flag: {k}')
    for k in ('blimpCommit','trainingBlob','parserFeatureSha256','coarseFeatureSha256','sourceMetadataSha256'):
        need(paired['provenance'][k]==ledger[k],f'Provenance mismatch: {k}')
    need(projection_digest(paired)==ledger['integerProjectionSha256'],'Integer projection digest')
    for s in SUBSETS:
        need(set(paired['summary'][s])==set(ledger['summary']),'Arm roster')
        for arm,v in ledger['summary'].items():
            actual=paired['summary'][s][arm]
            for k in COUNT_KEYS:
                need(type(actual[k]) is int and actual[k]==v[k],f'{s}/{arm}/{k}')
            for k in ('macroStrictAccuracy','macroTieHalfAccuracy'):
                need(abs(actual[k]-v[k])<=TOL,f'{s}/{arm}/{k}')
    for expected in ledger['selectedContrasts']:
        matches=[v for v in paired['contrasts']['withoutTrainOverlap']
                 if (v['arm'],v['control'])==(expected['arm'],expected['control'])]
        need(len(matches)==1,'Contrast missing')
        actual=matches[0]
        for k in ('matrix','armOnlyCorrect','controlOnlyCorrect'):
            need(actual[k]==expected[k],f'Contrast {k}')
        for k,suffix in (('better','Better'),('worse','Worse'),('tied','Tied')):
            need(actual['strictParadigms'+suffix]==expected[k],f'Contrast {k}')
    comparison=compare_ranks(cola['summary'],paired['summary']['withoutTrainOverlap'])
    need(comparison['ranks']==ledger['rankComparison']['ranks'],'Rank mismatch')
    for k,v in comparison['correlations'].items():
        need(abs(v-ledger['rankComparison']['correlations'][k])<=TOL,'Rank correlation mismatch')
    return dict(schema='BFL-syntaxfable-blimp-replay-audit/1',
                integerProjectionSha256=projection_digest(paired),
                originalReportSha256=ledger['reportSha256'],
                replayReportSha256=paired['reportSha256'],
                historicalCountsMatched=True,selectedContrastsMatched=True,rankComparisonMatched=True,
                rankComparison=comparison,selectedModel=None,
                limitations='Replay of integer score summaries and paired counts, not independent model training or inferential evidence.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('paired',type=Path)
    p.add_argument('blimp_ledger',type=Path)
    p.add_argument('cola_ledger',type=Path)
    a=p.parse_args()
    print(json.dumps(verify(*(json.loads(p.read_bytes()) for p in
                            (a.paired,a.blimp_ledger,a.cola_ledger))),sort_keys=True,indent=2))


if __name__=='__main__':
    main()
