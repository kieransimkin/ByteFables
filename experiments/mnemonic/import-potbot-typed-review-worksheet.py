"""Reconstruct review decisions from the frozen public worksheet, without admission."""
from __future__ import annotations

import argparse
from collections import Counter
import csv
import hashlib
import importlib.util
import io
import json
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    "export_audit", Path(__file__).with_name("audit-potbot-typed-review-export.py"))
_audit = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_audit)

EDITABLE = ("decision", "reason", "reviewer", "reviewEvidence")
IDENTITY = ("packetSha256", "planSha256")
IMMUTABLE = tuple(k for k in _audit.FIELDS if k not in EDITABLE)
DECISIONS = ("accept", "reject", "uncertain")
MAX_BYTES = 2 * 1024 * 1024


def need(ok, message):
    if not ok:
        raise ValueError(message)


def key(row):
    return tuple(row[k] for k in IDENTITY)


def parse_worksheet(raw, expected):
    need(len(raw) <= MAX_BYTES, "Worksheet too large")
    text = raw.decode("utf-8-sig")
    need("\x00" not in text, "NUL in worksheet")
    reader = csv.DictReader(io.StringIO(text, newline=""), strict=True)
    need(reader.fieldnames == list(_audit.FIELDS), "Worksheet header differs")
    originals = {key(row): row for row in expected}
    found = {}
    for row in reader:
        need(set(row) == set(_audit.FIELDS) and
             all(type(v) is str for v in row.values()), "Malformed worksheet row")
        ident = key(row)
        need(ident in originals and ident not in found, "Unknown or duplicate worksheet row")
        need(all(row[k] == originals[ident][k] for k in IMMUTABLE),
             "Immutable worksheet cell differs")
        decision = row["decision"]
        need(decision in ("", *DECISIONS), "Unknown decision")
        need(all(len(row[k]) <= 4096 for k in EDITABLE), "Review cell too long")
        if decision:
            need(all(row[k].strip() for k in EDITABLE), "Decided row lacks reason or provenance")
        else:
            need(all(not row[k] for k in EDITABLE), "Undecided row contains partial review")
        found[ident] = row
    need(set(found) == set(originals), "Missing worksheet rows; retain blank rows")
    return found


def import_worksheet(export_raw, worksheet_raw):
    """Validate and retain all decisions in canonical order, even rejected ones.

    One review identity/evidence reference per packet; review provenance is
    explicitly unverified. A fully accepted packet is only a candidate for the
    existing host verification gate, not an admitted source.
    """
    data = _audit.load(export_raw)
    _, original = _audit.audit(data)
    found = parse_worksheet(worksheet_raw, original)
    families = []
    totals = Counter()
    for item in data["packets"]:
        packet = item["packet"]
        review = item["review"]
        packet_sha = review["packetSha256"]
        identities = set()
        decisions = []
        counts = Counter()
        for rendering in packet["renderings"]:
            plan = rendering["plan"]
            row = found[(packet_sha, _audit.digest(plan))]
            decision = row["decision"]
            if decision:
                identities.add((row["reviewer"], row["reviewEvidence"]))
            decisions.append({"plan": plan, "decision": decision or None,
                              "reason": row["reason"] or None})
            counts[decision or "pending"] += 1
        need(len(identities) <= 1, "Mixed reviewer/evidence within one packet")
        reviewer, evidence = next(iter(identities), (None, None))
        review = {**review, "reviewer": reviewer, "reviewEvidence": evidence,
                  "decisions": decisions}
        status = ("blocked_reject" if counts["reject"] else
                  "blocked_uncertain" if counts["uncertain"] else
                  "pending" if counts["pending"] else "awaiting_provenance_verification")
        families.append({
            "family": packet["family"], "packetSha256": packet_sha,
            "status": status, "review": review, "reviewSha256": _audit.digest(review),
            "counts": {k: counts[k] for k in (*DECISIONS, "pending")},
            "provenanceVerified": False, "admitted": False,
        })
        totals.update(counts)
    return {
        "schema": "BFL-potbot-typed-review-worksheet-import/1",
        "exportSha256": _audit.EXPORT_SHA,
        "worksheetSha256": hashlib.sha256(worksheet_raw).hexdigest(),
        "counts": {k: totals[k] for k in (*DECISIONS, "pending")},
        "familyStatusCounts": dict(sorted(Counter(f["status"] for f in families).items())),
        "candidateFamilies": [f["family"] for f in families
                              if f["status"] == "awaiting_provenance_verification"],
        "families": families, "provenanceVerified": False, "admittedSources": 0,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    parser.add_argument("worksheet", type=Path)
    args = parser.parse_args()
    with args.worksheet.open("rb") as handle:
        raw = handle.read(MAX_BYTES + 1)
    report = import_worksheet(args.export.read_bytes(), raw)
    print(json.dumps(report, ensure_ascii=False, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
