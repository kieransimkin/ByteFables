"""Independent arithmetic/identity audit of the completed objective evolution pilot.

No native replay, no assessment of unselected genomes, no changed selection.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

DOMAIN = "BFL-glimmerfable-objective-evolution/1"
REPORT_SHA = "43ebf99d49e3b006fa465fe214c2a0284a90b9de79bc1110fe2faee31f201494"
SEEDS = (1296451841, 1296451842)
HEADS = ("coherent", "absurd", "diligent")
METRICS = (*HEADS, "recallDistinctiveness", "semanticDistinctiveness")
WIDTHS = ("32", "33")
DEV = ("development-a", "development-b")
HELD = ("assessment-a", "assessment-b")
COUNTS = {"gate": 2, **dict.fromkeys(DEV, 4), **dict.fromkeys(HELD, 8)}
CAPS = [{"size": s, "maxWords": w} for s,w in [(32,23),(33,24),(256,163),(264,168)]]
FLOORS = (0, .0025, .005, .01, .02, .025)


def need(ok, message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()


def read(path, expected=None):
    raw = path.read_bytes()
    need(expected is None or sha(raw) == expected, "Digest mismatch: " + path.name)
    return json.loads(raw)


def fixtures(seed, split):
    out = []
    for w in WIDTHS:
        for i in range(COUNTS[split]):
            key = f"{DOMAIN}:{seed}:{split}:{w}:{i}"
            out.append((sha(key.encode()) + sha((key + ":extra").encode()))[:2*int(w)])
    return out


def base_fixtures():
    return [x for n in (32,33,256,264) for x in ("00"*n,"ff"*n,bytes(i%256 for i in range(n)).hex())]


def fixture_digest(seed, split):
    return sha(canonical(fixtures(seed, split)))


def unit(x):
    return type(x) in (int, float) and math.isfinite(x) and 0 <= x <= 1


def close(x, y):
    return type(x) in (int, float) and math.isclose(x, y, abs_tol=1e-12, rel_tol=0)


def score_values(row, keys):
    need(set(row) == set(keys) and all(unit(v) for v in row.values()), "Invalid scores")


def development(row):
    d = row["development"]
    need(set(d) == set(DEV), "Development panels")
    for p in DEV:
        need(set(d[p]) == set(WIDTHS), "Development widths")
        for w in WIDTHS:
            score_values(d[p][w], HEADS)
    return d


def deltas(row, reference, goal):
    a,b = development(row),development(reference)
    return [a[p][w][goal] - b[p][w][goal] for p in DEV for w in WIDTHS]


def objective(row, reference, goal):
    ds = deltas(row, reference, goal)
    return {"eligible": min(deltas(row, reference, "coherent")) >= 0,
            "worst": min(ds), "mean": sum(ds)/4}


def select(rows, reference, goal):
    best = reference
    for row in rows:
        a,b = objective(row, reference, goal),objective(best, reference, goal)
        if a["eligible"] and (a["worst"],a["mean"]) > (b["worst"],b["mean"]):
            best = row
    return best


def check_gate(row, reference):
    c,v = row["certificate"],row["validation"]
    need(c["status"] == "construction-verified" and c["checksumBits"] == 32
         and c["scheme"] == reference["certificate"]["scheme"]
         and [{"size": s["size"], "maxWords": s["maxWords"]} for s in c["sizes"]] == CAPS
         and [s["capacity"] for s in c["sizes"]] == [s["capacity"] for s in reference["certificate"]["sizes"]],
         "Recorded construction gate")
    need(v["tests"] == 16 and type(v["mutations"]) is int and v["mutations"] > 0
         and v["mutationAccepts"] == 0, "Recorded finite gate")
    development(row)


def check_assessment(quality):
    need(set(quality) == set(HELD), "Assessment panels")
    for p in HELD:
        panel = quality[p]
        need(set(panel["means"]) == set(panel["rows"]) == set(WIDTHS), "Assessment widths")
        for w in WIDTHS:
            rows = panel["rows"][w]
            need(len(rows) == COUNTS[p], "Assessment count")
            score_values(panel["means"][w], METRICS)
            for r in rows:
                need(len(r["storySha256"]) == 64 and all(c in "0123456789abcdef" for c in r["storySha256"]),
                     "Story digest")
                score_values(r["scores"], METRICS)
            for k in METRICS:
                need(close(panel["means"][w][k],sum(r["scores"][k] for r in rows)/len(rows)),
                     "Assessment arithmetic")


def audit(directory):
    report = read(directory/"report.json", REPORT_SHA)
    need(report["schema"] == DOMAIN and report["config"] == {
         "seeds": list(SEEDS), "arms": list(HEADS), "generations": 2, "proposals": 2, "counts": COUNTS},
         "Pilot configuration")
    need(report["source"]["caps"] == CAPS and report["selectedModel"] is None
         and report["admittedSources"] == 0 and report["humanMemorabilityMeasured"] is False,
         "Scope")
    ref_id = report["source"]["referenceId"]
    need([r["seed"] for r in report["runs"]] == list(SEEDS), "Run coverage")
    fixtures_seen = set()
    expected_files = {"report.json"}
    checked_genomes = set()
    outcomes, candidates = [], []
    attempts = 0

    def genome(ident):
        need(len(ident) == 64 and all(c in "0123456789abcdef" for c in ident), "Genome ID")
        name = ident+".genome.json"
        expected_files.add(name)
        if ident not in checked_genomes:
            need(sha(canonical(read(directory/name))) == ident, "Canonical genome mismatch")
            checked_genomes.add(ident)

    for run in report["runs"]:
        seed = run["seed"]
        for split in COUNTS:
            for x in fixtures(seed,split):
                need(x not in fixtures_seen,"Duplicate pilot fixture")
                fixtures_seen.add(x)
        name = f"lock-{seed}.json"
        expected_files.add(name)
        lock = read(directory/name,run["lockSha256"])
        need(lock["schema"] == DOMAIN and lock["seed"] == seed,"Lock identity")
        need(lock["developmentFixtureSha256"] == {p:fixture_digest(seed,p) for p in DEV}
             and run["assessmentFixtureSha256"] == {p:fixture_digest(seed,p) for p in HELD},
             "Fixture commitments")
        need(lock["gateFixtureSha256"] == sha(canonical(base_fixtures()+fixtures(seed,"gate"))),
             "Gate fixture commitment")
        ref = lock["reference"]
        need(ref["id"] == ref_id and ref["status"] == "qualified","Reference identity")
        genome(ref_id)
        check_gate(ref,ref)
        need([a["goal"] for a in lock["arms"]] == [a["goal"] for a in run["arms"]] == list(HEADS),
             "Arm coverage")
        unique = {}
        check_assessment(run["baseline"])
        for arm,held in zip(lock["arms"],run["arms"]):
            goal = arm["goal"]
            incumbent = ref
            need([h["generation"] for h in arm["history"]] == [1,2],"Generation coverage")
            for h in arm["history"]:
                need(h["parentId"] == incumbent["id"] and [a["slot"] for a in h["attempts"]] == [0,1],
                     "Parent/slot coverage")
                eligible = [ref] + ([] if incumbent["id"] == ref_id else [incumbent])
                for a in h["attempts"]:
                    attempts += 1
                    receipt = a["proposal"]
                    expected_rng = int(sha(f'{DOMAIN}:{seed}:{h["generation"]}:{a["slot"]}:rng'.encode())[:8],16)
                    need(receipt["parentId"] == incumbent["id"] and receipt["rngSeed"] == expected_rng,
                         "Proposal receipt")
                    # This completed artifact contains only qualified proposals.
                    need(a["status"] == "qualified" and a["id"] != ref_id,"Unexpected pinned outcome")
                    check_gate(a,ref)
                    genome(a["id"])
                    if a["id"] in unique:
                        need(all(a[k] == unique[a["id"]][k] for k in ("development","certificate","validation")),
                             "Duplicate candidate evidence")
                    unique[a["id"]] = a
                    if a["id"] not in [r["id"] for r in eligible]:
                        eligible.append(a)
                incumbent = select(eligible,ref,goal)
                obj = objective(incumbent,ref,goal)
                need(h["selectedId"] == incumbent["id"] and h["objective"]["eligible"] == obj["eligible"]
                     and all(close(h["objective"][k],obj[k]) for k in ("worst","mean")),"Selection replay")
            need(arm["finalId"] == held["id"] == incumbent["id"] == ref_id and held["referenceRetained"] is True,
                 "Pinned final reference retention")
            check_assessment(held["quality"])
            need(held["quality"] == run["baseline"],"Retained reference assessment mismatch")
            need(all(held["delta"][p][w] == dict.fromkeys(METRICS,0) for p in HELD for w in WIDTHS),
                 "Reference delta")
            outcomes.append({"seed":seed,"goal":goal,"referenceRetained":True})
        for ident,row in unique.items():
            ds = {g:deltas(row,ref,g) for g in HEADS}
            candidates.append({"seed":seed,"id":ident,"delta":ds,
                               "worstCoherenceDelta":min(ds["coherent"])})
    need(len(fixtures_seen)==104 and attempts==24 and len(candidates)==8 and len(checked_genomes)==9,
         "Pinned denominators")
    need({p.name for p in directory.iterdir()} == expected_files,"Artifact membership")
    # Retrospective floor sensitivity on the observed reference-parent pool only.
    # The original robust objective and descendant histories are not rerun.
    sensitivity = [{"allowedCoherenceLoss": t,
                    "eligibleCandidates":sum(c["worstCoherenceDelta"] >= -t for c in candidates),
                    "positiveWorstAbsurd":sum(c["worstCoherenceDelta"] >= -t and min(c["delta"]["absurd"])>0 for c in candidates),
                    "positiveWorstDiligent":sum(c["worstCoherenceDelta"] >= -t and min(c["delta"]["diligent"])>0 for c in candidates)}
                   for t in FLOORS]
    return {"schema":"BFL-objective-evolution-audit/1","sourceReportSha256":REPORT_SHA,
            "proposalOpportunities":attempts,"distinctCandidates":len(candidates),
            "strictEligible":sum(c["worstCoherenceDelta"]>=0 for c in candidates),
            "referenceRetentions":len(outcomes),"uniquePilotFixtures":len(fixtures_seen),
            "candidates":candidates,"outcomes":outcomes,"retrospectiveFloorSensitivity":sensitivity,
            "nativeReplayPerformed":False,"unselectedHoldoutMeasured":False,"selectedModel":None}


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("directory",type=Path)
    print(json.dumps(audit(p.parse_args().directory),sort_keys=True,indent=2))
