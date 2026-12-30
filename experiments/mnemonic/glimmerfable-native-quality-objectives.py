"""Retrospective separate quality objectives on pinned native statistical observations."""
from __future__ import annotations

import argparse
import importlib.util
import json
import math
from pathlib import Path
from statistics import mean

_spec = importlib.util.spec_from_file_location(
    "native", Path(__file__).with_name("glimmerfable-native-statistical-transfer.py"))
_native = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_native)
require = _native.require
LABELS_SHA = "80a1fc51b252c3ff3ee3f104ab44418d3e1d4d3a2b76f92f2126dc8851daadd2"
REPORT_SHA = "1c3f63194d86d6eab837e1b299e499f45489562819f1ce8db8407706582b3047"
HEADS = ("absurd", "diligent", "coherent")
METRICS = ("absurd", "diligent", *_native.GOALS)
IDENTITY = ("id", "panel", "width", "index", "storySha256")
POLICIES = ("coherent", "absurd", "diligent", "absurd-coherence-floor",
            "diligent-coherence-floor", "char-3")


def validated_rows(data, shard_raw, report_raw):
    require(_native.digest(report_raw) == REPORT_SHA, "Pinned statistical report mismatch")
    report = json.loads(report_raw)
    require(data["schema"] == "BFL-glimmerfable-native-quality-input/1"
            and data["labelsSha256"] == LABELS_SHA and data["labelsAreIllustrative"] is True,
            "Quality input provenance")
    native = data["native"]
    ids = _native.validate(native, shard_raw)
    require(report["schema"] == "BFL-glimmerfable-native-statistical-transfer/1"
            and report["referenceId"] == ids[0] and report["candidateIds"] == ids[1:]
            and report["sourceReportSha256"] == _native.SOURCE_SHA
            and report["shardSha256"] == _native.SHARD_SHA and report["seed"] == _native.SEED,
            "Statistical report provenance")
    require(len(data["quality"]) == len(native["rows"]) == len(report["observations"]) == 272,
            "Observation count")
    out = []
    for original, q, row in zip(native["rows"], data["quality"], report["observations"]):
        require(all(q[k] == row[k] == original[k] for k in IDENTITY), "Observation binding")
        require(original["proxies"] == row["proxies"], "Prior proxy mismatch")
        h = q["heads"]
        require(set(h) == set(HEADS) and all(type(v) in (int, float) and math.isfinite(v)
                and 0 <= v <= 1 for v in h.values()), "Quality head range")
        require(abs(h["coherent"] - row["proxies"]["coherent"]) <= 1e-12, "Coherence replay")
        require(set(row["arms"]) == set(_native._ranker.PILOT_ARMS)
                and all(type(a["meanLogProbability"]) in (float, int)
                        and math.isfinite(a["meanLogProbability"]) for a in row["arms"].values()),
                "Missing statistical arm")
        out.append({**row, "qualityHeads": h})
    return ids, out


def metrics(row):
    return {**row["proxies"], "absurd": row["qualityHeads"]["absurd"],
            "diligent": row["qualityHeads"]["diligent"]}


def choose(cohort, policy):
    require(policy in POLICIES and bool(cohort), "Unknown policy or empty cohort")
    values = [metrics(r) for r in cohort]
    eligible = list(range(len(cohort)))
    if policy.endswith("-coherence-floor"):
        goal = policy.split("-")[0]
        eligible = [i for i in eligible if values[i]["coherent"] >= values[0]["coherent"]]
    else:
        goal = policy
    key = (lambda i: cohort[i]["arms"]["char-3"]["meanLogProbability"]) if goal == "char-3" \
        else (lambda i: values[i][goal])
    best = max(eligible, key=lambda i: (key(i), -i))
    return {"selectedId": cohort[best]["id"], "referenceRetained": best == 0,
            "eligible": len(eligible), "topTies": sum(key(i) == key(best) for i in eligible),
            "delta": {k: values[best][k] - values[0][k] for k in METRICS}}


def pareto(cohort, goal):
    require(goal in ("absurd", "diligent"), "Unknown Pareto goal")
    points = [(metrics(r)["coherent"], metrics(r)[goal]) for r in cohort]
    # Preserve equal-score identities rather than silently collapsing genomes.
    return [r["id"] for i, r in enumerate(cohort)
            if not any(a >= points[i][0] and b >= points[i][1]
                       and (a > points[i][0] or b > points[i][1]) for a, b in points)]


def correlation_summary(fixtures, arm, goal):
    values = [f["statisticalCorrelations"][arm][goal] for f in fixtures
              if f["statisticalCorrelations"][arm][goal] is not None]
    return {"defined": len(values), "mean": mean(values) if values else None}


def summarize(rows, ids):
    groups = {}
    for panel in _native.PANELS:
        for width in _native.WIDTHS:
            fixtures = []
            for index in range(_native.N):
                cohort = [r for r in rows if (r["panel"], r["width"], r["index"])
                          == (panel, width, index)]
                require([r["id"] for r in cohort] == ids, "Unmatched cohort")
                vals = [metrics(r) for r in cohort]
                corr = {arm: {g: _native.spearman(
                    [r["arms"][arm]["meanLogProbability"] for r in cohort],
                    [v[g] for v in vals]) for g in METRICS}
                    for arm in _native._ranker.PILOT_ARMS}
                fixtures.append({"index": index, "policies": {p: choose(cohort, p) for p in POLICIES},
                    "pareto": {g: pareto(cohort, g) for g in ("absurd", "diligent")},
                    "statisticalCorrelations": corr,
                    "headCorrelations": {g: _native.spearman(
                        [v["coherent"] for v in vals], [v[g] for v in vals])
                        for g in ("absurd", "diligent")}})
            groups[f"{panel}:{width}"] = {"fixtures": fixtures,
                "policies": {p: {
                    "referenceRetained": sum(f["policies"][p]["referenceRetained"] for f in fixtures),
                    "meanDelta": {g: mean(f["policies"][p]["delta"][g] for f in fixtures)
                                  for g in METRICS}}
                    for p in POLICIES},
                "correlations": {a: {g: correlation_summary(fixtures, a, g) for g in METRICS}
                    for a in _native._ranker.PILOT_ARMS}}
    return groups


def evaluate(data, shard_raw, report_raw):
    ids, rows = validated_rows(data, shard_raw, report_raw)
    return {"schema": "BFL-glimmerfable-native-quality-objectives/1",
            "modelFamily": "GlimmerFable", "sourceStatisticalReportSha256": REPORT_SHA,
            "labelsSha256": LABELS_SHA, "labelsAreIllustrative": True,
            "seed": _native.SEED, "referenceId": ids[0], "candidateIds": ids[1:],
            "observations": rows, "groups": summarize(rows, ids),
            "selectedModel": None, "admittedSources": 0,
            "humanAbsurdityMeasured": False, "humanMemorabilityMeasured": False,
            "previouslyAssessed": True}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("quality_input", type=Path)
    p.add_argument("shard", type=Path)
    p.add_argument("statistical_report", type=Path)
    a = p.parse_args()
    print(json.dumps(evaluate(json.loads(a.quality_input.read_bytes()),
        a.shard.read_bytes(), a.statistical_report.read_bytes()), sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
