"""Independent arithmetic and provenance audit of the narrative ranking report.

Checks corpus identities, exact historical baseline replay, all outcomes, summaries
and model training membership. The separate Node replay reproduces training and
scores; this auditor deliberately does not reimplement the feature extractor.
"""
import argparse
import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path

SPLITS=("train","development","holdout")
KINDS=("order","referent","temporal","causal")
MODES=("surface","transition","context")
BASE=("constant","sentenceMean","frozenCoherence","tokenLocality")
SCORERS=BASE+tuple(m+"Ranker" for m in MODES)
EPS=1e-12

def require(condition,message):
    if not condition:
        raise ValueError(message)

def read(path,expected=None):
    data=Path(path).read_bytes()
    digest=hashlib.sha256(data).hexdigest()
    require(expected is None or digest==expected,"digest mismatch: "+str(path))
    return json.loads(data),digest

def finite(x):
    return type(x) in (int,float) and math.isfinite(x)

def outcome(s):
    require(set(s)=={"positive","negative","margin","outcome"},"score fields")
    a,b=s["positive"],s["negative"]
    require(all(x is None or finite(x) for x in (a,b)),"nonfinite score")
    m=None if a is None or b is None else a-b
    require(m is None or finite(m),"nonfinite margin")
    require(s["margin"]==m,"margin")
    o="missing" if m is None else "win" if m>EPS else "loss" if m<-EPS else "tie"
    require(s["outcome"]==o,"outcome")
    return o

def stats(rows,scorer):
    c=dict(win=0,tie=0,loss=0,missing=0)
    for r in rows:
        c[r["scores"][scorer]["outcome"]]+=1
    n=len(rows);v=n-c["missing"]
    return dict(**c,n=n,evaluated=v,strictAccuracy=c["win"]/v if v else None,
                halfTieAccuracy=(c["win"]+.5*c["tie"])/v if v else None)

def summarize(rows):
    result={}
    for split in SPLITS:
        rs=[r for r in rows if r["split"]==split]
        families={r["family"] for r in rs}
        result[split]={k:dict(overall=stats(rs,k),
            byKind={t:stats([r for r in rs if r["kind"]==t],k) for t in KINDS},
            strictFamilyWins=sum(all(r["scores"][k]["outcome"]=="win" for r in rs if r["family"]==f) for f in families),
            families=len(families)) for k in SCORERS}
    return result

def corpus_rows(corpus):
    require(corpus["schema"]=="BFL-narrative-contrast-corpus/1","corpus schema")
    families=set();stories=set();pairs=set();rows=[];splits=Counter()
    for f in corpus["families"]:
        require(f["id"] not in families and f["split"] in SPLITS,"family identity")
        families.add(f["id"]);splits[f["split"]]+=1
        require(tuple(p["kind"] for p in f["pairs"])==KINDS,"family coverage")
        for p in f["pairs"]:
            require(p["id"]==f["id"]+"-"+p["kind"] and p["id"] not in pairs,"pair identity")
            pairs.add(p["id"])
            a,b=p["positive"],p["negative"]
            require(Counter(re.findall("[a-z]+",a.lower()))==Counter(re.findall("[a-z]+",b.lower())),"token multiset")
            for s in (a,b):
                s=s.lower().strip()
                require(s not in stories,"duplicate story")
                stories.add(s)
            rows.append(dict(id=p["id"],family=f["id"],split=f["split"],kind=p["kind"]))
    require(dict(splits)==dict(train=6,development=3,holdout=3),"split counts")
    counts=dict(families=len(families),pairs=len(pairs),stories=len(stories),
                bySplit={s:dict(families=splits[s],pairs=4*splits[s]) for s in SPLITS})
    return rows,counts

def audit(corpus_path,baseline_path,report_path,ledger_path):
    ledger,_=read(ledger_path)
    require(ledger["schema"]=="BFL-narrative-context-ranking-publication/1","ledger schema")
    src=ledger["source"]
    corpus,_=read(corpus_path,src["corpusSha256"])
    old,_=read(baseline_path,src["baselineReportSha256"])
    report,digest=read(report_path,src["reportSha256"])
    require(old["schema"]=="BFL-narrative-contrast-baseline/1" and report["schema"]=="BFL-narrative-context-ranking/1","report schemas")
    require(report["baselineReportSha256"]==src["baselineReportSha256"] and report["corpusSha256"]==old["corpusSha256"]==src["corpusSha256"],"source bindings")
    expected,counts=corpus_rows(corpus)
    require(counts==old["counts"]==report["counts"]==ledger["counts"],"counts")
    rows=report["rows"]
    require(len(rows)==len(old["rows"])==len(expected),"row counts")
    for r,b,e in zip(rows,old["rows"],expected):
        require({k:v for k,v in r.items() if k!="scores"}==e=={k:v for k,v in b.items() if k!="scores"},"row identity")
        require(set(r["scores"])==set(SCORERS) and set(b["scores"])==set(BASE),"scorer coverage")
        for k,s in r["scores"].items():
            outcome(s)
            if k in BASE:
                require(s==b["scores"][k],"historical score replay")
    train=[r["id"] for r in expected if r["split"]=="train"]
    require(set(report["models"])==set(MODES) and report["models"]==ledger["models"],"model receipt")
    require(report["modelSha256"]==ledger["modelSha256"] and set(report["modelSha256"])==set(MODES),"model digests")
    for mode,n in zip(MODES,(5,11,18)):
        m=report["models"][mode]
        require(m["schema"]=="BFL-narrative-context-ranker/1" and m["family"]=="GlimmerFable" and m["mode"]==mode,"model identity")
        require(m["trainingPairIds"]==train and len(train)==24,"training membership")
        require(len(m["keys"])==len(set(m["keys"]))==len(m["weights"])==len(m["scales"])==n,"feature dimensions")
        require(m["options"]==dict(epochs=1000,rate=.2,l2=.01,scaleFloor=.05),"training options")
        require(all(finite(x) for x in m["weights"]) and all(finite(x) and x>=.05 for x in m["scales"]),"model values")
        require(finite(m["initialLoss"]) and finite(m["finalLoss"]) and 0<=m["finalLoss"]<=m["initialLoss"]+EPS,"training loss")
    summary=summarize(rows)
    require(summary==report["summary"]==ledger["summary"],"aggregate arithmetic")
    require(all(summary[s][k]==old["summary"][s][k] for s in SPLITS for k in BASE),"baseline summaries")
    return dict(schema="BFL-narrative-context-ranking-independent-audit/1",reportSha256=digest,counts=counts,
                pairOutcomes=len(rows)*len(SCORERS),baselineComparisons=len(rows)*len(BASE),summary=summary,
                limitations="Arithmetic, corpus membership and receipt audit; training and scorer reproduction are a separate gate.")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("corpus","baseline","report","ledger","output"):
        p.add_argument(k,type=Path)
    a=p.parse_args()
    result=audit(a.corpus,a.baseline,a.report,a.ledger)
    with a.output.open("x") as f:
        json.dump(result,f,indent=2,allow_nan=False);f.write("\n")
    print("Verified",result["pairOutcomes"],"pair outcomes")
if __name__=="__main__":
    main()
