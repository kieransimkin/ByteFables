"""Project the pinned local CMUdict onto a frozen grammar vocabulary; no network."""
import argparse
import hashlib
import importlib.metadata
import json
import re
from collections import defaultdict
from pathlib import Path

VERSION = "1.1.3"
DIGEST = "81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22"
TOKEN = re.compile(r"[a-z]{1,64}\Z")

def project(vocabulary, dictionary):
    vocab = set(vocabulary)
    if not vocab or any(not TOKEN.fullmatch(w) for w in vocab):
        raise ValueError("Invalid vocabulary")
    def phones(p):
        return tuple(x.rstrip("012") for x in p)
    groups = defaultdict(set)
    for word in vocab:
        for variant in dictionary.get(word, []):
            groups[phones(variant)].add(word)
    mapping = {}
    for word, variants in sorted(dictionary.items()):
        if not TOKEN.fullmatch(word):
            continue
        alternatives = set()
        for variant in variants:
            alternatives.update(groups.get(phones(variant), ()))
        alternatives.discard(word)
        if alternatives:
            mapping[word] = sorted(alternatives)
    return mapping

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("genome", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    import cmudict
    if importlib.metadata.version("cmudict") != VERSION or hashlib.sha256(cmudict.dict_string().encode()).hexdigest() != DIGEST:
        raise SystemExit("CMUdict pin mismatch")
    graph = json.loads(args.genome.read_text())["resources"]["sentences"][0]["graph"]
    words = sorted({w for n in graph["nodes"].values() for e in n["edges"] for w in e["words"]})
    dictionary = cmudict.dict()
    mapping = project(words, dictionary)
    report = {"schema":"BFL-homophone-index/1","sourceVersion":VERSION,"sourceSha256":DIGEST,
              "accent":"North American English","vocabularySha256":hashlib.sha256(("\n".join(words)+"\n").encode("ascii")).hexdigest(),
              "vocabularySize":len(words),"pronouncedVocabularySize":sum(w in dictionary for w in words),
              "alternatives":mapping}
    args.output.write_text(json.dumps(report,sort_keys=True,indent=2)+"\n",encoding="utf-8")

if __name__ == "__main__":
    main()
