"""Prepare a bounded review packet with the exact upstream renderer.

No model calls, no source approval, no runtime authority. Only the committed
synthetic draft is accepted by the command-line entry point.
"""
from __future__ import annotations

import argparse
import json
from dataclasses import asdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DRAFT = ROOT / "experiments/mnemonic/potbot-typed-frame-draft-v1.json"
UPSTREAM = "0fa296e0cce05f1df0afa101e50ae44191225e0c"

def require(ok, message):
    if not ok:
        raise ValueError(message)

def digest(value):
    from potbot.domain.serialization import content_hash
    return content_hash(value)

def prepare(draft):
    from potbot.models.controlled_selector import (
        TypedRewriteFrame, SOURCE_PLAN, legal_plans, render, source_commitments,
    )
    require(draft["schema"] == "BFL-potbot-typed-frame-draft/1"
            and draft["status"] == "draft-unreviewed"
            and draft["potbotCommit"] == UPSTREAM, "Draft identity")
    require(len(draft["frames"]) == 12, "Expected twelve draft families")
    ids, sources, renderings = set(), set(), set()
    items = []
    for item in draft["frames"]:
        require(set(item) == {"id", "frame"} and item["id"] not in ids, "Unique family")
        ids.add(item["id"])
        frame = TypedRewriteFrame(**item["frame"])
        source = render(frame, SOURCE_PLAN)
        source_sha, rendering_sha = source_commitments(frame)
        require(source_sha not in sources, "Duplicate source")
        sources.add(source_sha)
        choices = []
        for plan in legal_plans(frame):
            text = render(frame, plan)
            normalized = " ".join(text.casefold().split())
            require(normalized not in renderings, "Duplicate rendering across draft")
            renderings.add(normalized)
            choices.append({"plan": asdict(plan), "text": text, "textSha256": digest(text)})
        items.append({"id": item["id"], "frame": item["frame"], "source": source,
                      "sourceSha256": source_sha, "renderingsSha256": rendering_sha,
                      "choices": choices})
    return {"schema": "BFL-potbot-typed-frame-review-packet/1",
            "potbotCommit": UPSTREAM, "draftSha256": digest(draft),
            "status": "unreviewed", "instructions": (
                "Review every rendering for identical actor, action, object, quantifier, "
                "modality, timing and condition, and natural English. Reject or mark uncertain "
                "if any reading materially changes meaning. Do not infer approval from syntax."),
            "counts": {"families": len(items), "renderings": len(renderings)}, "items": items}

def review_template(packet, reviewer_id):
    require(isinstance(reviewer_id, str) and reviewer_id.strip(), "Reviewer identity required")
    return {"schema": "BFL-potbot-typed-frame-review/1", "packetSha256": digest(packet),
            "reviewerId": reviewer_id, "ratings": [
                {"familyId": i["id"], "textSha256": c["textSha256"],
                 "meaning": None, "fluent": None}
                for i in packet["items"] for c in i["choices"]]}

def audit_reviews(packet, reviews, *, author_id):
    """Audit declared local reviews. Does not authenticate humans or grant approval."""
    require(isinstance(author_id, str) and author_id.strip(), "Author identity required")
    require(2 <= len(reviews) <= 16, "Two declared independent reviewers required")
    expected = {(i["id"], c["textSha256"]) for i in packet["items"] for c in i["choices"]}
    identities, votes = {author_id}, []
    for r in reviews:
        require(set(r) == {"schema", "packetSha256", "reviewerId", "ratings"}
                and r["schema"] == "BFL-potbot-typed-frame-review/1"
                and r["packetSha256"] == digest(packet), "Review packet mismatch")
        name = r["reviewerId"]
        require(isinstance(name, str) and name.strip() and name not in identities, "Reviewer independence declaration")
        identities.add(name)
        v = {}
        for x in r["ratings"]:
            require(set(x) == {"familyId", "textSha256", "meaning", "fluent"}, "Rating fields")
            key = (x["familyId"], x["textSha256"])
            require(key in expected and key not in v, "Unknown or duplicate rendering")
            require(x["meaning"] in ("equivalent", "changed", "uncertain", None)
                    and (x["fluent"] is None or type(x["fluent"]) is bool), "Rating values")
            v[key] = (x["meaning"], x["fluent"])
        votes.append(v)
    families = []
    for i in packet["items"]:
        counts = dict(accepted=0, rejected=0, unresolved=0)
        for c in i["choices"]:
            k = (i["id"], c["textSha256"])
            ratings = [v.get(k, (None, None)) for v in votes]
            if all(x == ("equivalent", True) for x in ratings):
                counts["accepted"] += 1
            elif any(x[0] == "changed" or x[1] is False for x in ratings):
                counts["rejected"] += 1
            else:
                counts["unresolved"] += 1
        families.append({"id": i["id"], "sourceSha256": i["sourceSha256"],
                         "renderingsSha256": i["renderingsSha256"], "counts": counts,
                         "unanimousComplete": counts["accepted"] == len(i["choices"])})
    return {"schema": "BFL-potbot-typed-frame-review-audit/1",
            "packetSha256": digest(packet), "reviewCount": len(votes), "families": families,
            "unanimousCompleteFamilies": sum(x["unanimousComplete"] for x in families),
            "reviewerIdentityVerified": False, "priorExposureExclusionVerified": False,
            "runtimeAdmissionGranted": False, "qualificationGranted": False}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--reviewer-id")
    args = parser.parse_args()
    packet = prepare(json.loads(DRAFT.read_text(encoding="utf-8")))
    result = review_template(packet, args.reviewer_id) if args.reviewer_id else packet
    with args.output.open("x", encoding="utf-8") as f:
        json.dump(result, f, indent=2, ensure_ascii=False, allow_nan=False)
        f.write("\n")
    print(packet["counts"])

if __name__ == "__main__":
    main()
