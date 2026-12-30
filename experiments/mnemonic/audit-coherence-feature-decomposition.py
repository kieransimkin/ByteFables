"""Independent arithmetic and replay audit of frozen coherence decomposition.
Pinned source receipts are required. No encoder or quality-model replay.
"""
import argparse
import hashlib
import importlib.util
import json
import math
from pathlib import Path

spec=importlib.util.spec_from_file_location("transfer_audit",Path(__file__).with_name("audit-exposure-coherence-transfer.py"))
t=importlib.util.module_from_spec(spec)
spec.loader.exec_module(t)
require,equal,read,sha,mean=t.require,t.equal,t.read,t.sha,t.mean
DOMAIN="BFL-coherence-feature-decomposition/1"
PANELS=("fresh-a","fresh-b","fresh-c","fresh-d")
WIDTHS=(32,33)
COMPONENTS=("form","lexical","profiles","rhythm","words","duplicatePenalty","fragmentPenalty","bigramPenalty")
METRICS=("coherenceDelta","rawDelta","factorDelta",*COMPONENTS,"localityDelta")
GROUPS={
 "form":"length unique repetition letterMean syllableProxy short repeatedBigram",
 "lexical":"image weak procedural connectors known",
 "profiles":"absurdActor absurdAction absurdObject diligentActor diligentAction diligentObject modifier manner absurdPair diligentPair action noAction",
 "rhythm":"alliteration endRhyme",
}
FEATURES={k:g for g,keys in GROUPS.items() for k in keys.split()}
FEATURES["bias"]="bias"

def fixture_panel(panel):
    require(panel in PANELS,"panel")
    domain=t.DOMAIN if panel in PANELS[:2] else DOMAIN
    xs=[]
    for w in WIDTHS:
        for i in range(64):
            key=f"{domain}:{panel}:{w}:{i}"
            xs.append((sha(key.encode())+sha((key+":extra").encode()))[:2*w])
    return xs

def weight_groups(weights):
    require(len(weights)>0,"weights")
    keys=[r["key"] for r in weights]
    require(keys==sorted(set(keys)) and "bias" in keys,"weight keys")
    for r in weights:
        require(set(r)=={"key","group","weight"},"weight schema")
        k=r["key"]
        expected="words" if k.startswith("word:") else FEATURES.get(k)
        require(expected is not None and r["group"]==expected and t.source.base.finite(r["weight"]),"weight group")

def check_observation(o,w,i,baseline):
    require(set(o)=={"width","index","nativeReferenceSha256","nativeCandidateSha256","coherenceDelta","rawDelta","factorDelta","components","localityDelta"},"observation fields")
    require((o["width"],o["index"])==(w,i),"observation order")
    for k in ("nativeReferenceSha256","nativeCandidateSha256"):
        require(t.source.base.hex64(o[k]),"text digest")
    require(baseline.setdefault((w,i),o["nativeReferenceSha256"])==o["nativeReferenceSha256"],"reference drift")
    require(set(o["components"])==set(COMPONENTS),"component coverage")
    require(all(t.source.base.finite(x) for x in o["components"].values()),"finite components")
    require(all(t.source.base.finite(o[k]) and abs(o[k])<=1 for k in ("coherenceDelta","rawDelta","factorDelta")),"score deltas")
    require(o["localityDelta"] is None or t.source.base.finite(o["localityDelta"]) and abs(o["localityDelta"])<=2,"locality delta")
    require(abs(math.fsum(o["components"].values())-o["coherenceDelta"])<=1e-12,"score reconstruction")
    require(abs(math.fsum(o["components"][k] for k in COMPONENTS[:5])-o["rawDelta"])<=1e-12,"raw reconstruction")
    if o["nativeReferenceSha256"]==o["nativeCandidateSha256"]:
        require(all(x==0 for x in o["components"].values()) and all(o[k]==0 for k in ("coherenceDelta","rawDelta","factorDelta")) and o["localityDelta"] in (None,0),"identical text drift")

