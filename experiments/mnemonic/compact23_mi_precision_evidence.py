"""Validate and archive completed synthetic Compact23 MI precision reports.

Only reads data from the source workflow; never imports code from artifacts.
The GitHub-reported ZIP digest is checked against downloaded bytes.
"""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import re
import zipfile

REPO = "kieransimkin/ByteFables"
WORKFLOW = ".github/workflows/mnemonic-compact23-recall-mi-precision.yml"
SCENARIOS = {
    "mcar": "MAR", "codec-dependent-mar": "MAR",
    "outcome-dependent-mnar": "MNAR",
    "differential-outcome-mnar": "MNAR",
    "low-ability-attrition-mnar": "MNAR",
}
CELLS = {
    f"compact23-mi-precision-{c}-{m:.2f}": (c, m, 20261231 + i * 200000)
    for i, (c, m) in enumerate((c, m) for c in (48, 96) for m in (.05, .10, .15))
}
MAX_ZIP = 2_000_000
MAX_JSON = 4_000_000


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return "sha256:" + hashlib.sha256(data).hexdigest()


def valid_int(value):
    return type(value) is int and value > 0


def receipts(run, listing):
    require(run.get("path") == WORKFLOW, "wrong source workflow")
    require(run.get("status") == "completed" and run.get("conclusion") == "success",
            "source run must have succeeded")
    require(run.get("head_repository", {}).get("full_name", "").lower() == REPO.lower(),
            "wrong source repository")
    require(valid_int(run.get("id")), "invalid run id")
    require(re.fullmatch(r"[0-9a-f]{40}", run.get("head_sha", "")), "invalid source SHA")
    rows = listing["artifacts"]
    require(listing["total_count"] == len(rows) == len(CELLS), "expected exactly six artifacts")
    result = {}
    ids = set()
    for row in rows:
        name = row["name"]
        require(name in CELLS and name not in result, "unexpected or duplicate artifact")
        aid = row["id"]
        require(valid_int(aid) and aid not in ids, "invalid or duplicate artifact id")
        ids.add(aid)
        require(row.get("expired") is False, "expired artifact")
        require(valid_int(row.get("size_in_bytes")) and row["size_in_bytes"] <= MAX_ZIP,
                "invalid ZIP size")
        require(re.fullmatch(r"sha256:[0-9a-f]{64}", row.get("digest", "")),
                "missing GitHub SHA-256 digest")
        require(row.get("workflow_run", {}).get("id") == run["id"], "artifact run mismatch")
        result[name] = {k: row[k] for k in ("id", "name", "size_in_bytes", "digest")}
    return result


def close(a, b):
    return isinstance(a, (float, int)) and not isinstance(a, bool) and math.isfinite(a) and abs(a-b) < 1e-9


def wilson(rate, n):
    z = 1.959963984540054
    d = 1 + z*z/n
    c = (rate + z*z/(2*n))/d
    h = z*math.sqrt(rate*(1-rate)/n+z*z/(4*n*n))/d
    return (max(0, c-h), min(1, c+h))


def checked_rate(row, key, interval_key):
    p = row[key]
    require(type(p) in (float, int) and math.isfinite(p) and 0 <= p <= 1, "invalid rate")
    require(close(p*1000, round(p*1000)), "rate not on replication grid")
    ci = row[interval_key]
    require(isinstance(ci, list) and len(ci) == 2 and
            all(close(x, y) for x, y in zip(ci, wilson(p, 1000))),
            "invalid Monte Carlo interval")
    return {"rate": p, "events": round(p*1000), "wilson95": ci}


