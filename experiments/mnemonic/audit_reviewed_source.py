"""Audit explicit lexical review decisions against the actual proposal run.

This reports whether a reviewed queue word had evidence in the recorded run;
author-created additions remain separate. Rejected entries are negative
role/tag evidence, not globally banned words. No automatic approval.
"""
import argparse
import json
from collections import Counter
from pathlib import Path

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("review")
    p.add_argument("proposals")
    args = p.parse_args()
    review = json.loads(Path(args.review).read_text(encoding="utf-8"))
    if review["schema"] != "BFL-source-review/1":
        raise ValueError("Invalid review schema")
    with open(args.proposals, encoding="utf-8") as f:
        provenance = json.loads(next(f))
        if provenance.get("type") != "provenance":
            raise ValueError("Missing research provenance")
        proposals = {(r["role"], r["word"]): r for r in map(json.loads, f)}
    counts = Counter()
    missing = []
    records = []
    for decision in review["decisions"]:
        r = proposals.get((decision["role"], decision["word"]))
        source = "queue" if decision["source"].startswith("source-research-run-") else "authored"
        counts[source + ":" + decision["decision"]] += 1
        # Authored additions may happen to have corpus evidence too, but
        # their provenance is not silently replaced with corpus selection.
        if r:
            counts[source + ":evidence"] += 1
        if source == "queue" and not r:
            missing.append([decision["role"], decision["tag"], decision["word"]])
        records.append({**decision, "evidence": None if not r else {
            "zipf": r["zipf"], "maxSyllables": r["maxSyllables"],
            "primaryLexname": r["primaryLexname"], "senseCount": r["senseCount"],
            "frameIds": r["frameIds"], "normWord": r["normWord"], "sensory": r["sensory"]}})
    print(json.dumps({"schema": "BFL-source-review-audit/1", "counts": dict(counts), "missingQueueEvidence": missing,
                      "records": records, "provenance": provenance,
                      "warning": "Editorial choices, not independent human review. Frequency-derived fields retain source attribution and applicable CC BY-SA 4.0 terms."}, indent=2))
    if missing:
        raise SystemExit("Queue review decisions missing evidence")

if __name__ == "__main__":
    main()