def summarize(rows):
    result={}
    for w in WIDTHS:
        def values(r,p,k):
            xs=[o["components"][k] if k in COMPONENTS else o[k] for o in r["panels"][p] if o["width"]==w]
            return [x for x in xs if x is not None]
        def stats(a,b,k):
            av=[values(r,a,k) for r in rows]
            bv=[values(r,b,k) for r in rows]
            rs=[r for r,x,y in zip(rows,av,bv) if x and y]
            def get(p):
                return lambda r:mean(values(r,p,k))
            oa=[v for xs in av for v in xs]
            ob=[v for xs in bv for v in xs]
            return dict(candidates=len(rs),observationsA=len(oa),observationsB=len(ob),meanA=mean(oa),meanB=mean(ob),
                rmsA=math.sqrt(mean(v*v for v in oa)) if oa else None,
                rmsB=math.sqrt(mean(v*v for v in ob)) if ob else None,
                **t.association(rs,get(a),get(b)))
        result[str(w)]={k:dict(replay=stats(*PANELS[:2],k),fresh=stats(*PANELS[2:],k)) for k in METRICS}
    return result

def audit(transfer_path,receipt_path,report_path,ledger):
    src=ledger["source"]
    old,_=read(transfer_path,src["transferReportSha256"])
    receipt,_=read(receipt_path,src["transferAuditReceiptSha256"])
    report,digest=read(report_path,src["reportSha256"])
    require(report["schema"]==DOMAIN and old["schema"]==t.DOMAIN,"protocol")
    require(receipt["schema"]=="BFL-exposure-coherence-transfer-independent-audit/1","receipt schema")
    require(report["sourceReportSha256"]==old["sourceReportSha256"]==receipt["sourceReportSha256"]==src["sourceReportSha256"],"source identity")
    require(report["transferReportSha256"]==receipt["reportSha256"]==src["transferReportSha256"] and report["transferAuditReceiptSha256"]==src["transferAuditReceiptSha256"],"transfer binding")
    require(receipt["counts"]==old["counts"] and receipt["fixtureSha256"]==old["fixtureSha256"],"source counts/fixtures")
    equal(receipt["summary"],old["summary"],"source summary")
    weight_groups(report["weights"])
    require(report["weightSha256"]==ledger["weightSha256"] and len(report["weights"])==ledger["weightCount"],"weight receipt")
    seen=set()
    for p in PANELS:
        xs=fixture_panel(p)
        require(len(set(xs))==128 and not seen.intersection(xs),"fixture disjointness")
        seen.update(xs)
        h=t.source.story.fixture_digest(xs)
        require(h==report["fixtureSha256"][p]==ledger["fixtureSha256"][p],"panel receipt")
        if p in PANELS[:2]:
            require(h==old["fixtureSha256"][p],"replay panel")
    require(set(report["fixtureSha256"])==set(PANELS) and len(seen)==512,"fixture coverage")
    rows=report["rows"]
    require(len(rows)==len(old["rows"])==old["counts"]["distinctSeedGenomes"],"candidate coverage")
    baseline={p:{} for p in PANELS}
    same={}
    for r,o in zip(rows,old["rows"]):
        require({k:v for k,v in r.items() if k!="panels"}=={k:v for k,v in o.items() if k!="fresh"},"candidate identity")
        require(set(r["panels"])==set(PANELS),"panel coverage")
        for p in PANELS:
            obs=r["panels"][p]
            require(len(obs)==128,"panel size")
            for i,x in enumerate(obs):
                check_observation(x,WIDTHS[i//64],i%64,baseline[p])
                if p in PANELS[:2]:
                    prev=o["fresh"][p]["obs"][i]
                    require({k:x[k] for k in prev}==prev,"exact historical replay")
            require(same.setdefault((r["id"],p),obs)==obs,"same genome drift")
    counts=dict(candidates=len(rows),replayFixtures=256,newFixtures=256,replayedPairs=len(rows)*256,newPairs=len(rows)*256)
    require(counts==report["counts"]==ledger["counts"],"counts")
    summary=summarize(rows)
    equal(summary,report["summary"],"summary")
    equal(summary,ledger["summary"],"publication summary")
    return dict(schema="BFL-coherence-feature-decomposition-independent-audit/1",reportSha256=digest,counts=counts,summary=summary,
        limitations="Recorded arithmetic, pinned receipt and replay integrity; no encoder, training or scorer replay. Full historical fixture enumeration is performed by the source runner, not this audit.")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("transfer","receipt","report","ledger","output"):
        p.add_argument(k,type=Path)
    a=p.parse_args()
    ledger,_=read(a.ledger)
    require(ledger["schema"]=="BFL-coherence-feature-decomposition-publication/1","ledger")
    r=audit(a.transfer,a.receipt,a.report,ledger)
    with a.output.open("x") as f:
        json.dump(r,f,indent=2,allow_nan=False)
        f.write("\n")
    print(json.dumps(r["counts"],indent=2))
if __name__=="__main__":
    main()