def compact_condition(row, target, margin, boundary):
    require(row["replications"] == 1000 and close(row["targetDifference"], target)
            and close(row["margin"], margin), "condition settings mismatch")
    decl = checked_rate(row, "nonInferiorityDeclarationRate",
                        "nonInferiorityDeclarationMonteCarlo95")
    coverage = checked_rate(row, "lowerBoundCoverageOfGeneratingParameter",
                            "lowerBoundCoverageOfGeneratingParameterMonteCarlo95")
    finite = checked_rate(row, "lowerBoundCoverageOfFiniteCohortExpectedContrast",
                          "lowerBoundCoverageOfFiniteCohortExpectedContrastMonteCarlo95")
    require(close(row["falseNonInferiorityRate" if boundary else "power"], decl["rate"]),
            "inconsistent declaration rate")
    if boundary:
        require(close(row["nominalAlpha"], .05), "incorrect nominal alpha")
        require(close(row["falseNonInferiorityRate"] + coverage["rate"], 1),
                "boundary coverage/declaration contradiction")
        require(all(close(a, b) for a, b in zip(row["falseNonInferiorityMonteCarlo95"],
                                                decl["wilson95"])) and
                len(row["falseNonInferiorityMonteCarlo95"]) == 2, "boundary CI mismatch")
    bias = row["meanBiasAgainstGeneratingParameter"]
    require(type(bias) in (float, int) and math.isfinite(bias) and
            close(row["meanEstimate"] - target, bias), "invalid bias")
    result = {"declaration": decl, "generatingCoverage": coverage,
              "finiteCohortCoverage": finite, "meanBias": bias}
    if boundary:
        lo, hi = decl["wilson95"]
        relation = "above" if lo > .05 else "below" if hi < .05 else "includes"
        require(row["compatibleWithNominalAlpha"] is (relation == "includes"), "alpha flag mismatch")
        result["intervalRelationToNominalAlpha"] = relation
    return result


def summarize(name, report):
    cohorts, margin, seed = CELLS[name]
    require(report["schema"] == "BFL-compact23-recall-mi-sample-size-envelope/2"
            and report["status"] == "synthetic-exploratory-calibration", "unexpected report schema")
    s = report["settings"]
    require(s["cohortCounts"] == [cohorts] and s["plannedParticipants"] == [cohorts*8]
            and s["margins"] == [margin] and s["replications"] == 1000 and s["imputations"] == 30
            and s["seed"] == seed and s["seedStrategy"] == "disjoint-v2"
            and close(s["alphaOneSided"], .05) and close(s["priorStrength"], 2)
            and close(s["baseRate"], .6), "precision matrix settings mismatch")
    require(report["estimand"]["name"] == "all-assigned pattern-mixture multiple-imputation sensitivity estimand",
            "wrong estimand")
    grid = report["results"]
    require(len(grid) == 1 and grid[0]["cohorts"] == cohorts
            and grid[0]["plannedParticipants"] == cohorts*8, "cohort grid mismatch")
    margins = grid[0]["results"]
    require(len(margins) == 1 and close(margins[0]["margin"], margin)
            and close(margins[0]["interiorAlternative"], -margin/2), "margin grid mismatch")
    results = {}
    for row in margins[0]["results"]:
        scenario = row["scenario"]["id"]
        mechanism = row["scenario"]["mechanism"]
        require(SCENARIOS.get(scenario) == mechanism and scenario not in results, "scenario mismatch")
        out = {"mechanism": mechanism}
        for kind, target in (("boundary", -margin), ("interior", -margin/2)):
            condition = row[kind]
            require(condition["kind"] == kind and close(condition["targetDifference"], target),
                    "truth condition mismatch")
            out[kind] = {"zeroShift": compact_condition(condition["zeroShift"], target, margin, kind == "boundary")}
            oracle = condition["oracleShift"]
            if mechanism == "MAR":
                require(oracle is None, "unexpected MAR oracle")
            else:
                require(oracle is not None and "simulator-only oracle" in oracle["role"],
                        "missing simulator-only oracle")
                out[kind]["oracleShift"] = compact_condition(oracle, target, margin, kind == "boundary")
        results[scenario] = out
    require(set(results) == set(SCENARIOS), "incomplete scenario grid")
    return {"cohorts": cohorts, "plannedParticipants": cohorts*8, "margin": margin,
            "seed": seed, "scenarios": results}


