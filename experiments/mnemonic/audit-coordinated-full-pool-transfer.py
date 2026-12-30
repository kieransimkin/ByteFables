"""Independent full-pool transfer audit: source locks, observations and correlations.

The source structural audit receipt is bound to the pinned source report.
This verifier does not replay native encoding, scoring or source qualification.
"""
import argparse
import importlib.util
import json
import math
from pathlib import Path

spec = importlib.util.spec_from_file_location("story_audit", Path(__file__).with_name("audit-coordinated-story-selection.py"))
source = importlib.util.module_from_spec(spec)
spec.loader.exec_module(source)
require, equal, read, sha, mean = source.require, source.equal, source.read, source.sha, source.mean
DOMAIN = "BFL-coordinated-full-pool-transfer/1"
PANELS = ("fresh-a", "fresh-b")
N = 32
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
        if lock["status"] == "unavailable":
            continue
        require(lock["status"] == "proposed", "lock status")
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
            r = dict(seed=lock["seed"], strength=lock["strength"], id=p["id"],
                     index=p["index"], slots=[p["index"]], localGain=p["localGain"],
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
        groups.setdefault((r["seed"],r["strength"]), []).append(get(r))
    out = []
    for g in groups.values():
        avg = mean(g)
        out.extend(v-avg for v in g)
    return out


def association(rows, a, b):
    return dict(pooled=corr([a(r) for r in rows], [b(r) for r in rows]),
                withinPool=corr(center(rows,a), center(rows,b)))


def summarize(rows):
    result = {}
    for strength in source.STRENGTHS:
        for group in ("all","selected","unselected"):
            rs = [r for r in rows if r["strength"]==strength and
                  (group=="all" or r["selected"]==(group=="selected"))]
            by_width = {}
            for w in WIDTHS:
                w = str(w)
                def fresh(r,key):
                    return mean(r["fresh"][p]["byWidth"][w][key] for p in PANELS)
                native = lambda r: fresh(r,"nativeDelta")
                shared = lambda r: fresh(r,"sharedDelta")
                dn = lambda r: r["development"][w]["nativeDelta"]
                ds = lambda r: r["development"][w]["sharedDelta"]
                local = lambda r: r["localGain"]
                def agreement(key):
                    return association(rs,lambda r:r["fresh"][PANELS[0]]["byWidth"][w][key],
                                          lambda r:r["fresh"][PANELS[1]]["byWidth"][w][key])
                by_width[w] = dict(nativeMean=mean(native(r) for r in rs),
                    sharedMean=mean(shared(r) for r in rs),
                    nativePositive=sum(native(r)>0 for r in rs),
                    sharedHitFraction=mean(fresh(r,"sharedHit") for r in rs),
                    nativeDistance=mean(fresh(r,"nativeDistance") for r in rs),
                    localToFreshNative=association(rs,local,native),
                    nativeDevelopmentToFreshNative=association(rs,dn,native),
                    sharedDevelopmentToFreshNative=association(rs,ds,native),
                    sharedDevelopmentToFreshShared=association(rs,ds,shared),
                    freshNativePanelAgreement=agreement("nativeDelta"),
                    freshSharedPanelAgreement=agreement("sharedDelta"))
            result[f"{strength}:{group}"] = dict(candidates=len(rs),slots=sum(len(r["slots"]) for r in rs),
                pools=len({(r["seed"],r["strength"]) for r in rs}),byWidth=by_width)
    return result


def audit(source_dir, transfer_dir, source_sha, transfer_sha):
    require(source.base.hex64(source_sha) and source.base.hex64(transfer_sha), "independent SHA-256 digests required")
    original,_ = read(source_dir/"report.json",source_sha)
    report,_ = read(transfer_dir/"report.json",transfer_sha)
    receipt,receipt_sha = read(transfer_dir/"audit.json")
    require({p.name for p in transfer_dir.iterdir()}=={"report.json","audit.json"}, "transfer artifact membership")
    require(original["schema"]==source.DOMAIN and original["seeds"]==source.SEEDS and
            original["strengths"]==source.STRENGTHS and original["arms"]==source.ARMS, "source protocol")
    require(report["schema"]==DOMAIN and report["sourceReportSha256"]==source_sha and
            report["referenceId"]==original["referenceId"],"source identity")
    require(receipt["schema"]=="BFL-coordinated-story-selection-independent-audit/1" and
            receipt["reportSha256"]==source_sha and report["auditReceiptSha256"]==receipt_sha, "source audit binding")
    require(receipt["files"]==original["files"],"source member receipt")
    equal(receipt["summary"],original["summary"],"source summary receipt")
    locks=[]
    seen=set()
    for seed in source.SEEDS:
        name=f"seed-{seed}/lock.json"
        l,_=read(source_dir/"shards"/name,original["files"][name])
        require([r["strength"] for r in l]==source.STRENGTHS and all(r["seed"]==seed for r in l),"source lock order")
        locks.extend(l)
        for split,n in (("gate",8),("development",source.DEV),("assessment",source.ASSESS)):
            xs=source.fixtures(seed,split,n)
            require(len(set(xs))==len(xs) and not seen.intersection(xs),"source fixture overlap")
            seen.update(xs)
    require(len(seen)==1664,"source fixture count")
    panel_hashes={}
    for panel in PANELS:
        xs=fixtures(panel)
        require(len(set(xs))==len(xs) and not seen.intersection(xs),"fresh fixture overlap")
        seen.update(xs)
        panel_hashes[panel]=source.fixture_digest(xs)
    require(len(seen)==1792 and report["fixtureSha256"]==panel_hashes,"fresh fixture receipts")
    candidates=collect(locks)
    rows=report["rows"]
    require(len(candidates)==len(rows)<=64,"candidate coverage")
    require(sum(len(r["slots"]) for r in candidates)==receipt["counts"]["qualified"],"qualified slots")
    baseline={p:{} for p in PANELS}
    same_genome={}
    for expected,row in zip(candidates,rows):
        require({k:v for k,v in row.items() if k!="fresh"}==expected,"candidate identity, slot or development mismatch")
        require(set(row["fresh"])==set(PANELS),"panel coverage")
        for panel in PANELS:
            r=row["fresh"][panel]
            require(set(r)=={"obs","byWidth"},"panel schema")
            equal(source.summarize_observations(r["obs"],N,baseline[panel]),r["byWidth"],"panel means")
            # A globally common panel must yield identical evidence for identical genomes.
            key=(row["id"],panel)
            require(same_genome.setdefault(key,r)==r,"same-genome fresh observations drift")
    counts=dict(qualifiedSlots=receipt["counts"]["qualified"],distinctSeedStrengthGenomes=len(rows),
                previouslySelected=sum(r["selected"] for r in rows),previouslyUnselected=sum(not r["selected"] for r in rows),
                uniqueFixtures=128,candidatePayloadPairs=len(rows)*128)
    require(counts==report["counts"],"recorded counts")
    summary=summarize(rows)
    equal(summary,report["summary"],"all/selected/unselected summaries")
    return dict(schema="BFL-coordinated-full-pool-independent-audit/1",sourceReportSha256=source_sha,
                reportSha256=transfer_sha,sourceAuditReceiptSha256=receipt_sha,fixtureSha256=panel_hashes,
                counts=counts,summary=summary,
                limitations="Checks source lock and receipt binding, fresh panel identities, observation integrity and recorded arithmetic. No source structural, encoder or scoring replay; no independent sampling inference.")


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("source",type=Path)
    p.add_argument("transfer",type=Path)
    p.add_argument("source_sha256")
    p.add_argument("transfer_sha256")
    p.add_argument("output",type=Path)
    args=p.parse_args()
    result=audit(args.source,args.transfer,args.source_sha256,args.transfer_sha256)
    with args.output.open("x") as f:
        json.dump(result,f,indent=2,allow_nan=False)
        f.write("\n")
    print(json.dumps(result["counts"],indent=2))


if __name__=="__main__":
    main()
