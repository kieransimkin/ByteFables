"""Prepare model-blind item ratings and join them to selected plan identities.

No reviewer recruitment, data collection, authority, model execution or inference.
Use only after approval of the separate evaluation and data-governance process.
"""
from __future__ import annotations

from collections import Counter
from copy import deepcopy
import hashlib
import hmac
import importlib.util
from pathlib import Path

def _load(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

_baseline = _load("potbot-typed-rewrite-exhaustive")
_audit = _baseline._audit
_analysis = _load("potbot-blinded-rewrite-analysis")
_ngram = _load("potbot-typed-rewrite-ngram-control")

SCALES = {
    "naturalness": ["1: very unnatural", "2: awkward", "3: acceptable",
                    "4: natural", "5: fully natural"],
    "clarity": ["1: very difficult to understand", "2: difficult", "3: understandable",
                "4: clear", "5: immediately clear"],
    "semantics": ["equivalent", "different", "uncertain"],
}
ARMS = ("qwen3-4b-stateful", "qwen35-9b-feasibility", "first-feasible", "style-then-edit")


def need(ok, message):
    if not ok:
        raise ValueError(message)


def make_panel(export_raw, secret):
    """Return a blinded packet and a separate host-only key map.

    Use independent random 32-byte keys for reviewers; never share key/map
    before rating lock. IDs hide arm membership, not the public text itself.
    """
    need(type(secret) is bytes and len(secret) == 32, "Independent 32-byte panel key required")
    data = _audit.load(export_raw)
    _audit.audit(data)
    items, private = [], {}
    for item in data["packets"]:
        p = item["packet"]
        for r in p["renderings"]:
            if r["canonical"]:
                continue
            plan = _audit.digest(r["plan"])
            identity = p["sourceSha256"] + ":" + plan
            opaque = hmac.new(secret, identity.encode(), hashlib.sha256).hexdigest()
            need(opaque not in private, "Opaque identity collision")
            private[opaque] = {"family": p["family"], "sourceSha256": p["sourceSha256"],
                               "planSha256": plan}
            items.append({"itemId": opaque, "source": p["source"], "candidate": r["text"],
                          "naturalness": None, "clarity": None, "semantics": None})
    items.sort(key=lambda r: r["itemId"])
    panel = {"schema": "BFL-blinded-typed-rewrite-ratings/1", "scales": deepcopy(SCALES),
             "items": items}
    need(len(items) == 102, "Unexpected panel coverage")
    return panel, private


def read_panel(export_raw, secret, returned, verify_review):
    """Validate entire returned panel and an independent external evidence check.

    Callback must authenticate approval, reviewer identity, independence and
    exact returned packet; no verifier is bundled. Incomplete items are retained.
    """
    expected, private = make_panel(export_raw, secret)
    need(type(returned) is dict and set(returned) == set(expected) and
         returned["schema"] == expected["schema"] and returned["scales"] == expected["scales"],
         "Panel contract differs")
    need(type(returned["items"]) is list and len(returned["items"]) == len(expected["items"]),
         "Panel coverage")
    originals = {r["itemId"]: r for r in expected["items"]}
    result = {}
    seen = set()
    for r in returned["items"]:
        need(type(r) is dict and set(r) == set(expected["items"][0]), "Rating row fields")
        ident = r["itemId"]
        need(ident in originals and ident not in seen, "Unknown or duplicate rating row")
        seen.add(ident)
        need(all(r[k] == originals[ident][k] for k in ("source", "candidate")), "Text altered")
        for metric in ("naturalness", "clarity"):
            value = r[metric]
            need(value is None or (type(value) is int and 1 <= value <= 5), "Invalid ordinal rating")
        need(r["semantics"] is None or r["semantics"] in ("equivalent", "different", "uncertain"),
             "Invalid semantic rating")
        binding = private[ident]
        result[(binding["sourceSha256"], binding["planSha256"])] = {
            k: r[k] for k in ("naturalness", "clarity", "semantics")}
    need(callable(verify_review) and verify_review(returned) is True, "Review provenance not verified")
    return result


def compare(cohort, observations, verify_native_receipts, export_raw, panels):
    """Trusted host only: two separately authenticated rating panels.

    panels is exactly two (secret, returned_panel, verifier) triples. Host must
    establish distinct reviewer identities and panel blindness externally.
    Recompute native replay, never accept a caller-supplied arm audit JSON.
    """
    need(len(panels) == 2 and panels[0][0] != panels[1][0], "Two distinct panel keys required")
    ratings = [read_panel(export_raw, *p) for p in panels]
    baseline = _baseline.evaluate(export_raw)
    by_family = {r["family"]: r for r in baseline["families"]}
    native = cohort.audit(observations, verify_native_receipts)
    need(native["plan"]["exportSha256"] == baseline["exportSha256"], "Cohort export mismatch")
    groups = []
    paired_inputs = {}
    for family in native["plan"]["families"]:
        if family["status"] != "review_verified_by_host":
            continue
        name = family["family"]
        base = by_family[name]
        need(base["sourceSha256"] == family["sourceSha256"] and
             base["packetSha256"] == family["packetSha256"], "Baseline identity mismatch")
        selected = {}
        for row in native["groups"]:
            if row["family"] == name:
                selected[row["profileId"]] = (row["status"], None if row["metrics"] is None
                                                else row["metrics"]["selectedPlanSha256"])
        for arm, field in (("first-feasible", "firstFeasible"), ("style-then-edit", "styleThenEditOptimal")):
            selected[arm] = ("deterministic", [_audit.digest(base["noncanonicalPlans"][i])
                                              for i in base[field]["indices"]])
        legal = {_audit.digest(p) for p in base["noncanonicalPlans"]}
        paired_inputs[name] = (family["sourceSha256"], {arm: selected[arm][1] for arm in ARMS})
        for arm in ARMS:
            status, plans = selected[arm]
            row = {"family": name, "arm": arm, "selectionStatus": status, "ratings": None}
            if plans is not None:
                need(type(plans) is list and len(plans) == len(set(plans)) == 3 and
                     set(plans) <= legal, "Selection outside frozen noncanonical pool")
                values = [[r[(family["sourceSha256"], plan)] for plan in plans] for r in ratings]
                flattened = [v for panel in values for v in panel]
                # Keep ordinal distributions and missingness; never turn
                # uncertain or missing semantic ratings into equivalence.
                row["ratings"] = {
                    k: {str(v): sum(x[k] == v for x in flattened)
                        for v in allowed}
                    for k, allowed in (("naturalness", (1, 2, 3, 4, 5, None)),
                                       ("clarity", (1, 2, 3, 4, 5, None)),
                                       ("semantics", ("equivalent", "different", "uncertain", None)))
                }
                row["allSixSemanticEquivalent"] = all(x["semantics"] == "equivalent" for x in flattened)
            groups.append(row)
    # Keep the original four-arm design unchanged. A separate exploratory
    # extension uses the same locked ratings and validated family identities.
    ngram = _ngram.evaluate(export_raw)
    ngram_by_family = {r["family"]: r for r in ngram["families"]}
    exploratory = {}
    for name, (source, choices) in paired_inputs.items():
        control = ngram_by_family[name]
        need(control["sourceSha256"] == source, "Ngram source binding")
        exploratory[name] = (source, {**choices, "heldout-bigram": control["ngram"]["planSha256"]})
    extra = _analysis.analyze(ratings, exploratory, (*ARMS, "heldout-bigram"))
    extra["pairs"] = [p for p in extra["pairs"] if p["second"] == "heldout-bigram"]
    return {"schema": "BFL-typed-rewrite-blind-comparison/1", "groups": groups,
            "plannedFamilies": native["plannedPairs"], "reviewerPanels": 2,
            "pairedAnalysis": _analysis.analyze(ratings, paired_inputs, ARMS),
            "exploratoryHeldoutBigram": extra,
            "armStatusCounts": {arm: dict(Counter(r["selectionStatus"] for r in groups if r["arm"] == arm))
                                for arm in ARMS},
            "humanMemorabilityMeasured": False, "liveAdmissionGranted": False}
