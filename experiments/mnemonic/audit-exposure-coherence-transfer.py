"""Independent coherence transfer audit: source locks, panel observations and correlations.

The source structural audit receipt is bound to the pinned source report.
This verifier does not replay native encoding, scoring or source qualification.
"""
import argparse
import importlib.util
import json
import math
from pathlib import Path

spec = importlib.util.spec_from_file_location("story_audit", Path(__file__).with_name("audit-exposure-coherence-guard.py"))
source = importlib.util.module_from_spec(spec)
spec.loader.exec_module(source)
require, equal, read, sha, mean = source.require, source.equal, source.read, source.sha, source.mean
DOMAIN = "BFL-exposure-coherence-transfer/1"
PANELS = ("fresh-a", "fresh-b")
N = 64
PREFIXES = (8,16,32,64)
WIDTHS = source.WIDTHS


def fixtures(panel):
    require(panel in PANELS, "panel")
    xs = []
    for w in WIDTHS:
        for i in range(N):
            key = f"{DOMAIN}:{panel}:{w}:{i}"
            xs.append((sha(key.encode()) + sha((key+":extra").encode()))[:2*w])
    return xs


def collect(locks):
    rows = []
    for lock in locks:
        require([p["index"] for p in lock["pool"]]==list(range(4)),"pool order")
        groups = {}
        selected = {lock["pool"][i]["id"] for i in lock["choices"].values()
                    if type(i) is int and i >= 0}
        for p in lock["pool"]:
            if p["status"] != "qualified":
                continue
            if p["id"] in groups:
                r = groups[p["id"]]
                require(r["development"] == p["development"]["byWidth"], "duplicate development drift")
                r["slots"].append(p["index"])
                continue
            r = dict(seed=lock["seed"], id=p["id"], slots=[p["index"]],
                     development=p["development"]["byWidth"], selected=p["id"] in selected)
            groups[p["id"]] = r
            rows.append(r)
    return rows


def sum_lr(xs):
    total = 0.0
    for v in xs:
        total += v
    return total


def corr(x, y):
    require(len(x) == len(y), "correlation length")
    require(all(source.base.finite(v) for v in x+y), "correlation finite")
    if len(x) < 2 or all(v == x[0] for v in x) or all(v == y[0] for v in y):
        return None
    mx, my = mean(x), mean(y)
    a, b = [v-mx for v in x], [v-my for v in y]
    xx, yy = sum_lr(v*v for v in a), sum_lr(v*v for v in b)
    if not xx or not yy:
        return None
    return max(-1., min(1., sum_lr(v*w for v,w in zip(a,b))/math.sqrt(xx*yy)))


def center(rows, get):
    groups = {}
    for r in rows:
        groups.setdefault(r["seed"], []).append(get(r))
    out = []
    for g in groups.values():
        avg = mean(g)
        out.extend(v-avg for v in g)
    return out


def association(rows, a, b):
    return dict(pooled=corr([a(r) for r in rows], [b(r) for r in rows]),
                withinSeed=corr(center(rows,a), center(rows,b)))


def signs(rows,predict,actual):
    counts=dict(bothPass=0,predictedPassOnly=0,freshPassOnly=0,bothFail=0)
    for r in rows:
        p,a=predict(r),actual(r)
        key="bothPass" if p and a else "predictedPassOnly" if p else "freshPassOnly" if a else "bothFail"
        counts[key]+=1
    return counts


def prefix(row,panel,w,n):
    require(w in WIDTHS and n in PREFIXES,"prefix")
    j=WIDTHS.index(w)
    obs=row["fresh"][panel]["obs"][j*N:j*N+n]
    require(len(obs)==n and all(o["width"]==w and o["index"]==i for i,o in enumerate(obs)),"prefix order")
    return mean(o["coherenceDelta"] for o in obs)


def summarize(rows):
    result={}
    for group in ("all","selected","unselected"):
        rs=[r for r in rows if group=="all" or r["selected"]==(group=="selected")]
        old=lambda r,w:r["development"][str(w)]["coherenceDelta"]
        a=lambda r,w,n:prefix(r,PANELS[0],w,n)
        b=lambda r,w:prefix(r,PANELS[1],w,N)
        f=lambda r,w:mean([a(r,w,N),b(r,w)])
        by_width={}
        for w in WIDTHS:
            by_width[str(w)]=dict(
                developmentMean=mean(old(r,w) for r in rs),freshMean=mean(f(r,w) for r in rs),
                developmentToFresh=association(rs,lambda r:old(r,w),lambda r:f(r,w)),
                originalToPanelB=association(rs,lambda r:old(r,w),lambda r:b(r,w)),
                originalSigns=signs(rs,lambda r:old(r,w)>=0,lambda r:f(r,w)>=0),
                prefixToPanelB={str(n):dict(
                    **association(rs,lambda r:a(r,w,n),lambda r:b(r,w)),
                    signs=signs(rs,lambda r:a(r,w,n)>=0,lambda r:b(r,w)>=0)) for n in PREFIXES})
        result[group]=dict(candidates=len(rs),slots=sum(len(r["slots"]) for r in rs),
            seeds=len({r["seed"] for r in rs}),byWidth=by_width,
            jointOriginalSigns=signs(rs,lambda r:all(old(r,w)>=0 for w in WIDTHS),lambda r:all(f(r,w)>=0 for w in WIDTHS)),
            jointPrefixSigns={str(n):signs(rs,lambda r:all(a(r,w,n)>=0 for w in WIDTHS),lambda r:all(b(r,w)>=0 for w in WIDTHS)) for n in PREFIXES})
    return result


