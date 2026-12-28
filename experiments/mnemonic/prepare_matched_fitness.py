"""Prepare the exact frozen vocabulary and pronunciation-only evidence, offline."""
import argparse
import hashlib
import importlib.metadata
import json
import re
from pathlib import Path

VERSION = "1.1.3"
DIGEST = "81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22"

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("frozen", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    import cmudict
    if importlib.metadata.version("cmudict") != VERSION or hashlib.sha256(cmudict.dict_string().encode()).hexdigest() != DIGEST:
        raise SystemExit("CMUdict pin mismatch")
    vocabulary = set()
    for file in ("minimized-mixed.genome.json", "baseline.genome.json"):
        genome = json.loads((args.frozen / file).read_text(encoding="utf-8"))
        for sentence in genome["resources"]["sentences"]:
            for node in sentence["graph"]["nodes"].values():
                for edge in node["edges"]:
                    vocabulary.update(edge["words"])
    words = sorted(vocabulary)
    if not words or len(words) > 50000 or any(not re.fullmatch("[a-z]{1,64}", w) for w in words):
        raise SystemExit("Unsupported vocabulary")
    raw = ("\n".join(words) + "\n").encode("ascii")
    dictionary = cmudict.dict()
    rows = {}
    for w in words:
        variants = dictionary.get(w, [])
        if not variants:
            continue
        phones = sorted({" ".join(p.rstrip("012") for p in v) for v in variants})
        syllables = max(sum(p[-1:].isdigit() for p in v) for v in variants)
        if syllables < 1:
            continue
        # zipf is a required structural field in the existing lexical evidence
        # schema, not measured frequency. No frequency/sensory objective or
        # frequency coverage is computed in this experiment.
        rows[w] = {"zipf": 0, "sensory": None, "syllables": syllables, "phones": phones}
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "vocabulary.txt").write_bytes(raw)
    evidence = {"schema": "BFL-lexical-evidence/0", "provenance": {
        "scope": "pronunciation-only; zipf placeholder unused",
        "sourceVersion": VERSION, "sourceSha256": DIGEST,
        "accent": "North American English", "vocabularyCount": len(words),
        "vocabularySha256": hashlib.sha256(raw).hexdigest()}, "words": rows}
    (args.output / "pronunciation.json").write_text(json.dumps(evidence, sort_keys=True, separators=(",", ":")) + "\n", encoding="utf-8")

if __name__ == "__main__":
    main()
