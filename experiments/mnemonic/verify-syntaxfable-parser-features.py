"""Audit parser report arithmetic and unchanged structural control ledger."""
import argparse
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import re

_spec = importlib.util.spec_from_file_location(
    'parity', Path(__file__).with_name('verify-syntaxfable-source-balanced.py'))
p = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(p)
NEW = ('pos-sequence', 'dependency-edges', 'pos-dependency', 'combined-parser')
CONTROLS = ('class-bigram','lexical-bigram','combined','class-plus-trigram',
            'class-plus-skip','class-structure','combined-structure','constant')
KINDS = ('p','q','r','d','w','b','c','t','s')


def verify(report, prior):
    p.require(report['schema']=='BFL-syntaxfable-parser-features/1', 'Parser schema')
    p.require(prior['schema']=='BFL-syntaxfable-structural-features-independent-summary/1',
              'Structural schema')
    for k in ('modelFamily','corpusCommit','trainingBlob','trainingRows','sources',
              'tieTolerance','developmentRead','selectedModel','humanMemorabilityMeasured',
              'matchedControls'):
        p.compare(report[k],prior[k],k)
    p.require(report['tieTolerance']==1e-12 and report['developmentRead'] is False and
              report['selectedModel'] is None and report['humanMemorabilityMeasured'] is False
              and report['matchedControls'] is True, 'Scope mismatch')
    p.require(re.fullmatch(r'[0-9a-f]{64}',report['parserFeatureSha256']) is not None,
              'Invalid parser feature digest')
    folds = report['folds']
    p.require(len(folds)==len(prior['folds'])==report['sources'] and
              len({f['source'] for f in folds})==len(folds) and
              sum(f['heldRows'] for f in folds)==report['trainingRows'], 'Fold coverage')
    for f,e in zip(folds,prior['folds'],strict=True):
        for k in ('source','trainingRows','trainingSources','excludedNormalizedOverlap',
                  'heldRows','coverage'):
            p.compare(f[k],e[k],k)
        p.require(f['source'] not in f['trainingSources'], 'Held source in training')
        p.require(set(f['byArm'])==set(CONTROLS+NEW),'Unexpected arms')
        p.compare({k:v for k,v in f['byArm'].items() if k in CONTROLS},e['byArm'])
        p.compare({k:v for k,v in f['vocabularySizes'].items() if k in CONTROLS},
                  e['vocabularySizes'])
        p.require(set(f['parserCoverage'])==set(NEW),'Parser coverage keys')
        for a in NEW:
            size=f['vocabularySizes'][a]
            p.require(type(size) is int and size>0,'Vocabulary size')
            r=f['parserCoverage'][a]
            z=r['zeroKnownRows']
            p.require(type(z) is int and 0<=z<=f['heldRows'],'Zero-known rows')
            p.require(set(r['featureMass'])==set(KINDS),'Coverage kinds')
            for k,m in r['featureMass'].items():
                p.require(type(m['known']) is int and type(m['total']) is int and
                          0<=m['known']<=m['total'],'Invalid feature mass')
                if a!='combined-parser':
                    allowed={'pos-sequence':('p','q'),'dependency-edges':('r','d'),
                             'pos-dependency':('p','q','r','d')}[a]
                    if k not in allowed:
                        p.require(m=={'known':0,'total':0},'Unexpected feature family')
        mass=lambda a,k:f['parserCoverage'][a]['featureMass'][k]
        for k in ('p','q','r','d'):
            origin='pos-sequence' if k in ('p','q') else 'dependency-edges'
            p.compare(mass('combined-parser',k),mass(origin,k))
            p.compare(mass('pos-dependency',k),mass(origin,k))
        for k in ('w','b','c','t','s'):
            p.compare(mass('combined-parser',k),f['coverage']['combined-structure'][k])
        p.audit_rows(f,report['tieTolerance'])
    p.require(set(report['summary'])==set(CONTROLS+NEW),'Summary arms')
    for a in CONTROLS+NEW:
        valid=[f['byArm'][a] for f in folds if f['byArm'][a]['auc'] is not None]
        counts={k:sum(v[k] for v in valid) for k in ('concordant','discordant','tied')}
        n=sum(counts.values())
        summary={'definedSources':len(valid),'macroAuc':math.fsum(v['auc'] for v in valid)/len(valid) if valid else None,
                 'withinSourcePairWeightedAuc':(counts['concordant']+.5*counts['tied'])/n if n else None,
                 'comparableWithinSourcePairs':n,**counts}
        p.compare(summary,report['summary'][a])
        if a in CONTROLS:
            p.compare(report['summary'][a],prior['summary'][a])
    p.compare({k:v for k,v in report['paired'].items() if k not in NEW},prior['paired'])
    for a in NEW:
        p.require(set(report['paired'][a])=={'class-structure','combined-structure','combined'},
                  'Paired controls')
        for c in report['paired'][a]:
            ds=[{'source':f['source'],'delta':f['byArm'][a]['auc']-f['byArm'][c]['auc']}
                for f in folds if f['byArm'][c]['auc'] is not None]
            p.compare({'sources':ds,'improved':sum(v['delta']>1e-12 for v in ds),
                       'worsened':sum(v['delta']< -1e-12 for v in ds),
                       'tied':sum(abs(v['delta'])<=1e-12 for v in ds),
                       'macroDelta':math.fsum(v['delta'] for v in ds)/len(ds) if ds else None},
                      report['paired'][a][c])
    return {'schema':'BFL-syntaxfable-parser-audit/1','sources':len(folds),
            'heldRows':report['trainingRows'],'foldArmChecks':len(folds)*len(CONTROLS+NEW),
            'matchedControlChecks':len(folds)*len(CONTROLS),'coverageConsistencyMatched':True,
            'rowPairCountsMatched':True,'summaryMatched':True,'pairedContrastsMatched':True,
            'parserFeatureSha256':report['parserFeatureSha256'],
            'limitations':'Arithmetic and ledger audit only; parser predictions not independently reproduced.'}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report',type=Path)
    parser.add_argument('prior',type=Path)
    args=parser.parse_args()
    raw,prior=args.report.read_bytes(),args.prior.read_bytes()
    receipt=verify(json.loads(raw),json.loads(prior))
    receipt.update(reportSha256=hashlib.sha256(raw).hexdigest(),
                   priorLedgerSha256=hashlib.sha256(prior).hexdigest())
    print(json.dumps(receipt,sort_keys=True,indent=2))