def read_report(raw, receipt):
    require(len(raw) == receipt["size_in_bytes"] and digest(raw) == receipt["digest"],
            "ZIP receipt mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries = z.infolist()
        require(len(entries) == 1 and entries[0].filename == "recall-mi-precision.json"
                and entries[0].file_size <= MAX_JSON and not entries[0].is_dir(),
                "unexpected report ZIP contents")
        data = z.read(entries[0])
    return json.loads(data)


def canonical(obj):
    return (json.dumps(obj, sort_keys=True, indent=2, allow_nan=False) + "\n").encode()


def assemble(run, listing, read_original):
    """Regenerate evidence from receipts and original bytes, not the stored summary."""
    refs = receipts(run, listing)
    blobs, cells = {}, []
    for name in sorted(refs, key=lambda n: CELLS[n][:2]):
        ref = refs[name]
        raw = read_original(ref)
        cells.append({"artifact": ref, **summarize(name, read_report(raw, ref))})
        blobs[f"originals/{ref['id']}.zip"] = raw
    summary = {
        "schema": "BFL-compact23-recall-mi-precision-evidence/1",
        "status": "synthetic-conditional-evidence",
        "source": {"repository": REPO, "runId": run["id"], "headSha": run["head_sha"],
                   "workflow": WORKFLOW, "runAttempt": run.get("run_attempt")},
        "cells": cells,
        "interpretation": {
            "MAR": "Pointwise calibration checks; not simultaneous tests or proof of calibration.",
            "MNAR": "Zero shift is intentionally misspecified; oracle shifts use unavailable latent truth.",
            "boundary": "Above/includes/below nominal alpha describes a pointwise Monte Carlo interval.",
            "decision": "No margin, sample size, human evidence or recruitment authorization."
        }
    }
    blobs["summary.json"] = canonical(summary)
    blobs["source-run.json"] = canonical(run)
    blobs["source-artifacts.json"] = canonical(listing)
    return summary, blobs


def build(run, listing, originals, output):
    def read_original(ref):
        path = originals / f"{ref['id']}.zip"
        require(path.stat().st_size == ref["size_in_bytes"], "ZIP receipt size mismatch")
        return path.read_bytes()

    summary, blobs = assemble(run, listing, read_original)
    output.mkdir(parents=True, exist_ok=True)
    (output / "summary.json").write_bytes(blobs["summary.json"])
    with zipfile.ZipFile(output / "compact23-mi-precision-evidence.zip", "w") as z:
        for name, data in sorted(blobs.items()):
            info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            z.writestr(info, data)
    return summary


MAX_METADATA = 4_000_000
MAX_BUNDLE = len(CELLS)*MAX_ZIP + 3*MAX_METADATA + 65536


def verify(bundle, *, expected_sha256=None, expected_run_id=None, expected_head_sha=None):
    """Offline consistency check; optional external anchors bind it to trusted receipts."""
    require(bundle.stat().st_size <= MAX_BUNDLE, "bundle exceeds size limit")
    raw = bundle.read_bytes()
    archive_digest = digest(raw)
    if expected_sha256 is not None:
        require(expected_sha256 == archive_digest, "outer archive digest mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries = z.infolist()
        names = [e.filename for e in entries]
        require(len(names) == len(CELLS)+3 and len(names) == len(set(names)),
                "unexpected or duplicate archive entries")
        require(all(not e.is_dir() and e.file_size <= MAX_METADATA for e in entries),
                "invalid archive entry")
        require({"summary.json", "source-run.json", "source-artifacts.json"} <= set(names),
                "missing archive metadata")
        run = json.loads(z.read("source-run.json"))
        listing = json.loads(z.read("source-artifacts.json"))
        refs = receipts(run, listing)
        expected_names = {"summary.json", "source-run.json", "source-artifacts.json"} | {
            f"originals/{ref['id']}.zip" for ref in refs.values()
        }
        require(set(names) == expected_names, "unexpected archive paths")
        if expected_run_id is not None:
            require(run["id"] == expected_run_id, "unexpected source run")
        if expected_head_sha is not None:
            require(run["head_sha"] == expected_head_sha, "unexpected source commit")

        def read_original(ref):
            name = f"originals/{ref['id']}.zip"
            require(z.getinfo(name).file_size == ref["size_in_bytes"], "ZIP receipt size mismatch")
            return z.read(name)

        summary, blobs = assemble(run, listing, read_original)
        require(z.read("summary.json") == blobs["summary.json"], "stored summary does not match regenerated results")
    return summary, {
        "schema": "BFL-compact23-mi-precision-verification/1",
        "archiveDigest": archive_digest,
        "source": summary["source"],
        "cellsVerified": len(summary["cells"]),
        "externalDigestChecked": expected_sha256 is not None,
        "expectedRunChecked": expected_run_id is not None,
        "expectedCommitChecked": expected_head_sha is not None,
        "warning": "Internal consistency is not proof of authorship. Anchor the archive digest in trusted external storage."
    }


def render_markdown(summary, verification):
    """Only call after verify(), so all numbers come from regenerated evidence."""
    source = summary["source"]
    run_id = source["runId"]
    lines = [
        "# Compact23 recall MI precision calibration",
        "",
        "**Synthetic conditional evidence only.** No human observations, selected margin, "
        "sample-size recommendation, or authorization to recruit.",
        "",
        f"Source: [workflow run {run_id}](https://github.com/{REPO}/actions/runs/{run_id}); "
        f"commit {source['headSha']}. Archive digest: {verification['archiveDigest']}.",
        "",
        "Each row uses 1,000 replications per truth condition and 30 imputations. "
        "Rates are percentages with pointwise 95% Wilson Monte Carlo intervals; these "
        "are not study confidence intervals or simultaneous tests. Bias is in percentage points.",
        "",
        "## MAR reference (zero shift)",
        "",
        "The nominal boundary false-declaration rate is 5%. Interval relation "
        "is descriptive, not a calibration certificate.",
        "",
    ]
    header = ("| Cohorts (participants) | Margin | Scenario | Boundary false NI "
              "| Relation to 5% | Interior power | Interior coverage | Boundary bias |")
    separator = "|---|---:|---|---:|---|---:|---:|---:|"

    def formatted(value):
        lo, hi = value["wilson95"]
        return f"{100*value['rate']:.1f}% [{100*lo:.1f}, {100*hi:.1f}]"

    def rows(mechanism, shift):
        yield header
        yield separator
        for cell in summary["cells"]:
            for scenario, result in sorted(cell["scenarios"].items()):
                if result["mechanism"] != mechanism:
                    continue
                b, i = (result[k][shift] for k in ("boundary", "interior"))
                yield (f"| {cell['cohorts']} ({cell['plannedParticipants']}) | "
                       f"{100*cell['margin']:g} pp | {scenario} | {formatted(b['declaration'])} | "
                       f"{b['intervalRelationToNominalAlpha']} | {formatted(i['declaration'])} | "
                       f"{formatted(i['generatingCoverage'])} | {100*b['meanBias']:+.2f} |")

    lines.extend(rows("MAR", "zeroShift"))
    lines.extend(["", "## MNAR stress test (deliberately misspecified zero shift)", "",
                  "Do not interpret these as nominal MAR calibration.", ""])
    lines.extend(rows("MNAR", "zeroShift"))
    lines.extend(["", "## MNAR simulator-only oracle diagnostics", "",
                  "Oracle shifts use latent simulator truth, unavailable from real missing outcomes. "
                  "They cannot establish identifiability or real-study power.", ""])
    lines.extend(rows("MNAR", "oracleShift"))
    lines.extend(["", "The all-assigned MI sensitivity estimand is distinct from the "
                  "eligible available-item primary-estimator candidate. Interior truth is "
                  "minus half of the stated margin; boundary truth is minus the margin. "
                  "Do not pool these distinct alternatives or select a design from these tables alone.", ""])
    return "\n".join(lines)


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="command", required=True)
    for command in ("list", "build"):
        parser = sub.add_parser(command)
        parser.add_argument("run", type=Path)
        parser.add_argument("listing", type=Path)
        if command == "build":
            parser.add_argument("originals", type=Path)
            parser.add_argument("output", type=Path)
    parser = sub.add_parser("verify")
    parser.add_argument("bundle", type=Path)
    parser.add_argument("--expected-sha256")
    parser.add_argument("--expected-run-id", type=int)
    parser.add_argument("--expected-head-sha")
    parser.add_argument("--markdown", type=Path)
    args = p.parse_args()
    if args.command == "verify":
        summary, verification = verify(args.bundle, expected_sha256=args.expected_sha256,
                                       expected_run_id=args.expected_run_id,
                                       expected_head_sha=args.expected_head_sha)
        if args.markdown:
            args.markdown.write_text(render_markdown(summary, verification), encoding="utf-8")
        print(canonical(verification).decode(), end="")
        return
    run, listing = (json.loads(f.read_text()) for f in (args.run, args.listing))
    if args.command == "list":
        for ref in receipts(run, listing).values():
            print(ref["id"])
    else:
        build(run, listing, args.originals, args.output)


if __name__ == "__main__":
    main()
