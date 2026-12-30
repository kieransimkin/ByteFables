"""Independently audit the frozen public pilot export and prepare a review worksheet.

No Potbot import, model call, semantic approval, or source admission.
"""
from __future__ import annotations

import argparse
from collections import Counter
import csv
import hashlib
from itertools import product
import json
from pathlib import Path

UPSTREAM = "0fa296e0cce05f1df0afa101e50ae44191225e0c"
EXPORT_SHA = "88725721657d05383aafd8f56b02a8028f96542f4cc2ee8aa1f6a78c4b42e285"
EXPECTED = {
    "clockwork": ("will", 12), "kite": ("will", 12), "theatre": ("will", 12),
    "orchard": ("must", 8), "gallery": ("must", 8), "pottery": ("must", 8),
    "library": ("may", 12), "museum": ("may", 12), "harbour": ("may", 12),
    "bakery": ("must not", 6), "station": ("must not", 6), "market": ("must not", 6),
}
CANONICAL = {"verb": 0, "voice": "active", "order": "canonical"}
FIELDS = ("family", "packetSha256", "planSha256", "frame", "source",
          "rendering", "canonical", "decision", "reason", "reviewer", "reviewEvidence")


def need(condition, message):
    if not condition:
        raise ValueError(message)


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":"),
                                    ensure_ascii=False, allow_nan=False).encode()).hexdigest()


def strict_object(pairs):
    out = {}
    for key, value in pairs:
        need(key not in out, "Duplicate JSON key")
        out[key] = value
    return out


def load(raw):
    need(hashlib.sha256(raw).hexdigest() == EXPORT_SHA, "Frozen export bytes differ")
    return json.loads(raw, object_pairs_hook=strict_object)


def audit(data):
    need(data["schema"] == "BFL-potbot-typed-review-cohort/1" and
         data["status"] == "unreviewed" and data["upstreamCommit"] == UPSTREAM,
         "Unexpected cohort header")
    need(len(data["packets"]) == len(EXPECTED), "Family count")
    families, source_ids, rendering_ids, texts, actions = set(), set(), set(), set(), set()
    totals = Counter()
    worksheet = []
    for item in data["packets"]:
        p, r = item["packet"], item["review"]
        family = p["family"]
        need(family in EXPECTED and family not in families, "Family identity")
        families.add(family)
        modal, count = EXPECTED[family]
        frame = p["frame"]
        need(p["schema"] == "BFL-potbot-typed-review-packet/1" and
             p["upstreamCommit"] == UPSTREAM and frame["modal"] == modal,
             "Packet identity")
        need(frame["action"] not in actions, "Repeated action")
        actions.add(frame["action"])
        voices = ("active",) if modal == "must not" else ("active", "passive")
        orders = ("canonical", "time_first") if frame["condition_relation"] == "only if" else (
            "canonical", "time_first", "condition_first")
        expected = [{"verb": v, "voice": voice, "order": order}
                    for v, voice, order in product(range(2), voices, orders)]
        rendered = p["renderings"]
        need(len(rendered) == count and [x["plan"] for x in rendered] == expected,
             "Incomplete or changed legal plan set")
        need(all(type(x["canonical"]) is bool and x["canonical"] == (x["plan"] == CANONICAL)
                 for x in rendered), "Canonical flags")
        need(rendered[0]["text"] == p["source"], "Canonical source mismatch")
        need(digest({"frame": frame, "source": p["source"]}) == p["sourceSha256"],
             "Source commitment mismatch")
        need(digest([x["text"] for x in rendered]) == p["renderingsSha256"],
             "Rendering commitment mismatch")
        need(p["sourceSha256"] not in source_ids and p["renderingsSha256"] not in rendering_ids,
             "Duplicate commitment")
        source_ids.add(p["sourceSha256"])
        rendering_ids.add(p["renderingsSha256"])
        packet_sha = digest(p)
        need(r["schema"] == "BFL-potbot-typed-review-decisions/1" and
             r["packetSha256"] == packet_sha and r["reviewer"] is None and
             r["reviewEvidence"] is None, "Review binding or provenance not blank")
        need(r["decisions"] == [{"plan": x["plan"], "decision": None, "reason": None}
                                for x in rendered], "Review decisions not blank or complete")
        for x in rendered:
            normal = " ".join(x["text"].casefold().split())
            need(normal not in texts, "Duplicate rendering text")
            texts.add(normal)
            worksheet.append({
                "family": family, "packetSha256": packet_sha, "planSha256": digest(x["plan"]),
                "frame": json.dumps(frame, sort_keys=True, ensure_ascii=False),
                "source": p["source"], "rendering": x["text"],
                "canonical": str(x["canonical"]).lower(),
                "decision": "", "reason": "", "reviewer": "", "reviewEvidence": "",
            })
        totals[modal] += count
    need(families == set(EXPECTED) and len(worksheet) == 114, "Cohort coverage")
    return {
        "schema": "BFL-potbot-typed-review-publication-audit/1",
        "exportSha256": EXPORT_SHA, "upstreamCommit": UPSTREAM,
        "familyCount": len(families), "actionCount": len(actions),
        "renderingCount": len(worksheet), "canonicalCount": len(families),
        "noncanonicalCount": len(worksheet) - len(families),
        "distinctNormalizedTexts": len(texts), "byModal": dict(sorted(totals.items())),
        "reviewedRenderings": 0, "admittedSources": 0,
        "semanticReviewPerformed": False,
    }, worksheet


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    parser.add_argument("--worksheet", type=Path, required=True)
    args = parser.parse_args()
    report, rows = audit(load(args.export.read_bytes()))
    with args.worksheet.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    print(json.dumps(report, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
