"""Local semantic classifier for public ByteFables lexical annotation proposals.

Input: JSONL from node experiments/mnemonic/audit-lexicons.mjs --jsonl.
Optional local NLTK WordNet and VerbNet resources. No automatic downloads.
Neither this model nor its predictions enter a registered decoder.
"""
import argparse
import hashlib
import importlib.metadata
import json
import math
import re
import sys
from collections import Counter, defaultdict

POS = {"nouns": "n", "verbs": "v", "gerunds": "v", "adjectives": "a", "adverbs": "r"}


def semantic_features(wordnet, verbnet, role, word):
    pos = POS[role]
    lemma = wordnet.morphy(word, pos) or word
    synsets = wordnet.synsets(word, pos=pos)
    features = set()
    # Keep senses separate in evidence; a lexical hit is not a sense decision.
    for s in synsets:
        features.add("syn:" + s.name())
        features.add("lex:" + s.lexname())
        frontier = {s}
        visited = {s}
        for depth in range(1, 5):
            frontier = {h for node in frontier for h in node.hypernyms() + node.instance_hypernyms()} - visited
            if not frontier:
                break
            visited.update(frontier)
            features.update("hyp:" + h.name() for h in frontier)
        features.update("similar:" + h.name() for h in s.similar_tos())
    classes = sorted(set(verbnet.classids(lemma=lemma))) if pos == "v" else []
    features.update("vn:" + c for c in classes)
    return {"lemma": lemma, "synsets": sorted(s.name() for s in synsets),
            "verbnetClasses": classes, "features": sorted(features)}


def fit(rows):
    """Train role-specific inverse-document-frequency weighted tag centroids."""
    docs = defaultdict(list)
    for row in rows:
        if row["tags"]:
            docs[row["role"]].append(row)
    model = {}
    for role, entries in docs.items():
        df = Counter(f for row in entries for f in sorted(set(row["evidence"]["features"])))
        weights = {f: 1 + math.log((len(entries) + 1) / (n + 1)) for f, n in df.items()}
        sums = defaultdict(Counter)
        supports = Counter()
        for row in entries:
            fs = sorted(set(row["evidence"]["features"]))
            for tag in sorted(set(row["tags"])):
                supports[tag] += 1
                sums[tag].update(fs)
        centroids = {}
        for tag, support in supports.items():
            weighted = {f: n / support * weights[f] for f, n in sums[tag].items()}
            norm = math.sqrt(sum(x*x for x in weighted.values()))
            centroids[tag] = (weighted, norm)
        model[role] = (weights, centroids, supports)
    return model


def predict(model, role, evidence, limit=3):
    if role not in model:
        return []
    weights, centroids, supports = model[role]
    vector = {f: weights[f] for f in sorted(set(evidence["features"])) if f in weights}
    norm = math.sqrt(sum(x*x for x in vector.values()))
    if not norm:
        return []  # Abstain rather than invent a semantic label.
    results = []
    for tag, (centroid, cnorm) in centroids.items():
        score = sum(v * centroid.get(f, 0) for f, v in vector.items()) / (norm * cnorm) if cnorm else 0
        if score > 0:
            results.append({"tag": tag, "similarity": score, "support": supports[tag]})
    return sorted(results, key=lambda r: (-r["similarity"], -r["support"], r["tag"]))[:limit]


def fold(row):
    # Same WordNet base lemma always in the same fold, including across roles.
    return int.from_bytes(hashlib.sha256(row["evidence"]["lemma"].encode()).digest()[:4], "big") % 5


def evaluate(rows):
    labelled = [r for r in rows if r["tags"]]
    counts = defaultdict(Counter)
    for i in range(5):
        train = [r for r in labelled if fold(r) != i]
        model = fit(train)
        for r in labelled:
            if fold(r) != i:
                continue
            c = counts[r["role"]]
            c["n"] += 1
            tags = set(r["tags"])
            p = predict(model, r["role"], r["evidence"])
            c["abstentions"] += not p
            c["top1"] += bool(p and p[0]["tag"] in tags)
            c["top3"] += any(t["tag"] in tags for t in p)
            supports = model.get(r["role"], ({}, {}, {}))[2]
            prior = min(supports, key=lambda t: (-supports[t], t)) if supports else None
            c["priorTop1"] += prior in tags
    return {role: dict(counts[role]) for role in sorted(counts)}


def resource_hash(reader):
    # Hash corpus file contents by sorted file IDs, with unambiguous framing.
    # NLTK PathPointer.open() with no encoding yields bytes, even from a zip.
    h = hashlib.sha256()
    files = sorted(reader.fileids())
    for name in files:
        with reader.root.join(name).open() as f:
            b = f.read()
        if not isinstance(b, bytes):
            raise ValueError("Expected raw corpus bytes")
        key = name.encode()
        h.update(len(key).to_bytes(4, "big") + key + len(b).to_bytes(8, "big") + b)
    return {"fileCount": len(files), "sha256": h.hexdigest()}


def read_rows(stream):
    rows = []
    seen = set()
    for line in stream:
        r = json.loads(line)
        role, word, tags = r["role"], r["word"], r["tags"]
        if role not in POS or not re.fullmatch("[a-z]+", word) or not isinstance(tags, list) or any(not isinstance(t, str) or not t for t in tags):
            raise ValueError("Invalid lexical row")
        key = (role, word)
        if key in seen:
            raise ValueError("Duplicate role/word")
        seen.add(key)
        rows.append(r)
    if not rows or not any(r["tags"] for r in rows):
        raise ValueError("No labelled lexical seeds")
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--jsonl", action="store_true", help="Emit review-only proposals with semantic evidence")
    args = parser.parse_args()
    try:
        from nltk.corpus import wordnet as wn, verbnet as vn
        wn.ensure_loaded()
        vn.ensure_loaded()
    except (ImportError, LookupError) as exc:
        raise SystemExit("Local NLTK WordNet and VerbNet corpora required; no automatic download") from exc
    rows = read_rows(sys.stdin)
    provenance = {"nltkVersion": importlib.metadata.version("nltk"), "wordnetVersion": wn.get_version(),
                  "wordnet": resource_hash(wn), "verbnet": resource_hash(vn),
                  "inputSha256": hashlib.sha256(json.dumps(rows, sort_keys=True, separators=(",", ":")).encode()).hexdigest()}
    for r in rows:
        r["evidence"] = semantic_features(wn, vn, r["role"], r["word"])
    model = fit(rows)
    evaluation = evaluate(rows)
    if args.jsonl:
        print(json.dumps({"type": "provenance", "model": "semantic-centroid-v0", "provenance": provenance,
                          "evaluation": evaluation}))
        for r in rows:
            result = dict(r)
            result["status"] = "seed" if r["tags"] else "needs-review"
            result["suggestions"] = [] if r["tags"] else predict(model, r["role"], r["evidence"])
            print(json.dumps(result, sort_keys=True))
    else:
        print(json.dumps({"model": "semantic-centroid-v0", "provenance": provenance, "evaluation": evaluation,
                          "rows": len(rows), "withEvidence": sum(bool(r["evidence"]["features"]) for r in rows)}, indent=2))


if __name__ == "__main__":
    main()
