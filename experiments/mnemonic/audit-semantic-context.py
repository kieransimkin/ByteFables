"""Independently verify semantic-context cross-score arithmetic and coverage.

No native scorer invocation: audit of recorded observations, not native replay.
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
DOMAIN = "BFL-semantic-context-decomposition/1"
SOURCE_SHA = pool.SOURCE_SHA
SEEDS = pool.SEEDS
PANELS = ("context-a", "context-b")
WIDTHS = (32, 33)
N = 16
SCORE_KEYS = {"semanticDistinctiveness", "semanticTokenCoverage", "completeSlotCoverage",
              "alternativeCoverage", "meanNearestSimilarity", "highSimilarityFraction",
              "fixedSlotFraction", "unparsedFraction"}
COMMON_KEYS = ("commonNativeDelta", "textEffect", "grammarEffect", "interaction",
               "meanAbsoluteTextEffect", "meanAbsoluteGrammarEffect")
COUNT_KEYS = ("n", "commonSupport", "sameText", "referenceTextRejectedByCandidate",
              "candidateTextRejectedByReference")
ALL_KEYS = ("nativeDelta", "coherenceDelta", "meanAbsoluteNativeDelta")


def avg(xs):
    return mean(xs) if xs else None


def unit(x):
    return numeric(x) and 0 <= x <= 1


def fixture_hashes():
    seen, result = set(), {}
    for panel in PANELS:
        fixtures = []
        for w in WIDTHS:
            for i in range(N):
                k = f"{DOMAIN}:{panel}:{w}:{i}"
                x = (digest(k.encode()) + digest((k + ":extra").encode()))[:2*w]
                require(x not in seen, "duplicate fixture")
                fixtures.append(x)
                seen.add(x)
        result[panel] = digest(json.dumps(fixtures, separators=(",", ":")).encode())
    require(len(seen) == 64, "fixture count")
    return result


def decompose(row):
    for k in ("rr", "rc", "cr", "cc"):
        score = row[k]
        require(set(score) == SCORE_KEYS and all(unit(x) for x in score.values()), "score schema or range")
    require(row["rr"]["unparsedFraction"] == row["cc"]["unparsedFraction"] == 0, "native parse failure")
    require(type(row["sameText"]) is bool, "sameText flag")
    require(unit(row["coherenceReference"]) and unit(row["coherenceCandidate"]), "coherence range")
    if row["sameText"]:
        require(row["rr"] == row["cr"] and row["rc"] == row["cc"], "same-text scorer inconsistency")
        require(row["coherenceReference"] == row["coherenceCandidate"], "same-text coherence inconsistency")
    rr, rc, cr, cc = (row[k]["semanticDistinctiveness"] for k in ("rr","rc","cr","cc"))
    d = cc-rr
    if row["rc"]["unparsedFraction"] or row["cr"]["unparsedFraction"]:
        return d, None, None, None
    t = ((cr-rr)+(cc-rc))/2
    g = ((rc-rr)+(cc-cr))/2
    i = cc-rc-cr+rr
    require(abs(d-t-g) <= 1e-12, "decomposition identity")
    return d,t,g,i


def summarize_rows(rows):
    require(bool(rows), "empty observations")
    ds = [decompose(r) for r in rows]
    supported = [d for d in ds if d[1] is not None]
    return dict(n=len(rows), commonSupport=len(supported),
                referenceTextRejectedByCandidate=sum(r["rc"]["unparsedFraction"]>0 for r in rows),
                candidateTextRejectedByReference=sum(r["cr"]["unparsedFraction"]>0 for r in rows),
                sameText=sum(r["sameText"] for r in rows),
                nativeDelta=mean(d[0] for d in ds),
                commonNativeDelta=avg([d[0] for d in supported]),
                textEffect=avg([d[1] for d in supported]),
                grammarEffect=avg([d[2] for d in supported]),
                interaction=avg([d[3] for d in supported]),
                coherenceDelta=mean(r["coherenceCandidate"]-r["coherenceReference"] for r in rows),
                meanAbsoluteNativeDelta=mean(abs(d[0]) for d in ds),
                meanAbsoluteTextEffect=avg([abs(d[1]) for d in supported]),
                meanAbsoluteGrammarEffect=avg([abs(d[2]) for d in supported]))


def summarize_candidates(rows):
    out = {}
    for w in map(str, WIDTHS):
        strata = [r["byWidth"][w] for r in rows]
        supported = [r for r in rows if r["byWidth"][w]["commonSupport"]]
        count = {k:sum(s[k] for s in strata) for k in COUNT_KEYS}
        denom = count["commonSupport"]
        common = {k:(sum(r["byWidth"][w][k]*r["byWidth"][w]["commonSupport"] for r in supported)/denom
                     if denom else None) for k in COMMON_KEYS}
        out[w] = dict(candidates=len(rows), candidatesWithCommonSupport=len(supported), **count,
                      **{k:mean(s[k] for s in strata) for k in ALL_KEYS}, **common,
                      localNativeCorrelation=corr([r["localGain"] for r in rows],[s["nativeDelta"] for s in strata]),
                      localTextEffectCorrelation=corr([r["localGain"] for r in supported],
                                                      [r["byWidth"][w]["textEffect"] for r in supported]),
                      localGrammarEffectCorrelation=corr([r["localGain"] for r in supported],
                                                         [r["byWidth"][w]["grammarEffect"] for r in supported]))
    return out


def audit(source, artifact, expected):
    require(hex64(expected), "independent report digest required")
    original,_ = read_json(source/"report.json", SOURCE_SHA)
    report,sha = read_json(artifact/"report.json", expected)
    require({p.name for p in artifact.iterdir()} == {"report.json","shards"}, "artifact membership")
    require([r["seed"] for r in original["runs"]] == SEEDS, "source seed coverage")
    require({p.name for p in (artifact/"shards").iterdir()} == {f"seed-{s}.json" for s in SEEDS}, "shard membership")
    fixtures, files, baseline, rows = fixture_hashes(), {}, {}, []
    for run in original["runs"]:
        seed = run["seed"]
        name = f"seed-{seed}.json"
        lock,_ = read_json(source/f"proposals-{seed}.json", run["lockSha256"])
        shard,files[name] = read_json(artifact/"shards"/name)
        require(lock["seed"] == shard["seed"] == seed, "seed identity")
        require(shard["schema"] == DOMAIN and shard["sourceReportSha256"] == SOURCE_SHA, "shard source")
        require(shard["referenceId"] == original["source"]["referenceId"], "reference identity")
        require(shard["fixtureSha256"] == fixtures, "fixture digest")
        candidates = {}
        for slot in lock["pool"]:
            if slot["status"] == "qualified":
                candidates.setdefault(slot["id"], slot)
        require([c["id"] for c in shard["candidates"]] == list(candidates), "candidate coverage/order")
        for c in shard["candidates"]:
            ident = c["id"]
            require(hex64(ident) and ident != shard["referenceId"], "candidate identity")
            require(numeric(c["localGain"]) and c["localGain"] == candidates[ident]["localGain"], "local gain")
            require(set(c["panels"]) == set(PANELS), "panel membership")
            for panel in PANELS:
                obs = c["panels"][panel]
                require(len(obs) == 2*N, "observation count")
                for i,r in enumerate(obs):
                    require(r["width"] == WIDTHS[i//N] and r["index"] == i%N, "fixture order")
                    require(hex64(r["referenceStorySha256"]) and hex64(r["candidateStorySha256"]), "story hash")
                    require(r["sameText"] == (r["referenceStorySha256"] == r["candidateStorySha256"]), "text identity")
                    key = panel,i
                    b = (r["referenceStorySha256"],r["rr"],r["coherenceReference"])
                    require(baseline.setdefault(key,b) == b, "reference drift")
            by_width = {str(w):summarize_rows([r for panel in PANELS for r in c["panels"][panel] if r["width"] == w])
                        for w in WIDTHS}
            equal(by_width,c["byWidth"],f"candidate {seed}/{ident}")
            rows.append(dict(seed=seed,id=ident,localGain=c["localGain"],byWidth=by_width))
    require(len(rows) == 127 and len(baseline) == 64, "denominators")
    counts = dict(candidates=127,uniqueFixtures=64,candidateStoryPairs=8128)
    by_width = summarize_candidates(rows)
    require(set(report) == {"schema","sourceReportSha256","fixtureSha256","files","counts","byWidth","rows","limitations"}, "report schema")
    require(report["schema"] == DOMAIN and report["sourceReportSha256"] == SOURCE_SHA, "report source")
    require(report["fixtureSha256"] == fixtures and report["files"] == files, "report receipts")
    equal(counts,report["counts"]); equal(rows,report["rows"]); equal(by_width,report["byWidth"])
    return dict(schema="BFL-semantic-context-independent-audit/1",reportSha256=sha,
                sourceReportSha256=SOURCE_SHA,fixtureSha256=fixtures,files=files,counts=counts,byWidth=by_width,
                limitations="Independent recorded-score coverage and arithmetic verification; no native encoding or scoring replay.")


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
