"""SyntaxFable: isolated research-only acceptability baseline, not mnemonic quality."""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import re

COMMIT = 'dd095d3646ed05a315280aaa8ed4ec84ba435b3e'
SOURCES = {
    'in_domain_train': ('d5722199f4dae228941f31c3bbadc00feb0ede93',8551,6023,17),
    'in_domain_dev': ('c416c553db72e0e117e887037802431a8886140e',527,365,17),
    'out_of_domain_dev': ('7772750a3b19bd9c97f35647d34b041b2b34b447',516,354,6),
}
ARMS = ('lexical-unigram','lexical-bigram','class-bigram','combined')
CONNECTORS = set('before after beneath over at through into near with and in on of to from for by under during'.split())
FUNCTION = set('a an the this that these those i you he she it we they me him her us them is am are was were be been being do does did has have had can could may might must will would shall should not no never who what where when why how which'.split())


def need(ok, context):
    if not ok:
        raise ValueError(context)


def tokens(text):
    return re.findall(r"[a-z]+(?:'[a-z]+)?",text.lower())


def normalized(text):
    return ' '.join(tokens(text))


def parse(raw, expected):
    blob,n,positives,groups = expected
    need(hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()==blob,'Corpus blob mismatch')
    rows=[]
    for line in raw.decode('utf-8').splitlines():
        if not line:
            continue
        fields=line.split('\t')
        need(len(fields)==4 and fields[0] and fields[1] in ('0','1') and fields[3].strip(),'Corpus row')
        rows.append((fields[0],int(fields[1]),fields[3]))
    need(len(rows)==n and sum(r[1] for r in rows)==positives and len({r[0] for r in rows})==groups,'Corpus counts')
    return rows


def word_class(w):
    if w in FUNCTION:
        return 'function:'+w
    if w in CONNECTORS:
        return 'connector:'+w
    for suffix in ('ly','ed','ing','s'):
        if w.endswith(suffix):
            return 'suffix:'+suffix
    return 'other'


def features(text, arm):
    need(arm in ARMS,'Unknown arm')
    words=tokens(text)
    seq=['^',*words,'$']
    classes=['^',*map(word_class,words),'$']
    unigrams=['w:'+w for w in words]
    bigrams=['b:'+a+' '+b for a,b in zip(seq,seq[1:])]
    shape=['c:'+a+' '+b for a,b in zip(classes,classes[1:])]
    return {'lexical-unigram':unigrams,'lexical-bigram':unigrams+bigrams,
            'class-bigram':shape,'combined':unigrams+bigrams+shape}[arm]


def fit(rows, arm):
    counts=[Counter(),Counter()]
    for _,label,text in rows:
        counts[label].update(features(text,arm))
    # Restrict vocabulary to >=2 training occurrences, then Laplace smoothing.
    vocabulary={w for w,n in (counts[0]+counts[1]).items() if n>=2}
    need(bool(vocabulary),'Empty training vocabulary')
    totals=[sum(c[w] for w in vocabulary)+len(vocabulary) for c in counts]
    weights={w:math.log((counts[1][w]+1)/totals[1])-math.log((counts[0][w]+1)/totals[0])
             for w in sorted(vocabulary)}
    # Equal class prior and per-known-feature normalization; ranking score, not probability.
    return weights


def predict(weights, text, arm):
    xs=[weights[w] for w in features(text,arm) if w in weights]
    return math.fsum(xs)/len(xs) if xs else 0.0


def auc(rows, arm):
    pos=[r['scores'][arm] for r in rows if r['label']==1]
    neg=[r['scores'][arm] for r in rows if r['label']==0]
    c=d=t=0
    for x in pos:
        for y in neg:
            # Explicit tie tolerance is fixed before the new experiment.
            if x-y>1e-12:
                c+=1
            elif y-x>1e-12:
                d+=1
            else:
                t+=1
    n=c+d+t
    return {'n':len(rows),'positive':len(pos),'negative':len(neg),'concordant':c,'discordant':d,'tied':t,
            'auc':(c+.5*t)/n if n else None}


def summarize(rows):
    groups=sorted({r['group'] for r in rows})
    out={}
    for arm in (*ARMS,'constant'):
        by={g:auc([r for r in rows if r['group']==g],arm) for g in groups}
        defined=[v['auc'] for v in by.values() if v['auc'] is not None]
        out[arm]={'pooled':auc(rows,arm),'bySource':by,'macroAuc':math.fsum(defined)/len(defined) if defined else None}
    return out


def evaluate(files):
    train=parse(files['in_domain_train'],SOURCES['in_domain_train'])
    train_texts={normalized(r[2]) for r in train}
    train_groups={r[0] for r in train}
    models={arm:fit(train,arm) for arm in ARMS}
    splits={}
    for name in ('in_domain_dev','out_of_domain_dev'):
        test=parse(files[name],SOURCES[name])
        groups={r[0] for r in test}
        need(groups<=train_groups if name=='in_domain_dev' else not groups&train_groups,'Source split')
        rows=[{'index':i,'group':g,'label':y,'textSha256':hashlib.sha256(text.encode()).hexdigest(),
               'trainOverlap':normalized(text) in train_texts,
               'scores':{**{a:predict(models[a],text,a) for a in ARMS},'constant':0}}
              for i,(g,y,text) in enumerate(test)]
        distinct=[r for r in rows if not r['trainOverlap']]
        splits[name]={'overlaps':len(rows)-len(distinct),'rows':rows,'all':summarize(rows),'withoutTrainOverlap':summarize(distinct)}
    return {'schema':'BFL-syntaxfable-acceptability-baseline/1','modelFamily':'SyntaxFable','corpusCommit':COMMIT,
            'sourceBlobs':{k:v[0] for k,v in SOURCES.items()},'trainingRows':len(train),
            'vocabularySizes':{a:len(m) for a,m in models.items()},'splits':splits,
            'tieTolerance':1e-12,'selectedModel':None,'humanMemorabilityMeasured':False,
            'limitations':'Exploratory acceptability only; development results previously inspected for other models. No tuning on development, independent confirmation, model weights publication, or promotion.'}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory',type=Path)
    args=parser.parse_args()
    print(json.dumps(evaluate({s:(args.directory/(s+'.tsv')).read_bytes() for s in SOURCES}),sort_keys=True,indent=2))
