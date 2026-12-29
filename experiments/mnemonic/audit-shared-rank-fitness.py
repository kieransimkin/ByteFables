"""Independent raw-observation audit for the shared-rank fitness diagnostic.

No native encoder or scorer is called. Verifies receipts and statistical arithmetic,
not the rank inverses or semantic values themselves.
"""
import argparse
import importlib.util
import json
from pathlib import Path
from statistics import mean

spec = importlib.util.spec_from_file_location("pool_audit", Path(__file__).with_name("audit-full-pool-transfer.py"))
pool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pool)
require, digest, read_json, hex64, numeric, equal, corr = (
    pool.require, pool.digest, pool.read_json, pool.hex64, pool.numeric, pool.equal, pool.corr)
DOMAIN = "BFL-shared-rank-fitness/1"
SOURCE_SHA = pool.SOURCE_SHA
SEEDS = pool.SEEDS
PANELS = ("development", "assessment")
WIDTHS = (32, 33)
N = 32
MODES = ("native", "shared")


def unit(x):
    return numeric(x) and 0 <= x <= 1


def fixture_receipts():
    seen, fixtures, tags = set(), {}, {}
    for panel in PANELS:
        xs = []
        for w in WIDTHS:
            for i in range(N):
                k = f"{DOMAIN}:{panel}:{w}:{i}"
                x = (digest(k.encode()) + digest((k + ":extra").encode()))[:2*w]
                require(x not in seen, "duplicate fixture")
                seen.add(x)
                xs.append(x)
        ts = [digest(f"{DOMAIN}:tag:{x}".encode())[:8] for x in xs]
        fixtures[panel] = digest(json.dumps(xs, separators=(",", ":")).encode())
        tags[panel] = digest(json.dumps(ts, separators=(",", ":")).encode())
    require(len(seen) == 128, "fixture count")
    return fixtures, tags


def validate_observation(row, width, index):
    require(type(row["width"]) is int and row["width"] == width, "fixture width")
    require(type(row["index"]) is int and row["index"] == index, "fixture index")
    for mode in MODES:
        a, b, d = (row[mode+k] for k in ("Reference","Candidate","Distance"))
        ha, hb = (row[mode+k] for k in ("ReferenceSha256","CandidateSha256"))
        require(unit(a) and unit(b) and unit(d), "score or distance range")
        require(hex64(ha) and hex64(hb), "invalid story digest")
        require((d == 0) == (ha == hb), "distance/hash equality mismatch")
        # Word-token edit distances must lie on the exact-length lattice.
        words = 23 if width == 32 else 24
        require(abs(d*words-round(d*words)) <= 1e-12, "nonintegral token distance")
        # Identical text under distinct grammars need not have identical score.
        # Do not impose that equality here: this is not the context experiment.


def summarize(rows):
    require(len(rows) == N, "stratum size")
    w = rows[0]["width"]
    require(w in WIDTHS, "invalid width")
    for i,r in enumerate(rows):
        validate_observation(r,w,i)
    ds = {k:[r[k+"Candidate"]-r[k+"Reference"] for r in rows] for k in MODES}
    means = {k:mean(v) for k,v in ds.items()}
    variances = {k:sum((x-means[k])**2 for x in v)/(N-1) for k,v in ds.items()}
    nv,sv = variances["native"],variances["shared"]
    return dict(n=N,nativeMean=means["native"],sharedMean=means["shared"],
                nativeVariance=nv,sharedVariance=sv,varianceRatio=sv/nv if nv>0 else None,
                nativeDistance=mean(r["nativeDistance"] for r in rows),
                sharedDistance=mean(r["sharedDistance"] for r in rows),
                nativePositive=sum(x>0 for x in ds["native"]),sharedPositive=sum(x>0 for x in ds["shared"]),
                sharedUnchanged=sum(r["sharedDistance"]==0 for r in rows))


def group(rows):
    nv = mean(r["nativeVariance"] for r in rows)
    sv = mean(r["sharedVariance"] for r in rows)
    return dict(nativeMean=mean(r["nativeMean"] for r in rows),
                sharedMean=mean(r["sharedMean"] for r in rows),
                meanNativeVariance=nv,meanSharedVariance=sv,
                pooledVarianceRatio=sv/nv if nv>0 else None,
                nativeDistance=mean(r["nativeDistance"] for r in rows),
                sharedDistance=mean(r["sharedDistance"] for r in rows),
                sharedUnchanged=sum(r["sharedUnchanged"] for r in rows),
                observations=len(rows)*N)


