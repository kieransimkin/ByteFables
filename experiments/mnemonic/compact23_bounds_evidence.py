"""Validate complete bounds-calibration artifacts, without executing artifact code."""
import argparse
import io
import json
import math
from pathlib import Path
import re
import zipfile

from compact23_mi_precision_evidence import canonical, close, digest, require, wilson

REPO = "kieransimkin/ByteFables"
SCENARIOS = ("mcar", "codec-dependent-mar", "outcome-dependent-mnar",
             "differential-outcome-mnar", "low-ability-attrition-mnar",
             "low-missingness", "complete-data")
METHODS = ("hoeffding", "kl", "mixture")
CONFIG = {
    ".github/workflows/mnemonic-compact23-recall-bounds.yml": {
        "model": "clipped-v1", "prefix": "compact23-all-assigned-bounds-",
        "filename": "bounds-calibration.json", "margins": [.05,.10,.15],
        "replications": 1000, "seeds": {48:20270101,96:21670101}},
    ".github/workflows/mnemonic-compact23-recall-bounds-exact.yml": {
        "model": "exact-additive-v1", "prefix": "compact23-exact-bounds-",
        "filename": "exact-bounds-calibration.json", "margins": [.10],
        "replications": 500, "seeds": {48:24070101,96:24670101}},
}
MAX_ZIP = 2_000_000
MAX_JSON = 4_000_000


def receipts(run, listing):
    cfg = CONFIG.get(run.get("path"))
    require(cfg is not None, "unexpected source workflow")
    require(run.get("status") == "completed" and run.get("conclusion") == "success", "source run not successful")
    require(run.get("head_repository", {}).get("full_name", "").lower() == REPO.lower(), "wrong repository")
    require(type(run.get("id")) is int and run["id"] > 0, "invalid run ID")
    require(re.fullmatch(r"[0-9a-f]{40}", run.get("head_sha", "")), "invalid source SHA")
    rows = listing["artifacts"]
    require(listing["total_count"] == len(rows) == 2, "expected exactly two artifacts")
    result = {}
    for r in rows:
        names = {cfg["prefix"]+str(c):c for c in cfg["seeds"]}
        c = names.get(r["name"])
        require(c is not None and c not in result, "unexpected or duplicate artifact name")
        require(type(r["id"]) is int and r["id"] > 0 and r["id"] not in [x["id"] for x in result.values()], "invalid artifact ID")
        require(r.get("expired") is False and r.get("workflow_run",{}).get("id") == run["id"], "expired or wrong-run artifact")
        require(type(r["size_in_bytes"]) is int and 0 < r["size_in_bytes"] <= MAX_ZIP, "invalid ZIP size")
        require(re.fullmatch(r"sha256:[0-9a-f]{64}", r.get("digest","")), "missing digest")
        result[c] = {k:r[k] for k in ("id","name","size_in_bytes","digest")}
    return cfg, result


def check_rate(r,n):
    e = r["events"]
    require(type(e) is int and 0 <= e <= n and r["replications"] == n, "invalid event counts")
    require(close(r["rate"], e/n), "incorrect rate")
    ci = r["monteCarlo95"]
    require(isinstance(ci,list) and len(ci)==2 and all(close(a,b) for a,b in zip(ci,wilson(e/n,n))), "incorrect Wilson interval")


def number(x,lo,hi):
    require(type(x) in (float,int) and math.isfinite(x) and lo-1e-9 <= x <= hi+1e-9, "numeric range violation")
    return x


def validate_report(report,c,cfg):
    exact = cfg["model"] == "exact-additive-v1"
    n = cfg["replications"]
    require(report["schema"] == "BFL-compact23-all-assigned-bounds-calibration/1" and
            report["status"] == "synthetic-exploratory-calibration", "unexpected report schema")
    s = report["settings"]
    # The first clipped run predates the explicit truthModel field.
    require(s.get("truthModel","clipped-v1") == cfg["model"] and s["cohortCounts"] == [c] and
            s["margins"] == cfg["margins"] and s["replications"] == n and s["seed"] == cfg["seeds"][c] and
            close(s["alpha"],.05) and close(s["baseRate"],.6) and s["scenarioIds"] == list(SCENARIOS), "settings mismatch")
    expected = {(m,s) for m in cfg["margins"] for s in SCENARIOS}
    seen = set()
    for row in report["results"]:
        key = (row["margin"],row["scenario"])
        require(key in expected and key not in seen and row["cohorts"] == c and row["plannedParticipants"] == c*8, "grid mismatch")
        seen.add(key)
        require([v["kind"] for v in row["conditions"]] == ["boundary","interior","no-loss"], "truth conditions mismatch")
        for v in row["conditions"]:
            target = {"boundary":-row["margin"],"interior":-row["margin"]/2,"no-loss":0}[v["kind"]]
            require(close(v["nominalDifference"],target), "nominal truth mismatch")
            if exact:
                require(close(v["exactPopulationDifference"],target), "exact truth mismatch")
            else:
                require("exactPopulationDifference" not in v, "clipped model claims exact truth")
            i = v["identificationInterval"]
            lo,hi = number(i["meanLower"],-1,1),number(i["meanUpper"],-1,1)
            require(hi>=lo-1e-9 and close(i["meanWidth"],hi-lo), "inconsistent identification interval")
            number(i["meanRealizedTruth"],lo,hi)
            number(i["meanFiniteExpectedContrast"],-1,1)
            check_rate(i["realizedTruthContainment"],n)
            require(i["realizedTruthContainment"]["events"]==n, "realized truth containment failure")
            if row["scenario"]=="complete-data":
                require(close(i["meanWidth"],0), "complete-data interval does not collapse")
            require(set(v["methods"])==set(METHODS), "method grid mismatch")
            for m in v["methods"].values():
                for field in ("declaration","coverageOfNominalGeneratingParameter","coverageOfFiniteCohortExpectedContrast"):
                    check_rate(m[field],n)
                bound=number(m["meanLowerConfidenceBound"],-1,lo)
                require(close(m["meanConfidencePenalty"],lo-bound), "inconsistent confidence penalty")
                if exact:
                    check_rate(m["coverageOfExactPopulationContrast"],n)
                    require(m["coverageOfExactPopulationContrast"]==m["coverageOfNominalGeneratingParameter"], "exact coverage mismatch")
                else:
                    require("coverageOfExactPopulationContrast" not in m, "clipped model claims exact coverage")
                if v["kind"]=="boundary":
                    require(m["declaration"]["events"]+m["coverageOfNominalGeneratingParameter"]["events"]==n, "boundary coverage contradiction")
    require(seen==expected, "incomplete simulation grid")


