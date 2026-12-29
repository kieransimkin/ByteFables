"""Independent standard-library audit of locked full-pool transfer artifacts.

Recomputes the published ledger from raw scores, not the JS aggregator.
Does not rerun native encode/decode or claim independent validation of scoring.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
from statistics import mean

DOMAIN = "BFL-full-pool-transfer/1"
SEEDS = list(range(0x4D464501, 0x4D464509))
PANELS = ("fresh-a", "fresh-b")
WIDTHS = (32, 33)
GOALS = ("coherent", "recallDistinctiveness", "semanticDistinctiveness")
N = 32
SOURCE_SHA = "b35fb7439c7e9e511a3971f43b21a036d2b7122af9e687db3ae7cd3bdb9013a1"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def read_json(path, expected=None):
    raw = path.read_bytes()
    sha = digest(raw)
    if expected is not None:
        require(sha == expected, f"digest mismatch: {path}")
    return json.loads(raw), sha


def hex64(x):
    return isinstance(x, str) and len(x) == 64 and all(c in "0123456789abcdef" for c in x)


def numeric(x):
    return type(x) in (int, float) and math.isfinite(x)


def equal(a, b, path="report"):
    if numeric(a) and numeric(b):
        require(abs(a - b) <= 1e-12, f"{path}: {a!r} != {b!r}")
    elif isinstance(a, dict):
        require(isinstance(b, dict) and a.keys() == b.keys(), f"{path}: keys differ")
        for k in a:
            equal(a[k], b[k], f"{path}.{k}")
    elif isinstance(a, list):
        require(isinstance(b, list) and len(a) == len(b), f"{path}: array length differs")
        for i, (x, y) in enumerate(zip(a, b)):
            equal(x, y, f"{path}[{i}]")
    else:
        require(type(a) is type(b) and a == b, f"{path}: {a!r} != {b!r}")


def fixture_hashes():
    seen = set()
    out = {}
    for p in PANELS:
        xs = []
        for w in WIDTHS:
            for i in range(N):
                k = f"{DOMAIN}:{p}:{w}:{i}"
                x = (digest(k.encode()) + digest((k + ":extra").encode()))[:2*w]
                require(x not in seen, "duplicate fresh fixture")
                seen.add(x)
                xs.append(x)
        out[p] = digest(json.dumps(xs, separators=(",", ":")).encode())
    require(len(seen) == 128, "fixture count")
    return out


def validate_panel(rows):
    require(len(rows) == 2*N, "panel observation count")
    for i, r in enumerate(rows):
        require(r["width"] == WIDTHS[i//N] and r["index"] == i % N, "fixture order")
        require(hex64(r["storySha256"]), "invalid story hash")
        scores = r["scores"]
        require(set(scores) == set(GOALS), "unexpected score keys")
        require(all(numeric(x) and 0 <= x <= 1 for x in scores.values()), "invalid score")


def panel_stats(base, rows, w):
    validate_panel(base)
    validate_panel(rows)
    start = WIDTHS.index(w)*N
    diffs = {k: [rows[i]["scores"][k] - base[i]["scores"][k]
                 for i in range(start, start+N)] for k in GOALS}
    delta = {k: mean(v) for k, v in diffs.items()}
    sem = diffs["semanticDistinctiveness"]
    variance = sum((x-delta["semanticDistinctiveness"])**2 for x in sem)/(N-1)
    return dict(delta=delta, semanticPairedSampleVariance=variance,
                semanticPairedStandardError=math.sqrt(variance/N),
                semanticPositive=sum(x > 0 for x in sem),
                semanticNegative=sum(x < 0 for x in sem))


def corr(x, y):
    require(len(x) == len(y), "correlation length")
    if len(x) < 2 or min(x) == max(x) or min(y) == max(y):
        return None
    a = [v-mean(x) for v in x]
    b = [v-mean(y) for v in y]
    return max(-1, min(1, sum(u*v for u,v in zip(a,b)) /
                       math.sqrt(sum(u*u for u in a)*sum(v*v for v in b))))


def sign(x):
    return (x > 0) - (x < 0)


def positive(xs):
    return all(x > 0 for x in xs)


def group_metrics(rows, i):
    local = [r["local"] for r in rows]
    a, b = ([r[k][i] for r in rows] for k in ("a", "b"))
    dev = [(x+y)/2 for x,y in zip(a,b)]
    fa, fb = ([r["fresh"][p][i]["delta"]["semanticDistinctiveness"] for r in rows] for p in (0,1))
    fresh = [(x+y)/2 for x,y in zip(fa,fb)]
    seeds = [r["seed"] for r in rows]
    def centered(xs):
        by_seed = {s: mean([x for x,k in zip(xs,seeds) if k == s]) for s in set(seeds)}
        return [x-by_seed[s] for x,s in zip(xs,seeds)]
    return dict(n=len(rows), localFreshCorrelation=corr(local,fresh),
                pooledDevelopmentFreshCorrelation=corr(dev,fresh),
                worstDevelopmentFreshCorrelation=corr([min(x,y) for x,y in zip(a,b)],fresh),
                withinSeedDevelopmentFreshCorrelation=corr(centered(dev),centered(fresh)),
                freshPanelCorrelation=corr(fa,fb),
                freshPanelSignAgreement=sum(sign(x)==sign(y) for x,y in zip(fa,fb)),
                freshPanelMeanAbsoluteGap=mean([abs(x-y) for x,y in zip(fa,fb)]),
                developmentMean=mean(dev), freshMean=mean(fresh),
                freshPositive=sum(x>0 for x in fresh),
                meanPairedSampleVariance=mean([p[i]["semanticPairedSampleVariance"] for r in rows for p in r["fresh"]]),
                meanPairedStandardError=mean([p[i]["semanticPairedStandardError"] for r in rows for p in r["fresh"]]))


def audit(source, artifact, expected):
    require(hex64(expected), "expected report digest required")
    original, _ = read_json(source/"report.json", SOURCE_SHA)
    report, sha = read_json(artifact/"report.json", expected)
    require(set(p.name for p in artifact.iterdir()) == {"report.json","shards"}, "artifact membership")
    require([r["seed"] for r in original["runs"]] == SEEDS, "source seed coverage")
    files, rows, baseline = {}, [], None
    expected_names = {f"seed-{s}.json" for s in SEEDS}
    require({p.name for p in (artifact/"shards").iterdir()} == expected_names, "shard membership")
    fixtures = fixture_hashes()
    for run in original["runs"]:
        seed = run["seed"]
        name = f"seed-{seed}.json"
        lock, _ = read_json(source/f"proposals-{seed}.json", run["lockSha256"])
        shard, files[name] = read_json(artifact/"shards"/name)
        require(lock["seed"] == shard["seed"] == seed, "seed mismatch")
        require(shard["schema"] == DOMAIN and shard["sourceReportSha256"] == SOURCE_SHA, "source mismatch")
        require(shard["referenceId"] == original["source"]["referenceId"], "reference mismatch")
        require(shard["fixtureSha256"] == fixtures, "fixture digest mismatch")
        require(set(shard["baseline"]) == set(PANELS), "reference panels")
        if baseline is None:
            baseline = shard["baseline"]
        require(shard["baseline"] == baseline, "reference scores differ between shards")
        groups = {}
        for slot in lock["pool"]:
            if slot["status"] == "qualified":
                groups.setdefault(slot["id"], []).append(slot)
        selected = {a["id"] for a in run["attempts"] if a["status"] == "qualified" and a["index"] != -1}
        require(selected <= groups.keys(), "selected candidate missing from pool")
        require([c["id"] for c in shard["candidates"]] == list(groups), "candidate coverage/order")
        for c in shard["candidates"]:
            ident = c["id"]
            require(hex64(ident) and ident != shard["referenceId"], "invalid candidate id")
            slots = groups[ident]
            def dev(slot, p):
                return [slot["development"]["panels"][p]["semanticDelta"][str(w)] for w in WIDTHS]
            a,b = dev(slots[0],"development-a"),dev(slots[0],"development-b")
            require(all(dev(s,"development-a")==a and dev(s,"development-b")==b for s in slots), "duplicate score mismatch")
            require(set(c["panels"]) == set(PANELS), "candidate panels")
            fresh = [[panel_stats(baseline[p],c["panels"][p],w) for w in WIDTHS] for p in PANELS]
            rows.append(dict(seed=seed,id=ident,a=a,b=b,local=slots[0]["localGain"],
                             meanLocal=mean([s["localGain"] for s in slots]),
                             previouslyAssessed=ident in selected,fresh=fresh))
    groups = dict(all=rows, previouslyAssessed=[r for r in rows if r["previouslyAssessed"]],
                  previouslyUnassessed=[r for r in rows if not r["previouslyAssessed"]])
    require([len(v) for v in groups.values()] == [127,19,108], "candidate denominators")
    def fresh_values(r):
        return [w["delta"]["semanticDistinctiveness"] for p in r["fresh"] for w in p]
    counts = dict(seeds=8,candidates=127,previouslyAssessed=19,previouslyUnassessed=108,
                  candidateObservations=16256,uniqueFixtures=128,referenceObservations=128,
                  allFourDevelopmentPositive=sum(positive(r["a"]+r["b"]) for r in rows),
                  allFourFreshPositive=sum(positive(fresh_values(r)) for r in rows),
                  allFourDevelopmentAndFreshPositive=sum(positive(r["a"]+r["b"]+fresh_values(r)) for r in rows))
    metrics = {k:{str(w):group_metrics(rs,i) for i,w in enumerate(WIDTHS)} for k,rs in groups.items()}
    require(set(report) == {"schema","sourceReportSha256","fixtureSha256","counts","groups","rows","limitations","files"}, "report membership")
    require(report["schema"] == DOMAIN and report["sourceReportSha256"] == SOURCE_SHA, "report source")
    require(report["fixtureSha256"] == fixtures and report["files"] == files, "report file digests")
    equal(counts,report["counts"],"counts")
    equal(rows,report["rows"],"rows")
    equal(metrics,report["groups"],"groups")
    return dict(schema="BFL-full-pool-independent-audit/1",reportSha256=sha,sourceReportSha256=SOURCE_SHA,
                counts=counts,files=files,groups=metrics,
                limitations="Independent raw-score arithmetic, coverage and receipt verification only; not native scoring replay.")


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("artifact",type=Path)
    parser.add_argument("report_sha256")
    parser.add_argument("output",type=Path)
    a=parser.parse_args()
    result=audit(a.source,a.artifact,a.report_sha256)
    with a.output.open("x") as f:
        json.dump(result,f,indent=2,allow_nan=False)
        f.write("\n")
    print(json.dumps(result["counts"],indent=2))


if __name__=="__main__":
    main()
