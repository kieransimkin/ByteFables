"""Build auditable activity anchors inside the frozen short-grammar vocabulary.

Exact authored tokens, primary verb-sense matches, and one-hop troponyms.
Surface matches do not establish the intended sense or canonical events.
"""
import argparse
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
from nltk.corpus import wordnet as wn

BASE = "b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117"
def canonical(x):
    return json.dumps(x, sort_keys=True, separators=(",", ":"), ensure_ascii=False)

def build(vocab, pack, wordnet):
    if pack["schema"] != "BFL-bass-ben-finite-action-openings/1":
        raise ValueError("Unexpected activity pack")
    @lru_cache(maxsize=None)
    def primary(surface):
        # WordNet performs morphological analysis for inflected verb forms.
        senses = wordnet.synsets(surface, pos=wordnet.VERB)
        return senses[0] if senses else None
    groups = []
    for group in pack["groups"]:
        forms = sorted({w for pair in group["forms"] for w in pair})
        roots = {}
        unresolved = []
        for w in forms:
            s = primary(w)
            if s is None:
                unresolved.append(w)
            else:
                roots.setdefault(s.name(), []).append(w)
        authored = set(forms) & vocab
        synonyms, related, decisions = set(authored), set(authored), []
        for w in sorted(vocab):
            s = primary(w)
            if w in authored:
                decisions.append({"word": w, "method": "authored", "sense": s.name() if s else None})
            elif s and s.name() in roots:
                synonyms.add(w)
                related.add(w)
                decisions.append({"word": w, "method": "primary-synset", "sense": s.name(), "root": s.name()})
            elif s:
                parents = sorted({p.name() for p in s.hypernyms()} & roots.keys())
                if parents:
                    related.add(w)
                    decisions.append({"word": w, "method": "one-hop-troponym", "sense": s.name(), "root": parents[0]})
        assert authored <= synonyms <= related <= vocab
        groups.append({"setting": group["setting"], "authored": sorted(authored),
                       "synset": sorted(synonyms), "troponym": sorted(related),
                       "roots": roots, "unresolved": unresolved, "decisions": decisions})
    return groups

def main():
    p = argparse.ArgumentParser()
    p.add_argument("genome"); p.add_argument("pack"); p.add_argument("output")
    a = p.parse_args()
    raw = Path(a.genome).read_bytes()
    source = json.loads(raw)
    if sha256(canonical(source).encode()).hexdigest() != BASE:
        raise ValueError("Unexpected frozen genome")
    pack_raw = Path(a.pack).read_bytes()
    graph = source["resources"]["sentences"][0]["graph"]
    vocab = {w for n in graph["nodes"].values() for e in n["edges"] for w in e["words"]}
    if wn.get_version() != "3.0":
        raise ValueError("Unexpected WordNet version")
    groups = build(vocab, json.loads(pack_raw), wn)
    report = {"schema": "BFL-glimmerfable-action-anchors/1", "baseId": BASE,
              "baseSha256": sha256(raw).hexdigest(), "actionPackSha256": sha256(pack_raw).hexdigest(),
              "wordnetVersion": wn.get_version(), "vocabulary": len(vocab), "groups": groups,
              "limitations": "Primary verb senses and one-hop hypernym membership only; no context disambiguation, role-frame or canon validation."}
    Path(a.output).write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({"groups": [{"setting": g["setting"], **{k: len(g[k]) for k in ("authored", "synset", "troponym", "unresolved")}} for g in groups]}, indent=2))

if __name__ == "__main__":
    main()
