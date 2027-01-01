"""Project an audited BLiMP report into portable summaries and paired diagnostics.

Descriptive only: no fitting, model selection, threshold changes or inference.
"""
import argparse
from collections import Counter
import hashlib
import itertools
import json
import math
from pathlib import Path

ARMS=tuple(sorted(('class-bigram','lexical-bigram','combined','class-plus-trigram',
    'class-plus-skip','class-structure','combined-structure','constant','pos-sequence',
    'dependency-edges','pos-dependency','combined-parser','combined-pos',
    'combined-dependency','pos-bigram','pos-trigram','coarse-pos','coarse-morph',
    'combined-coarse','combined-coarse-morph')))
TOL=1e-12
OUTCOMES=('incorrect','tied','correct')
SUBSETS=('all','withoutTrainOverlap')


def need(condition,message):
    if not condition:
        raise ValueError(message)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def decision(good,bad):
    need(type(good) in (int,float) and type(bad) in (int,float) and
         math.isfinite(good) and math.isfinite(bad),'Nonfinite score')
    gap=good-bad
    return 2 if gap>TOL else 0 if gap< -TOL else 1


def verify_receipt(report,receipt,report_sha):
    need(report['schema']=='BFL-syntaxfable-blimp-transfer/1' and
         receipt['schema']=='BFL-syntaxfable-blimp-audit/1','Schema')
    need(receipt['reportSha256']==report_sha,'Audit/report digest mismatch')
    need(report['modelFamily']=='SyntaxFable' and report['tieTolerance']==TOL and
         report['primary']=='withoutTrainOverlap.macroStrictAccuracy' and
         report['developmentRead'] is False and report['challengeFitted'] is False and
         report['selectedModel'] is None and report['humanMemorabilityMeasured'] is False,
         'Scope')
    need(len(report['arms'])==len(ARMS) and set(report['arms'])==set(ARMS),'Comparator roster')
    need(receipt['paradigms']==67 and receipt['pairs']==67000 and
         receipt['pairArmChecks']==1340000 and
         all(receipt[k] is True for k in ('sourceIdentityMatched','preflightManifestMatched',
               'scoreArithmeticMatched','groupAggregatesMatched','sourceMetadataMatched')),'Incomplete source audit')
    need(len(report['paradigms'])==67 and
         len({p['uid'] for p in report['paradigms']})==67 and
         sum(p['pairs'] for p in report['paradigms'])==67000,'Paradigm coverage')
    need(sum(p['excludedTrainOverlap'] for p in report['paradigms'])==receipt['excludedTrainOverlap']
         and sum(p['normalizedIdentical'] for p in report['paradigms'])==receipt['normalizedIdentical']
         and sum(p['rawIdentical'] for p in report['paradigms'])==receipt['rawIdentical'],
         'Overlap receipt')


def empty_matrix():
    return [0]*9


def matrix_metrics(matrix):
    need(len(matrix)==9 and all(type(v) is int and v>=0 for v in matrix),'Invalid matrix')
    n=sum(matrix)
    a=[sum(matrix[i*3:i*3+3]) for i in range(3)]
    b=[sum(matrix[i::3]) for i in range(3)]
    # Strict correctness comparison: tied and incorrect are both non-correct.
    aw=matrix[6]+matrix[7]
    bw=matrix[2]+matrix[5]
    return dict(matrix=matrix,pairs=n,armOutcomes=dict(zip(OUTCOMES,a)),
        controlOutcomes=dict(zip(OUTCOMES,b)),armOnlyCorrect=aw,controlOnlyCorrect=bw,
        bothCorrect=matrix[8],neitherCorrect=matrix[0]+matrix[1]+matrix[3]+matrix[4],
        strictDelta=(a[2]-b[2])/n if n else None,
        tieHalfDelta=(a[2]+.5*a[1]-b[2]-.5*b[1])/n if n else None)


