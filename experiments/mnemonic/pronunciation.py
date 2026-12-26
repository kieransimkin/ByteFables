"""Regenerate the frozen phonetic projection using local CMUdict only.

Usage: node experiments/mnemonic/export-vocabulary.mjs | python experiments/mnemonic/pronunciation.py
No live entropy, downloads, or secret material. Output is a research manifest.
"""
import argparse
import hashlib
import importlib.metadata
import json
import sys
from collections import Counter, defaultdict


def close(a, b):
    """Levenshtein distance <= 1 for sequences of phones."""
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) == len(b):
        return sum(x != y for x, y in zip(a, b)) <= 1
    if len(a) > len(b):
        a, b = b, a
    return any(a == b[:i] + b[i + 1:] for i in range(len(b)))


def audit(words, dictionary, version, digest):
    words = sorted(set(words))
    if not words or any(not w.isascii() or not w.isalpha() or not w.islower() for w in words):
        raise ValueError("Expected lowercase ASCII tokens")
    protected = ["before", "after"]
    if not set(protected) <= set(words):
        raise ValueError("Missing fixed grammar words")
    pronunciations = {}
    syllables = {}
    groups = defaultdict(set)
    missing = []
    for w in words:
        variants = dictionary.get(w, [])
        if not variants:
            missing.append(w)
            continue
        phones = sorted(set(tuple(x.rstrip("012") for x in p) for p in variants))
        pronunciations[w] = phones
        syllables[w] = max(sum(x[-1:].isdigit() for x in p) for p in variants)
        for p in phones:
            groups[p].add(w)
    if set(protected) & set(missing):
        raise ValueError("Fixed token missing from pronunciation data")
    ordered = sorted(pronunciations, key=lambda w: (w not in protected, syllables[w], len(w), w))
    kept = []
    near = []
    for w in ordered:
        if any(close(p, q) for v in kept for p in pronunciations[w] for q in pronunciations[v]):
            near.append(w)
        else:
            kept.append(w)
    short = [w for w in words if w not in syllables or syllables[w] > 2]
    if set(protected) & set(near + short):
        raise ValueError("Fixed tokens cannot meet phonetic projection")
    return {
        "schema": "bfm-phonetic-audit-v0",
        "sourceCount": len(words),
        "sourceSha256": hashlib.sha256(("\n".join(words) + "\n").encode("ascii")).hexdigest(),
        "cmudictVersion": version,
        "cmudictSha256": digest,
        "accent": "North American English",
        "protectedWords": protected,
        "missing": missing,
        "nearExcluded": sorted(near),
        "shortExcluded": short,
        "exactHomophoneGroups": [list(g) for g in sorted(set(tuple(sorted(g)) for g in groups.values() if len(g) > 1))],
        "syllableHistogram": dict(sorted(Counter(syllables.values()).items())),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", help="Compare regenerated manifest with this JSON")
    args = parser.parse_args()
    try:
        import cmudict
    except ImportError as exc:
        raise SystemExit("Install local cmudict==1.1.3; no automatic download") from exc
    version = importlib.metadata.version("cmudict")
    digest = hashlib.sha256(cmudict.dict_string().encode()).hexdigest()
    result = audit(sys.stdin.read().split(), cmudict.dict(), version, digest)
    # JSON object keys for histograms are strings on disk.
    result = json.loads(json.dumps(result))
    if args.check:
        with open(args.check, encoding="utf8") as f:
            expected = json.load(f)
        if result != expected:
            raise SystemExit("Pronunciation source, projection or manifest differs")
        print("Frozen pronunciation manifest reproduced")
    else:
        print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