def summarize_pool(rows):
    out = {}
    for w in map(str, WIDTHS):
        d,a = ([r["byPanel"][panel][w] for r in rows] for panel in PANELS)
        dn,ds = ([r[k] for r in d] for k in ("nativeMean","sharedMean"))
        an,ass = ([r[k] for r in a] for k in ("nativeMean","sharedMean"))
        out[w] = dict(candidates=len(rows),development=group(d),assessment=group(a),
                      nativeDevelopmentToNativeAssessment=corr(dn,an),
                      sharedDevelopmentToNativeAssessment=corr(ds,an),
                      sharedDevelopmentToSharedAssessment=corr(ds,ass),
                      localToNativeAssessment=corr([r["localGain"] for r in rows],an),
                      sharedNativeAssessmentMeanGap=mean(x-y for x,y in zip(ass,an)))
    return out


def audit(source, artifact, expected):
    require(hex64(expected), "independently obtained report digest required")
    original,_ = read_json(source/"report.json", SOURCE_SHA)
    report,sha = read_json(artifact/"report.json", expected)
    require({p.name for p in artifact.iterdir()} == {"report.json","shards"}, "artifact membership")
    require([r["seed"] for r in original["runs"]] == SEEDS, "source seed coverage")
    require({p.name for p in (artifact/"shards").iterdir()} == {f"seed-{s}.json" for s in SEEDS}, "shard membership")
    fixtures,tags = fixture_receipts()
    files,baseline,rows = {},{},[]
    for run in original["runs"]:
        seed = run["seed"]
        name = f"seed-{seed}.json"
        lock,_ = read_json(source/f"proposals-{seed}.json", run["lockSha256"])
        shard,files[name] = read_json(artifact/"shards"/name)
        require(lock["seed"] == shard["seed"] == seed, "seed identity")
        require(shard["schema"] == DOMAIN and shard["sourceReportSha256"] == SOURCE_SHA, "shard source")
        require(shard["referenceId"] == original["source"]["referenceId"], "reference identity")
        require(shard["fixtureSha256"] == fixtures and shard["tagSha256"] == tags, "fixture/tag digest")
        candidates = {}
        for slot in lock["pool"]:
            if slot["status"] == "qualified":
                candidates.setdefault(slot["id"],slot)
        require([c["id"] for c in shard["candidates"]] == list(candidates), "candidate coverage/order")
        for c in shard["candidates"]:
            ident = c["id"]
            require(hex64(ident) and ident != shard["referenceId"], "candidate identity")
            require(numeric(c["localGain"]) and c["localGain"] == candidates[ident]["localGain"], "local gain")
            require(set(c["panels"]) == set(PANELS), "panel membership")
            by_panel = {}
            for panel in PANELS:
                obs = c["panels"][panel]
                require(len(obs) == 2*N, "observation count")
                for i,r in enumerate(obs):
                    validate_observation(r,WIDTHS[i//N],i%N)
                    key = panel,i
                    b = tuple(r[k] for k in ("nativeReference","sharedReference","nativeReferenceSha256","sharedReferenceSha256"))
                    require(baseline.setdefault(key,b) == b, "reference drift")
                by_panel[panel] = {str(w):summarize(obs[j*N:(j+1)*N]) for j,w in enumerate(WIDTHS)}
            equal(by_panel,c["byPanel"],f"candidate {seed}/{ident}")
            rows.append(dict(seed=seed,id=ident,localGain=c["localGain"],byPanel=by_panel))
    require(len(rows) == 127 and len(baseline) == 128, "denominators")
    counts = dict(candidates=127,uniqueFixtures=128,candidatePayloadPairs=16256)
    by_width = summarize_pool(rows)
    require(set(report) == {"schema","sourceReportSha256","fixtureSha256","tagSha256","files","counts","byWidth","rows","limitations"}, "report schema")
    require(report["schema"] == DOMAIN and report["sourceReportSha256"] == SOURCE_SHA, "report source")
    require(report["fixtureSha256"] == fixtures and report["tagSha256"] == tags and report["files"] == files, "report receipts")
    equal(counts,report["counts"]); equal(rows,report["rows"]); equal(by_width,report["byWidth"])
    return dict(schema="BFL-shared-rank-independent-audit/1",reportSha256=sha,
                sourceReportSha256=SOURCE_SHA,fixtureSha256=fixtures,tagSha256=tags,files=files,counts=counts,byWidth=by_width,
                limitations="Independent recorded-score coverage and arithmetic verification; no native encoding, rank or scoring replay.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("artifact",type=Path)
    parser.add_argument("report_sha256")
    parser.add_argument("output",type=Path)
    args = parser.parse_args()
    result = audit(args.source,args.artifact,args.report_sha256)
    with args.output.open("x") as f:
        json.dump(result,f,indent=2,allow_nan=False)
        f.write("\n")
    print(json.dumps(result["byWidth"],indent=2))


if __name__ == "__main__":
    main()
