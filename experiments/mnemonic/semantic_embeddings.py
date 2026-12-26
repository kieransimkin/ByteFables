"""Build reproducible public lexical semantic embeddings, with no downloads.

Random indexing of WordNet sense/ancestor and VerbNet class evidence.
Not a contextual transformer, and not a disambiguated sense representation.
Uses only the supplied vocabulary, never ratings or real secret phrases.
"""
import argparse
import hashlib
import importlib.metadata
import json
import math
import re
import sys
from collections import Counter

from semantic_lexicon import POS, semantic_features, resource_hash

DIM = 64
SCALE = 127


def project(documents, dim=DIM):
    """Signed sparse hashing of weighted semantic evidence, then unit normalize.

    Each feature contributes to four independently hashed coordinates. IDF
    is computed over the public vocabulary, without labels or split outcomes.
    Stable sorting, fixed SHA256 mapping and signed int8 quantization.
    """
    if not isinstance(dim, int) or not 8 <= dim <= 256:
        raise ValueError("Invalid projection dimension")
    df = Counter(feature for fs in documents.values() for feature in sorted(set(fs)))
    n = len(documents)
    mapping = {}
    for feature, count in sorted(df.items()):
        digest = hashlib.sha256(("BFL-semantic-v0:" + feature).encode()).digest()
        weight = 1 + math.log((n + 1) / (count + 1))
        mapping[feature] = [(int.from_bytes(digest[3*i:3*i+2], "big") % dim,
                             weight * (1 if digest[3*i+2] & 1 else -1)) for i in range(4)]
    result = {}
    for word, fs in sorted(documents.items()):
        v = [0.0] * dim
        for feature in sorted(set(fs)):
            for j, weight in mapping[feature]:
                v[j] += weight
        norm = math.sqrt(sum(x*x for x in v))
        if norm:
            q = [max(-SCALE, min(SCALE, round(SCALE*x/norm))) for x in v]
            if any(q):
                result[word] = q
    return result


def word_evidence(wn, vn, word):
    # Pool all available lexical roles/senses. Avoid claiming context-aware
    # semantics; score sentence interactions in the downstream model instead.
    features = set()
    for role in sorted(POS):
        features.update(semantic_features(wn, vn, role, word)["features"])
    return sorted(features)


def read_vocabulary(stream):
    words = [line.rstrip("\r\n") for line in stream]
    if not words or len(words) > 50000 or words != sorted(set(words)) or any(not re.fullmatch("[a-z]{1,64}", w) for w in words):
        raise ValueError("Expected sorted unique lowercase public vocabulary (1..50000 words)")
    return words


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    try:
        from nltk.corpus import wordnet as wn, verbnet as vn
        wn.ensure_loaded()
        vn.ensure_loaded()
    except (ImportError, LookupError) as exc:
        raise SystemExit("Local NLTK WordNet and VerbNet required; no automatic downloads") from exc
    words = read_vocabulary(sys.stdin)
    docs = {word: word_evidence(wn, vn, word) for word in words}
    vectors = project(docs)
    out = {
        "schema": "BFL-semantic-embeddings/0",
        "dimension": DIM,
        "scale": SCALE,
        "method": "wordnet-verbnet-idf-signed-random-indexing-v0",
        "provenance": {
            "nltkVersion": importlib.metadata.version("nltk"),
            "wordnetVersion": wn.get_version(),
            "wordnet": resource_hash(wn),
            "verbnet": resource_hash(vn),
            "vocabularySha256": hashlib.sha256(("\n".join(words)+"\n").encode()).hexdigest(),
            "vocabularyCount": len(words),
            "embeddedCount": len(vectors),
        },
        "vectors": vectors,
    }
    print(json.dumps(out, sort_keys=True, separators=(",", ":")))


if __name__ == "__main__":
    main()
