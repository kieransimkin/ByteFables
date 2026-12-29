"""Descriptive activation accounting for independently audited coordinated exchanges.

Uses only recorded common-rank and native deltas. No scorer or encoder replay;
conditional strata are descriptive, not randomized interventions or causal effects.
"""
import argparse
import importlib.util
import json
import math
from pathlib import Path
from statistics import mean

spec = importlib.util.spec_from_file_location("coordinated_audit", Path(__file__).with_name("audit-coordinated-exchange.py"))
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
require, equal = audit.require, audit.equal
WIDTHS, STRENGTHS, ARMS, N = audit.WIDTHS, audit.STRENGTHS, audit.ARMS, audit.N


def accounting(rows, delta_key, categories):
    """Disjoint exhaustive partition: category totals contribute to overall mean."""
    require(len(rows)==len(categories), "category coverage")
    require(all(x in (0,1) for x in categories), "invalid activation indicator")
    n=len(rows)
    result={}
    for label,value in (("unchanged",0),("changed",1)):
        vals=[r[delta_key] for r,c in zip(rows,categories) if c==value]
        total=math.fsum(vals)
        result[label]=dict(n=len(vals),meanDelta=mean(vals) if vals else None,
                           contribution=total/n if n else None,
                           nonzero=sum(x!=0 for x in vals))
    overall=mean(r[delta_key] for r in rows) if n else None
    if n:
        equal(sum(v["contribution"] for v in result.values()),overall,"activation identity")
    return dict(n=n,overallMean=overall,changedFraction=sum(categories)/n if n else None,
                strata=result)


def candidate(attempt,w):
    obs=[r for r in attempt["obs"] if r["width"]==w]
    require(len(obs)==N and [r["index"] for r in obs]==list(range(N)),"width observations")
    shared=accounting(obs,"sharedDelta",[r["sharedHits"] for r in obs])
    native=accounting(obs,"nativeDelta",[int(r["nativeDistance"]>0) for r in obs])
    exposure=attempt["exposure"][WIDTHS.index(w)]["fullRankExposure"]
    return dict(id=attempt["id"],localGain=attempt["localGain"],
                fullRankExposure=exposure,expectedHitsUnderUniformFullRank=N*exposure,
                shared=shared,native=native)


def paired(random,semantic,w):
    a=[r for r in random["obs"] if r["width"]==w]
    b=[r for r in semantic["obs"] if r["width"]==w]
    require(len(a)==len(b)==N,"paired width coverage")
    out={}
    for label,pattern in (("neither",(0,0)),("randomOnly",(1,0)),
                          ("semanticOnly",(0,1)),("both",(1,1))):
        diffs=[]
        for r,s in zip(a,b):
            require(r["index"]==s["index"] and r["sharedReferenceSha256"]==s["sharedReferenceSha256"],"paired fixture/reference")
            if (r["sharedHits"],s["sharedHits"])==pattern:
                diffs.append(s["sharedDelta"]-r["sharedDelta"])
        out[label]=dict(n=len(diffs),meanDifference=mean(diffs) if diffs else None,
                        contribution=math.fsum(diffs)/N)
    require(sum(v["n"] for v in out.values())==N,"paired partition")
    overall=mean(s["sharedDelta"]-r["sharedDelta"] for r,s in zip(a,b))
    equal(sum(v["contribution"] for v in out.values()),overall,"paired identity")
    return dict(n=N,sameCandidate=random["id"]==semantic["id"],meanDifference=overall,strata=out)


def group(entries):
    # Equal fixture count per candidate means pooling gives the same overall mean
    # as equal-seed averaging; conditional means use their own observed denominators.
    obs=[r for a,w in entries for r in a["obs"] if r["width"]==w]
    planned=[a["exposure"][WIDTHS.index(w)]["fullRankExposure"] for a,w in entries]
    shared=accounting(obs,"sharedDelta",[r["sharedHits"] for r in obs])
    native=accounting(obs,"nativeDelta",[int(r["nativeDistance"]>0) for r in obs])
    return dict(qualified=len(entries),meanFullRankExposure=mean(planned) if planned else None,
                expectedHitsUnderUniformFullRank=N*math.fsum(planned),
                shared=shared,native=native)