def audit(source_dir, transfer_dir, receipt_path, source_sha, transfer_sha):
    require(source.base.hex64(source_sha) and source.base.hex64(transfer_sha), "independent SHA-256 digests required")
    original,_ = read(source_dir/"report.json",source_sha)
    report,_ = read(transfer_dir/"report.json",transfer_sha)
    receipt,receipt_sha = read(receipt_path)
    require({p.name for p in transfer_dir.iterdir()}=={"report.json"}, "transfer artifact membership")
    require(original["schema"]==source.DOMAIN and original["seeds"]==source.SEEDS and original["arms"]==source.ARMS,"source protocol")
    require(report["schema"]==DOMAIN and report["sourceReportSha256"]==source_sha and
            report["referenceId"]==original["referenceId"],"source identity")
    require(receipt["schema"]=="BFL-exposure-coherence-independent-audit/1" and
            receipt["reportSha256"]==source_sha and report["auditReceiptSha256"]==receipt_sha, "source audit binding")
    require(receipt["files"]==original["files"],"source member receipt")
    equal(receipt["summary"],original["summary"],"source summary receipt")
    locks=[]
    seen=set()
    for seed in source.SEEDS:
        name=f"seed-{seed}/lock.json"
        l,_=read(source_dir/"shards"/name,original["files"][name])
        require(l["seed"]==seed and l["schema"]==source.DOMAIN and l["referenceId"]==original["referenceId"],"source lock identity")
        locks.append(l)
        for split,n in (("gate",8),("development",source.DEV),("assessment",source.ASSESS)):
            xs=source.fixtures(seed,split,n)
            require(len(set(xs))==len(xs) and not seen.intersection(xs),"source fixture overlap")
            seen.update(xs)
            if split!="gate":
                require(l[split+"FixtureSha256"]==source.story.fixture_digest(xs),"source panel receipt")
    require(len(seen)==1664,"source fixture count")
    panel_hashes={}
    for panel in PANELS:
        xs=fixtures(panel)
        require(len(set(xs))==len(xs) and not seen.intersection(xs),"fresh fixture overlap")
        seen.update(xs)
        panel_hashes[panel]=source.story.fixture_digest(xs)
    require(len(seen)==1920 and report["fixtureSha256"]==panel_hashes,"fresh fixture receipts")
    candidates=collect(locks)
    rows=report["rows"]
    require(len(candidates)==len(rows)<=32,"candidate coverage")
    require(sum(len(r["slots"]) for r in candidates)==receipt["counts"]["qualified"],"qualified slots")
    baseline={p:{} for p in PANELS}
    same_genome={}
    for expected,row in zip(candidates,rows):
        require({k:v for k,v in row.items() if k!="fresh"}==expected,"candidate identity, slot or development mismatch")
        require(set(row["fresh"])==set(PANELS),"panel coverage")
        for panel in PANELS:
            r=row["fresh"][panel]
            require(set(r)=={"obs","byWidth"},"panel schema")
            equal(source.coherence_summary(r["obs"],N,baseline[panel]),r["byWidth"],"panel means")
            # A globally common panel must yield identical evidence for identical genomes.
            key=(row["id"],panel)
            require(same_genome.setdefault(key,r)==r,"same-genome fresh observations drift")
    counts=dict(qualifiedSlots=receipt["counts"]["qualified"],distinctSeedGenomes=len(rows),
                previouslySelected=sum(r["selected"] for r in rows),previouslyUnselected=sum(not r["selected"] for r in rows),
                uniqueFixtures=256,candidatePayloadPairs=len(rows)*256)
    require(counts==report["counts"],"recorded counts")
    summary=summarize(rows)
    equal(summary,report["summary"],"all/selected/unselected summaries")
    return dict(schema="BFL-exposure-coherence-transfer-independent-audit/1",sourceReportSha256=source_sha,
                reportSha256=transfer_sha,sourceAuditReceiptSha256=receipt_sha,fixtureSha256=panel_hashes,
                counts=counts,summary=summary,
                limitations="Checks source lock and receipt binding, fresh panel identities, observation integrity and recorded arithmetic. No source structural, encoder or scoring replay; no independent sampling inference.")


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("source",type=Path)
    p.add_argument("transfer",type=Path)
    p.add_argument("receipt",type=Path)
    p.add_argument("source_sha256")
    p.add_argument("transfer_sha256")
    p.add_argument("output",type=Path)
    args=p.parse_args()
    result=audit(args.source,args.transfer,args.receipt,args.source_sha256,args.transfer_sha256)
    with args.output.open("x") as f:
        json.dump(result,f,indent=2,allow_nan=False)
        f.write("\n")
    print(json.dumps(result["counts"],indent=2))


if __name__=="__main__":
    main()