def paradigm_matrices(paradigm,arms=ARMS):
    pairs=list(itertools.combinations(arms,2))
    totals={s:[empty_matrix() for _ in pairs] for s in SUBSETS}
    need(len(paradigm['rows'])==paradigm['pairs'],'Paradigm rows')
    for i,row in enumerate(paradigm['rows']):
        need(row['pairID']==i and type(row['trainOverlap']) is bool,'Pair identity')
        outcomes={a:decision(row['goodScores'][a],row['badScores'][a]) for a in arms}
        for j,(a,b) in enumerate(pairs):
            cell=3*outcomes[a]+outcomes[b]
            totals['all'][j][cell]+=1
            if not row['trainOverlap']:
                totals['withoutTrainOverlap'][j][cell]+=1
    result={}
    for s,matrices in totals.items():
        result[s]=[]
        for (a,b),matrix in zip(pairs,matrices,strict=True):
            metrics=matrix_metrics(matrix)
            for key,arm in (('armOutcomes',a),('controlOutcomes',b)):
                actual=paradigm[s][arm]
                need(metrics['pairs']==actual['pairs'] and all(metrics[key][k]==actual[k]
                     for k in OUTCOMES),'Paired matrix margins differ from audited counts')
            result[s].append(dict(arm=a,control=b,**metrics))
    return result


def aggregate(paradigms,arms=ARMS):
    pairs=list(itertools.combinations(arms,2))
    result={}
    for s in SUBSETS:
        records=[]
        for i,(a,b) in enumerate(pairs):
            values=[p['contrasts'][s][i] for p in paradigms]
            need(all((v['arm'],v['control'])==(a,b) for v in values),'Contrast order')
            valid=[v for v in values if v['pairs']]
            matrix=[sum(v['matrix'][j] for v in valid) for j in range(9)]
            ms=matrix_metrics(matrix)
            delta=[v['strictDelta'] for v in valid]
            hd=[v['tieHalfDelta'] for v in valid]
            records.append(dict(arm=a,control=b,**ms,definedParadigms=len(valid),
                macroStrictDelta=math.fsum(delta)/len(valid) if valid else None,
                macroTieHalfDelta=math.fsum(hd)/len(valid) if valid else None,
                strictParadigmsBetter=sum(d>TOL for d in delta),
                strictParadigmsWorse=sum(d< -TOL for d in delta),
                strictParadigmsTied=sum(abs(d)<=TOL for d in delta)))
        result[s]=records
    return result


def project(report,receipt,report_sha,receipt_sha):
    verify_receipt(report,receipt,report_sha)
    paradigms=[]
    for p in report['paradigms']:
        compact={k:v for k,v in p.items() if k!='rows'}
        compact['contrasts']=paradigm_matrices(p)
        paradigms.append(compact)
    contrasts=aggregate(paradigms)
    for s,values in contrasts.items():
        for v in values:
            a,b=(report['summary'][s][v[k]] for k in ('arm','control'))
            need(v['pairs']==a['pairs']==b['pairs'],'Aggregate pair denominator')
            need(abs(v['macroStrictDelta']-(a['macroStrictAccuracy']-b['macroStrictAccuracy']))<=TOL
                 and abs(v['macroTieHalfDelta']-(a['macroTieHalfAccuracy']-b['macroTieHalfAccuracy']))<=TOL,
                 'Aggregate paired macro reconciliation')
    groups=lambda key:{k:aggregate([p for p in paradigms if p[key]==k])
                      for k in sorted({p[key] for p in paradigms})}
    return dict(schema='BFL-syntaxfable-blimp-paired-results/1',
        reportSha256=report_sha,auditSha256=receipt_sha,sourceAudit=receipt,
        primary=report['primary'],arms=list(ARMS),outcomeOrder=list(OUTCOMES),
        provenance={k:report[k] for k in ('blimpCommit','corpusCommit','trainingBlob','trainingRows',
             'parserFeatureSha256','coarseFeatureSha256','sourceMetadataSha256','parser','vocabularySizes')},
        summary=report['summary'],byCategory=report['byCategory'],bySourceCategory=report['bySourceCategory'],byField=report['byField'],
        preflightManifest=report['preflightManifest'],paradigms=paradigms,
        contrasts=contrasts,contrastsByCategory=groups('category'),contrastsBySourceCategory=groups('sourceCategory'),contrastsByField=groups('field'),
        selectedModel=None,developmentRead=False,challengeFitted=False,humanMemorabilityMeasured=False,
        limitations='Post hoc descriptive paired outcomes on the fixed public challenge; no statistical significance, independent model regeneration or selection.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('report',type=Path)
    p.add_argument('audit',type=Path)
    args=p.parse_args()
    raw,receipt=args.report.read_bytes(),args.audit.read_bytes()
    print(json.dumps(project(json.loads(raw),json.loads(receipt),digest(raw),digest(receipt)),
                     sort_keys=True,separators=(',',':')))


if __name__=='__main__':
    main()
