"""Structural baseline on unreviewed synthetic packets; no native inference."""
from __future__ import annotations

import argparse
from fractions import Fraction
import importlib.util
from itertools import permutations
import json
from pathlib import Path
import re
import unicodedata

_spec = importlib.util.spec_from_file_location(
    "export_audit", Path(__file__).with_name("audit-potbot-typed-review-export.py"))
_audit = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_audit)


def normal(text):
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def word_edit(source, text):
    a, b = (re.findall(r"[a-z0-9]+", normal(t)) for t in (source, text))
    previous = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        current = [i]
        for j, y in enumerate(b, 1):
            current.append(min(current[-1] + 1, previous[j] + 1,
                               previous[j - 1] + (x != y)))
        previous = current
    return previous[-1] / max(1, len(a), len(b))


def enumerate_packet(packet):
    renderings = [r for r in packet["renderings"] if not r["canonical"]]
    edits = [word_edit(packet["source"], r["text"]) for r in renderings]
    passive = any(r["plan"]["voice"] == "passive" for r in renderings)
    ledger = []
    for triple in permutations(range(len(renderings)), 3):
        a, b, c = (renderings[i]["plan"] for i in triple)
        styles = sum((
            a["voice"] == "active" and a["order"] == "canonical" and a["verb"] != 0,
            b["order"] in ("time_first", "condition_first"),
            c["voice"] == "passive" if passive else
            c["order"] in ("time_first", "condition_first") and c["order"] != b["order"],
        ))
        mean = sum(edits[i] for i in triple) / 3
        ledger.append({"indices": list(triple), "stylePasses": styles,
                       "meanWordEdit": mean, "passed": styles >= 2 and mean >= .20})
    feasible = [r for r in ledger if r["passed"]]
    if not feasible:
        raise ValueError("No feasible completion for frozen pilot packet")
    best = max(feasible, key=lambda r: (r["stylePasses"], r["meanWordEdit"],
                                      tuple(-i for i in r["indices"])))
    children = {}
    for row in feasible:
        triple = tuple(row["indices"])
        for i in range(3):
            children.setdefault(triple[:i], set()).add(triple[i])
    weights = []
    for row in feasible:
        triple = tuple(row["indices"])
        probability = Fraction(1)
        for i in range(3):
            probability /= len(children[triple[:i]])
        weights.append(probability)
    if sum(weights) != 1:
        raise ValueError("Viable path probability mass")
    return {
        "family": packet["family"], "packetSha256": _audit.digest(packet),
        "sourceSha256": packet["sourceSha256"],
        "noncanonicalPlans": [r["plan"] for r in renderings],
        "wordEdits": edits, "orderedTriples": len(ledger),
        "passingTriples": len(feasible),
        "uniformUnconstrainedPassProbability": len(feasible) / len(ledger),
        "uniformViablePassProbability": 1.0,
        "uniformViableExpectedWordEdit": sum(float(w) * r["meanWordEdit"]
                                              for w, r in zip(weights, feasible)),
        "uniformViableExpectedStylePasses": float(sum(w * r["stylePasses"]
                                                       for w, r in zip(weights, feasible))),
        "firstFeasible": feasible[0], "styleThenEditOptimal": best,
        "triples": ledger,
    }


def evaluate(raw):
    data = _audit.load(raw)
    _audit.audit(data)
    rows = [enumerate_packet(item["packet"]) for item in data["packets"]]
    total = sum(r["orderedTriples"] for r in rows)
    passed = sum(r["passingTriples"] for r in rows)
    return {
        "schema": "BFL-potbot-typed-rewrite-exhaustive-baseline/1",
        "exportSha256": _audit.EXPORT_SHA, "upstreamCommit": _audit.UPSTREAM,
        "families": rows, "familyCount": len(rows),
        "orderedTriples": total, "passingTriples": passed,
        "familyUniformUnconstrainedPassProbability": sum(
            r["uniformUnconstrainedPassProbability"] for r in rows) / len(rows),
        "pooledTriplePassFraction": passed / total,
        "firstFeasiblePassingFamilies": sum(r["firstFeasible"]["passed"] for r in rows),
        "optimalPassingFamilies": sum(r["styleThenEditOptimal"]["passed"] for r in rows),
        "optimalThreeStyleFamilies": sum(r["styleThenEditOptimal"]["stylePasses"] == 3 for r in rows),
        "semanticReviewPerformed": False, "nativeInferencePerformed": False,
        "humanMemorabilityMeasured": False, "admittedSources": 0,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    args = parser.parse_args()
    print(json.dumps(evaluate(args.export.read_bytes()), sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
