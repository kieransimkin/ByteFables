"""Metadata-only preflight for the frozen SAD protocol; no model scores."""
import argparse
import csv
from collections import Counter
from decimal import Decimal, InvalidOperation
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT=Path(__file__).resolve().parents[2]
PROTOCOL=ROOT/'docs/research-paper/syntaxfable-sad-protocol-v1.json'

def need(ok,message):
    if not ok:
        raise ValueError(message)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def git_blob(raw):
    return hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()

def normalize(text):
    return ' '.join(re.findall(r"[a-z]+(?:'[a-z]+)?",text.lower()))

def decimal(value,low,high):
    try:
        x=Decimal(value.replace(',','.'))
    except InvalidOperation as exc:
        raise ValueError('Invalid decimal rating') from exc
    need(x.is_finite() and low<=x<=high,'Rating range')
    return x

def read_sad(raw,protocol):
    d=protocol['dataset']
    need(git_blob(raw)==d['gitBlob'],'SAD blob identity')
    rows=[]
    ids=set()
    for i,row in enumerate(csv.reader(raw.decode('utf-8').splitlines(),delimiter='\t',
                                      quoting=csv.QUOTE_NONE),1):
        try:
            need(len(row)==7,'Seven-column schema')
            ident,grammar,mean,norm,binary,source,text=row
            need(ident.isdecimal() and int(ident)>0 and int(ident) not in ids,'Unique positive ID')
            need(grammar in ('0','1'),'Binary grammaticality')
            mean=decimal(mean,Decimal(1),Decimal(7))
            norm=decimal(norm,Decimal(0),Decimal(1))
            need(binary in ('','0','1'),'Optional published binary')
            need(bool(source.strip()) and bool(normalize(text)),'Source/text')
            ids.add(int(ident))
            rows.append(dict(id=int(ident),source=source,text=text,grammar=int(grammar),
                             mean=mean,norm=norm,binary=None if binary=='' else int(binary)))
        except ValueError as exc:
            raise ValueError(f'SAD row {i}: {exc}') from exc
    need(len(rows)==d['expectedRows'],'SAD row count')
    need(sum(r['source']==d['journalSource'] for r in rows)==d['expectedJournalRows'],
         'Journal row count')
    return rows

def training_texts(raw,protocol):
    need(git_blob(raw)==protocol['training']['gitBlob'],'CoLA training blob')
    rows=[line.split('\t') for line in raw.decode().splitlines() if line]
    need(len(rows)==protocol['training']['rows'] and all(len(r)==4 for r in rows),'Training schema')
    return {normalize(r[3]) for r in rows}

def blimp_texts(root,protocol):
    def git(*args):
        return subprocess.check_output(['git','-C',str(root),*args],text=True).strip()
    need(git('rev-parse','HEAD')==protocol['historicalChallenge']['commit'],'BLiMP revision')
    need(not git('status','--porcelain','--untracked-files=all'),'Dirty BLiMP checkout')
    paths=sorted((root/'data').glob('*.jsonl'))
    need(len(paths)==67,'BLiMP paradigm count')
    texts=set()
    pairs=0
    for path in paths:
        rows=[json.loads(line) for line in path.read_bytes().splitlines() if line.strip()]
        need(len(rows)==1000,'BLiMP paradigm size')
        for r in rows:
            need(r['UID']==path.stem,'BLiMP UID')
            texts.update(normalize(r[k]) for k in ('sentence_good','sentence_bad'))
            pairs+=1
    need(pairs==protocol['historicalChallenge']['pairs'],'BLiMP pair count')
    return texts

def eligibility(rows,train,blimp,journal_source):
    journal=[r for r in rows if r['source']==journal_source]
    flags=Counter()
    eligible=[]
    for r in journal:
        text=normalize(r['text'])
        a,b=text in train,text in blimp
        flags['trainOverlap']+=a
        flags['blimpOverlap']+=b
        flags['bothOverlap']+=a and b
        if not (a or b):
            eligible.append(r)
    unique={}
    for r in sorted(eligible,key=lambda r:r['id']):
        unique.setdefault(normalize(r['text']),r)
    return eligible,list(unique.values()),dict(flags)

def preflight(rows,train,blimp,protocol):
    eligible,unique,flags=eligibility(rows,train,blimp,protocol['dataset']['journalSource'])
    # Report only structural counts. Do not expose labels, examples or model outcomes.
    return dict(schema='BFL-syntaxfable-sad-preflight/1',rows=len(rows),
        sourceCounts=dict(Counter(r['source'] for r in rows)),
        journalRows=protocol['dataset']['expectedJournalRows'],
        journalEligible=len(eligible),eligibleUniqueNormalized=len(unique),
        duplicateEligibleRows=len(eligible)-len(unique),
        **flags,missingPublishedBinary=sum(r['binary'] is None for r in rows),
        trainingUniqueNormalized=len(train),blimpUniqueNormalized=len(blimp),
        sadFitted=False,selectedModel=None,modelScoresComputed=False,
        developmentRead=False,humanMemorabilityMeasured=False,
        limitations='Schema and exact normalized overlap only; no ratings, scores, source sentences or outcome summaries.')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('sad_tsv',type=Path)
    p.add_argument('train_tsv',type=Path)
    p.add_argument('blimp_checkout',type=Path)
    args=p.parse_args()
    raw=PROTOCOL.read_bytes()
    protocol=json.loads(raw)
    sad_raw=args.sad_tsv.read_bytes()
    result=preflight(read_sad(sad_raw,protocol),training_texts(args.train_tsv.read_bytes(),protocol),
                     blimp_texts(args.blimp_checkout,protocol),protocol)
    result.update(protocolSha256=sha(raw),sadSha256=sha(sad_raw),sadGitBlob=git_blob(sad_raw))
    print(json.dumps(result,sort_keys=True,indent=2))

if __name__=='__main__':
    main()