def report_from_zip(raw,ref,cfg):
    require(len(raw)==ref["size_in_bytes"] and digest(raw)==ref["digest"], "ZIP receipt mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries=z.infolist()
        require(len(entries)==1 and entries[0].filename==cfg["filename"] and
                not entries[0].is_dir() and entries[0].file_size<=MAX_JSON, "unexpected ZIP contents")
        return json.loads(z.read(entries[0]))


def markdown(reports, run, cfg):
    lines=["# Compact23 missing-outcome bounds calibration","",
           "Synthetic evidence only. No selected margin, estimator or human-study design.",
           "",f"Source run: {run['id']}; commit: {run['head_sha']}; model: {cfg['model']}.",
           "", "Exact population coverage is reported only for the exact-additive model. "
           "Clipped-model boundary declarations are relative to its nominal generating shift.",
           "", "| Cohorts | Margin | Scenario | Truth | Sharp width (pp) | Hoeffding declarations | KL declarations | Mixture declarations |",
           "|---:|---:|---|---|---:|---:|---:|---:|"]
    for c, report in sorted(reports.items()):
        for row in report["results"]:
            for v in row["conditions"]:
                def fmt(m):
                    r=v["methods"][m]["declaration"]
                    l,h=r["monteCarlo95"]
                    return f"{100*r['rate']:.1f}% [{100*l:.1f}, {100*h:.1f}]"
                lines.append(f"| {c} | {100*row['margin']:g} pp | {row['scenario']} | {v['kind']} | "
                             f"{100*v['identificationInterval']['meanWidth']:.2f} | "+
                             " | ".join(fmt(m) for m in METHODS)+" |")
    lines+=["","Intervals are pointwise 95% Wilson Monte Carlo intervals. They are not simultaneous tests. "
            "The methods are reported separately; no post-hoc best-bound selection.",""]
    return "\n".join(lines)


def build(run,listing,originals,output):
    cfg,refs=receipts(run,listing)
    reports,blobs={},{}
    for c,ref in sorted(refs.items()):
        path=originals/f"{ref['id']}.zip"
        require(path.stat().st_size==ref["size_in_bytes"],"ZIP receipt size mismatch")
        raw=path.read_bytes()
        report=report_from_zip(raw,ref,cfg)
        validate_report(report,c,cfg)
        reports[c]=report
        blobs[f"originals/{ref['id']}.zip"]=raw
    summary={"schema":"BFL-compact23-bounds-evidence/1","status":"verified-synthetic-conditional-evidence",
             "source":{"repository":REPO,"runId":run["id"],"headSha":run["head_sha"],"workflow":run["path"]},
             "truthModel":cfg["model"],"receipts":refs,"reports":reports}
    blobs.update({"summary.json":canonical(summary),"source-run.json":canonical(run),
                  "source-artifacts.json":canonical(listing),"bounds-results.md":markdown(reports,run,cfg).encode()})
    output.mkdir(parents=True,exist_ok=True)
    for name in ("summary.json","bounds-results.md"):
        (output/name).write_bytes(blobs[name])
    with zipfile.ZipFile(output/"compact23-bounds-evidence.zip","w") as z:
        for name,data in sorted(blobs.items()):
            info=zipfile.ZipInfo(name,(1980,1,1,0,0,0))
            info.external_attr=0o100644<<16
            z.writestr(info,data)
    return summary


def main():
    p=argparse.ArgumentParser()
    p.add_argument("command",choices=["list","build"])
    p.add_argument("run",type=Path)
    p.add_argument("listing",type=Path)
    p.add_argument("originals",nargs="?",type=Path)
    p.add_argument("output",nargs="?",type=Path)
    a=p.parse_args()
    run,listing=(json.loads(x.read_text()) for x in (a.run,a.listing))
    if a.command=="list":
        for ref in receipts(run,listing)[1].values():
            print(ref["id"])
    else:
        require(a.originals is not None and a.output is not None,"build needs directories")
        build(run,listing,a.originals,a.output)


if __name__=="__main__":
    main()
