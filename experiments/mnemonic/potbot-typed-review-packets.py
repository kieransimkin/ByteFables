"""Generate unreviewed, synthetic review packets with the pinned Potbot renderer.

No model calls, credentials, private data, or automatic review. The caller must
verify the upstream package identity and independent review provenance.
"""
from __future__ import annotations

import argparse
from dataclasses import asdict
import json

from potbot.domain.serialization import content_hash
from potbot.models.controlled_selector import (
    ReviewedRewriteSource, TypedRewriteFrame, SOURCE_PLAN, legal_plans,
    render, source_commitments,
)

UPSTREAM = "0fa296e0cce05f1df0afa101e50ae44191225e0c"
SCHEMA = "BFL-potbot-typed-review-packet/1"
REVIEW_SCHEMA = "BFL-potbot-typed-review-decisions/1"

# Authored synthetic operational clauses, not translations of the frozen
# mnemonic bank and not drawn from the upstream qualification cohort.
# Every legal rendering, including the canonical source, requires review.
ROWS = (
    ("clockwork", "the clockmaker", "inspect", "gears", "exactly", 3, "will", "before", "Tuesday", "if", "the lamp glows"),
    ("kite", "the kite maker", "repair", "frames", "exactly", 2, "will", "after", "noon", "if", "the rain stops"),
    ("theatre", "the stagehand", "close", "curtains", "exactly", 4, "will", "at", "dusk", "if", "the bell rings"),
    ("orchard", "the gardener", "collect", "baskets", "all", None, "must", "by", "Friday", "only if", "the gate opens"),
    ("gallery", "the curator", "move", "paintings", "all", None, "must", "before", "sunset", "only if", "the floor dries"),
    ("pottery", "the potter", "discard", "cracked tiles", "all", None, "must", "after", "lunch", "only if", "the kiln cools"),
    ("library", "the archivist", "copy", "maps", "at most", 5, "may", "by", "Wednesday", "unless", "the scanner fails"),
    ("museum", "the guide", "classify", "shells", "at most", 7, "may", "after", "breakfast", "unless", "the alarm sounds"),
    ("harbour", "the keeper", "count", "buoys", "at most", 6, "may", "before", "Thursday", "unless", "the fog thickens"),
    ("bakery", "the baker", "complete", "orders", "exactly", 8, "must not", "before", "dawn", "if", "the oven smokes"),
    ("station", "the dispatcher", "notify", "drivers", "exactly", 2, "must not", "at", "noon", "if", "the siren sounds"),
    ("market", "the vendor", "supply", "crates", "exactly", 9, "must not", "after", "Saturday", "if", "the bridge closes"),
)

def need(ok: bool, message: str) -> None:
    if not ok:
        raise ValueError(message)

def packets() -> list[dict]:
    result = []
    for family, *fields in ROWS:
        frame = TypedRewriteFrame(*fields)
        source, renderings = source_commitments(frame)
        plans = legal_plans(frame)
        result.append({
            "schema": SCHEMA, "upstreamCommit": UPSTREAM, "family": family,
            "frame": asdict(frame), "source": render(frame, SOURCE_PLAN),
            "sourceSha256": source, "renderingsSha256": renderings,
            "renderings": [
                {"plan": asdict(plan), "text": render(frame, plan),
                 "canonical": plan == SOURCE_PLAN}
                for plan in plans
            ],
        })
    need(len({p["family"] for p in result}) == len(result), "Duplicate family")
    need(len({p["sourceSha256"] for p in result}) == len(result), "Duplicate source")
    return result

def blank_review(packet: dict) -> dict:
    return {
        "schema": REVIEW_SCHEMA, "packetSha256": content_hash(packet),
        "reviewer": None, "reviewEvidence": None,
        "decisions": [
            {"plan": r["plan"], "decision": None, "reason": None}
            for r in packet["renderings"]
        ],
    }

def reviewed_source(packet: dict, review: dict, verify_independent_review) -> ReviewedRewriteSource:
    """Return a source only after complete acceptance and external verification.

    verify_independent_review is a trusted host callback receiving the exact
    packet and review. A callback returning True without independently checking
    provenance is not authentication. No CLI implements such a callback.
    """
    expected = {p["family"]: p for p in packets()}.get(packet.get("family"))
    need(expected is not None and packet == expected, "Unknown or changed packet")
    need(type(review) is dict and set(review) == set(blank_review(packet)), "Review fields")
    need(review["schema"] == REVIEW_SCHEMA and
         review["packetSha256"] == content_hash(packet), "Review binding")
    for key in ("reviewer", "reviewEvidence"):
        need(type(review[key]) is str and bool(review[key].strip()), "Missing review provenance")
    decisions = review["decisions"]
    need(type(decisions) is list and len(decisions) == len(packet["renderings"]), "Incomplete decisions")
    for row, rendering in zip(decisions, packet["renderings"]):
        need(type(row) is dict and set(row) == {"plan", "decision", "reason"}, "Decision fields")
        need(row["plan"] == rendering["plan"], "Missing, repeated or reordered plan")
        need(row["decision"] == "accept" and type(row["reason"]) is str and
             bool(row["reason"].strip()), "Rejected, uncertain or unreviewed rendering")
    # Use copies via canonical JSON serialization to avoid callback mutation of
    # the validated objects before the source commitment is constructed.
    frame = TypedRewriteFrame(**packet["frame"])
    source, renderings = source_commitments(frame)
    need(callable(verify_independent_review) and
         verify_independent_review(json.loads(json.dumps(packet)),
                                   json.loads(json.dumps(review))) is True,
         "Independent review not verified by host")
    return ReviewedRewriteSource(frame, source, renderings)

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    cohort = packets()
    print(json.dumps({
        "schema": "BFL-potbot-typed-review-cohort/1",
        "status": "unreviewed", "upstreamCommit": UPSTREAM,
        "packets": [{"packet": p, "review": blank_review(p)} for p in cohort],
    }, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
