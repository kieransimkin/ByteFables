"""Public lexical expansion proposals. Never approve or register a codebook.

Reads the semantic seed/legacy JSONL export and uses the existing trained
semantic centroid model. Only regular plurals with exact CMUdict evidence
and WordNet morphology mapping back to the source noun are proposed.
WordNet morphology does NOT prove countability or sense compatibility.
"""
import argparse
import json
import re
import sys
from collections import Counter
import hashlib
import importlib.metadata

from semantic_lexicon import read_rows, semantic_features, fit, predict, resource_hash, evaluate


def regular_plural(word):
    if not re.fullmatch("[a-z]{3,62}", word) or re.search("(?:s|f|fe|o|um|us|is|on|a)$", word):
        return None
    if re.search("[^aeiou]y$", word):
        return word[:-1] + "ies"
    if re.search("(?:x|z|ch|sh)$", word):
        return word + "es"
    return word + "s"


def plural_candidates(rows, wn, pronunciations, vn, model):
    seen = set()
    existing = {r["word"] for r in rows if r["role"] == "nouns"}
    known = {r["word"] for r in rows if r["role"] == "nouns" and r["tags"]}
    stats = Counter()
    proposals = []
    for row in rows:
        if row["role"] != "nouns" or row.get("source") != "large-v1/en-GB":
            continue
        base = row["word"]
        stats["sourceNouns"] += 1
        plural = regular_plural(base)
        if not plural:
            stats["ruleExcluded"] += 1
            continue
        if plural in seen:
            stats["duplicates"] += 1
            continue
        seen.add(plural)
        if plural in known:
            stats["alreadySeed"] += 1
            continue
        if wn.morphy(base, "n") != base or not wn.synsets(base, pos="n"):
            stats["baseNotVerified"] += 1
            continue
        if wn.morphy(plural, "n") != base:
            stats["morphologyMismatch"] += 1
            continue
        if plural not in pronunciations or not pronunciations[plural]:
            stats["pronunciationMissing"] += 1
            continue
        ev = semantic_features(wn, vn, "nouns", plural)
        scores = predict(model, "nouns", ev)
        record = {"index": row["index"], "source": row["source"], "base": base,
                  "word": plural, "role": "nouns", "status": "needs-review",
                  "legacySpellingAttested": plural in existing,
                  "morphology": "wordnet-base-match", "pronunciation": "cmudict-exact-spelling",
                  "maxSyllables": max(sum(p[-1:].isdigit() for p in v) for v in pronunciations[plural]),
                  "synsets": ev["synsets"], "suggestions": scores}
        proposals.append(record)
        stats["proposals"] += 1
        stats["withTagSuggestion"] += bool(scores)
        stats["legacySpellingAttested"] += plural in existing
    return dict(sorted(stats.items())), proposals


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--jsonl", action="store_true", help="Emit public review-only proposals, including provenance")
    args = ap.parse_args()
    try:
        import cmudict
        from nltk.corpus import wordnet as wn, verbnet as vn
        wn.ensure_loaded()
        vn.ensure_loaded()
    except (ImportError, LookupError) as exc:
        raise SystemExit("Local cmudict, WordNet and VerbNet required; no automatic download") from exc
    rows = read_rows(sys.stdin)
    provenance = {"nltkVersion": importlib.metadata.version("nltk"), "wordnetVersion": wn.get_version(),
                  "wordnet": resource_hash(wn), "verbnet": resource_hash(vn),
                  "cmudictVersion": importlib.metadata.version("cmudict"),
                  "cmudictSha256": hashlib.sha256(cmudict.dict_string().encode()).hexdigest(),
                  "inputSha256": hashlib.sha256(json.dumps(rows, sort_keys=True, separators=(",", ":")).encode()).hexdigest()}
    seeds = [r for r in rows if r["tags"]]
    for row in seeds:
        row["evidence"] = semantic_features(wn, vn, row["role"], row["word"])
    model = fit(seeds)
    stats, proposals = plural_candidates(rows, wn, cmudict.dict(), vn, model)
    summary = {"type": "provenance", "model": "semantic-centroid-v0", "provenance": provenance,
               "stats": stats, "warning": "Review only; not proof of countability, familiarity or grammatical compatibility"}
    if args.jsonl:
        print(json.dumps(summary, sort_keys=True))
        for p in proposals:
            print(json.dumps(p, sort_keys=True))
    else:
        print(json.dumps(summary, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