def analyze(report):
    rows=[]
    for r in report["rows"]:
        out=dict(seed=r["seed"],strength=r["strength"],status=r["status"],arms={},paired={})
        if r["status"]=="proposed":
            for arm in ARMS:
                a=r["attempts"][arm]
                out["arms"][arm]=dict(status=a["status"],id=a["id"],
                    byWidth={str(w):candidate(a,w) for w in WIDTHS} if a["status"]=="qualified" else None)
            if all(r["attempts"][a]["status"]=="qualified" for a in ARMS):
                out["paired"]={str(w):paired(r["attempts"]["random"],r["attempts"]["semantic"],w) for w in WIDTHS}
        rows.append(out)
    summary={}
    for k in STRENGTHS:
        source=[r for r in report["rows"] if r["strength"]==k and r["status"]=="proposed"]
        results=[r for r in rows if r["strength"]==k and r["paired"]]
        arms={arm:{str(w):group([(r["attempts"][arm],w) for r in source
                            if r["attempts"][arm]["status"]=="qualified"]) for w in WIDTHS} for arm in ARMS}
        by_width={}
        for w in WIDTHS:
            pairs=[r["paired"][str(w)] for r in results]
            strata={}
            for label in ("neither","randomOnly","semanticOnly","both"):
                s=[r["strata"][label] for r in pairs]
                count=sum(v["n"] for v in s)
                strata[label]=dict(n=count,
                    meanDifference=math.fsum(v["n"]*v["meanDifference"] for v in s if v["n"])/count if count else None,
                    contribution=mean(v["contribution"] for v in s) if s else None)
            overall=mean(r["meanDifference"] for r in pairs) if pairs else None
            if pairs:
                equal(sum(v["contribution"] for v in strata.values()),overall,"pooled paired identity")
            by_width[str(w)]=dict(qualifiedPairs=len(pairs),n=len(pairs)*N,
                       sameCandidatePairs=sum(r["sameCandidate"] for r in pairs),
                       meanDifference=overall,strata=strata)
        summary[str(k)]=dict(byArm=arms,paired=by_width)
    return dict(rows=rows,summary=summary)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("report",type=Path)
    p.add_argument("audit_receipt",type=Path)
    p.add_argument("output",type=Path)
    args=p.parse_args()
    receipt,_=audit.read(args.audit_receipt)
    require(receipt["schema"]=="BFL-coordinated-exchange-independent-audit/1","audit receipt schema")
    report,sha=audit.read(args.report,receipt["reportSha256"])
    require(report["schema"]==audit.DOMAIN,"source schema")
    equal(audit.summarize(report["rows"]),receipt["summary"],"audited aggregate")
    result=analyze(report)
    for k in STRENGTHS:
        for arm in ARMS:
            for w in WIDTHS:
                g=result["summary"][str(k)]["byArm"][arm][str(w)]
                a=receipt["summary"][str(k)]["byArm"][arm]
                require(g["qualified"]==a["qualified"],"qualified count")
                if a["qualified"]:
                    equal(g["shared"]["overallMean"],a["byWidth"][str(w)]["sharedDelta"],"shared mean")
                    equal(g["native"]["overallMean"],a["byWidth"][str(w)]["nativeDelta"],"native mean")
    result=dict(schema="BFL-coordinated-exchange-activation-accounting/1",reportSha256=sha,
                auditReceiptSha256=audit.sha(args.audit_receipt.read_bytes()),**result,
                limitations="Descriptive partition of recorded effects by observed text change. Changed strata combine text and grammar effects; unchanged strata isolate same-text score differences. Full-language expected hits are a planning comparison, not native expectations. No causal inference, new selection or replay.")
    with args.output.open("x") as f:
        json.dump(result,f,indent=2,allow_nan=False)
        f.write("\n")

if __name__=="__main__":
    main()
