"""Generate separate experimental language packs from the FULL review queue.

Never auto-register a decoder or claim that WordNet frames prove idiomatic
English. All derived packs are explicit, versioned research hypotheses.
"""
import argparse
import hashlib
import importlib.metadata
import json
import math
from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path

from source_research import load_norms, LANCASTER_SHA, phonetic

# Restrict lexical generalisation to named semantic subtrees. A missing
# WordNet sense ID is reported and never replaced by a broader generic root.
ROOTS = {
    "records:actor": ["clerk.n.01", "writer.n.01", "scholar.n.01", "accountant.n.01", "editor.n.01", "librarian.n.01", "lawyer.n.01", "journalist.n.01", "administrator.n.01"],
    "inspection:actor": ["craftsman.n.01", "technician.n.01", "engineer.n.01", "mechanic.n.02", "repairman.n.01", "inspector.n.01", "artisan.n.01", "builder.n.02"],
    "laboratory:actor": ["scientist.n.01", "chemist.n.01", "biologist.n.01", "medical_practitioner.n.01", "physician.n.01", "research_worker.n.01", "technician.n.01"],
    "records:target": ["document.n.01", "written_communication.n.01", "publication.n.01", "record.n.01", "statement.n.01", "message.n.02"],
    "inspection:target": ["device.n.01", "equipment.n.01", "tool.n.01", "container.n.01", "structure.n.01", "component.n.03", "instrument.n.01", "fixture.n.01"],
    "laboratory:target": ["substance.n.01", "chemical.n.01", "sample.n.01", "compound.n.02", "material.n.01", "specimen.n.01"],
}
INANIMATE = {"noun.artifact", "noun.object", "noun.plant", "noun.food"}
ANIMATE = {"noun.person", "noun.animal"}
SOCIAL = {"verb.communication", "verb.social", "verb.emotion", "verb.competition", "verb.cognition"}
GENERIC_VERBS = set("be have do make take get go come put use let set give say see know think find tell seem feel become leave keep mean include continue remain call work try consider decide relate learn establish propose force".split())
FUNCTION_WORDS = set("a an the all any both each either neither no none some one two three four five six seven eight nine ten first second third more most much less least few many several other another next last former latter same such only just even very quite rather too enough own every mere main sheer further later earlier present absent certain possible various whole half double single top back side right left public private".split())
# Review rejections are role-specific; preserve them in every profile.
def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def sorted_words(xs):
    return sorted(set(xs))

def build(proposals, source, wn, evidence):
    rejected = {(r["tag"], r["word"]) for r in source["rejected"]}
    by_word = defaultdict(list)
    for p in proposals:
        by_word[p["word"]].append(p)
    missing = []
    roots = {}
    for key, ids in ROOTS.items():
        roots[key] = set()
        for ident in ids:
            try:
                roots[key].add(wn.synset(ident).name())
            except Exception:
                missing.append(ident)

    @lru_cache(maxsize=None)
    def ancestors(name):
        s = wn.synset(name)
        return frozenset({s.name(), *(x.name() for path in s.hypernym_paths() for x in path)})

    @lru_cache(maxsize=None)
    def adjective_cluster(name):
        s = wn.synset(name)
        return frozenset({s.name(), *(x.name() for x in s.similar_tos()), *(x.name() for x in s.also_sees())})

    @lru_cache(maxsize=None)
    def anchor_senses(word, pos):
        # Anchor only the first matching role sense; no expansion via every
        # possible meaning of a polysemous word.
        senses = wn.synsets(word, pos=pos)
        return senses[0] if senses else None

    abs_base = source["absurd"]
    adj_anchors = set()
    for word in abs_base["modifiers"]:
        s = anchor_senses(word, "a")
        if s:
            adj_anchors.update(adjective_cluster(s.name()))
    verb_anchors = {}
    for g in source["diligent"]["groups"]:
        verb_anchors[g["id"]] = {s.name() for w in g["verbs"] if (s := anchor_senses(w, "v"))}
    selected = defaultdict(set)
    stats = Counter()
    def add(tag, p):
        if (tag, p["word"]) not in rejected:
            selected[tag].add(p["word"])

    for p in proposals:
        word, lemma, role = p["word"], p["lemma"], p["role"]
        if p["maxSyllables"] > 3 or p["zipf"] < 2.5:
            continue
        stats["shortFrequentCandidates"] += 1
        s = wn.synset(p["primarySense"])
        if role == "nouns":
            # Require actual non-identical plural morphology and a primary
            # lexical role. This is still not a countability proof.
            if word == lemma or wn.morphy(word, "n") != lemma:
                continue
            primary = s.lexname()
            if primary in INANIMATE:
                add("absurd:actor", p)
            if primary in ANIMATE:
                add("absurd:target", p)
            a = ancestors(s.name())
            for key, rs in roots.items():
                suffix = key.split(":")[-1]
                if ((suffix == "actor" and primary == "noun.person") or
                    (suffix == "target" and primary != "noun.person" and primary != "noun.animal")) and a & rs:
                    add("diligent:" + key, p)
        elif role == "verbs":
            # Do not pool frames from different senses, unlike the broad
            # review queue. Check the primary synset's matching lemma only.
            frames = {f for l in s.lemmas() if l.name() == lemma for f in l.frame_ids()}
            if lemma in GENERIC_VERBS or not frames:
                continue
            if s.lexname() in SOCIAL and frames & {9, 10}:
                add("absurd:action", p)
            if frames & {8, 11}:
                a = ancestors(s.name())
                for group, anchors in verb_anchors.items():
                    if a & anchors:
                        add("diligent:" + group + ":action", p)
        elif role == "adjectives":
            # Shared first-sense adjective cluster with authored descriptors,
            # excluding determiner/numeral-like forms. No unrestricted POS
            # tagging or inference from a frequency score.
            if word not in FUNCTION_WORDS and adjective_cluster(s.name()) & adj_anchors:
                add("absurd:modifier", p)
    def accept(word, tag, tier, is_seed=False):
        if (tag, word) in rejected:
            return False
        if tier == "wide":
            return True
        e = evidence.get(word, {})
        if e.get("zipf", 0) < (3.2 if tier == "familiar" else 2.5) or e.get("syllables") is None or e["syllables"] > (2 if tier == "familiar" else 3):
            return False
        # Sensory evidence is word/lemma-level, not a sense-level rating.
        return tier != "sensory" or tag.endswith(":action") or (e.get("sensory") is not None and e["sensory"] >= 3.0)
    def expand(base, tag, tier):
        return sorted_words(w for w in set(base) | selected[tag] if accept(w, tag, tier))
    profiles = []
    for tier in ["wide", "familiar", "sensory"]:
        if tier == "sensory" and not any(v.get("sensory") is not None for v in evidence.values()):
            continue
        actors = expand(abs_base["actors"], "absurd:actor", tier)
        objects = [w for w in expand(abs_base["objects"], "absurd:target", tier) if w not in actors]
        verbs = [w for w in expand(abs_base["verbs"], "absurd:action", tier) if w not in actors and w not in objects]
        mods = [w for w in expand(abs_base["modifiers"], "absurd:modifier", tier) if w not in actors and w not in objects and w not in verbs]
        if min(len(actors), len(objects), len(verbs), len(mods)) < 2:
            raise ValueError("Insufficient experimental absurdity vocabulary: " + tier)
        profiles.append({"id": "corpus-absurd-" + tier, "mode": "absurd", "modifiers": mods, "groups": [
            {"id": "personification", "actors": actors, "verbs": verbs, "objects": objects, "objectMods": mods}]})
    d = source["diligent"]
    seen = set(d["modifiers"])
    groups = []
    for g in d["groups"]:
        prefix = "diligent:" + g["id"] + ":"
        actors = [w for w in expand(g["actors"], prefix + "actor", "wide") if w not in seen]
        seen.update(actors)
        verbs = expand(g["verbs"], prefix + "action", "wide")
        objects = expand(g["objects"], prefix + "target", "wide")
        groups.append({"id": g["id"], "actors": actors, "verbs": verbs, "objects": objects,
                       "objectMods": [w for w in g["objectMods"] if w not in objects]})
    profiles.append({"id": "corpus-diligent-wide", "mode": "diligent", "modifiers": d["modifiers"], "groups": groups})
    return profiles, {"filterCounts": dict(stats), "eligibleByRole": {k: len(v) for k, v in sorted(selected.items())},
                      "missingRootIds": sorted(set(missing)), "usedRootIds": {k: sorted(v) for k, v in roots.items()}}

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--proposals", required=True)
    ap.add_argument("--source", required=True)
    ap.add_argument("--norms")
    ap.add_argument("--packs", required=True)
    ap.add_argument("--evidence", required=True)
    args = ap.parse_args()
    import cmudict
    import wordfreq
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    source = read_json(args.source)
    if source["schema"] != "BFL-source-pack-input/0":
        raise ValueError("Invalid reviewed baseline")
    with open(args.proposals, encoding="utf-8") as f:
        provenance = json.loads(next(f))
        if provenance.get("type") != "provenance":
            raise ValueError("Missing corpus provenance")
        proposals = list(map(json.loads, f))
    norms, norm_info = load_norms(args.norms, LANCASTER_SHA) if args.norms else ({}, {"status": "unavailable"})
    pron = cmudict.dict()
    # Include the entire public founder vocabulary and queue surfaces, so
    # new/pruned/crossed genomes can be scored on the exact same evidence.
    words = sorted_words([*source["vocabulary"], *(p["word"] for p in proposals)])
    lemmas = defaultdict(set)
    for p in proposals:
        lemmas[p["word"]].add(p["lemma"])
    evidence = {}
    for word in words:
        phone = phonetic(pron, word)
        if phone and phone['maxSyllables'] < 1:
            phone = None
        norm_word = word if word in norms else None
        if norm_word is None:
            base = lemmas[word] or {m for pos in "nvar" if (m := wn.morphy(word, pos)) and m != word}
            if len(base) == 1:
                candidate = next(iter(base))
                if candidate in norms:
                    norm_word = candidate
        z = wordfreq.zipf_frequency(word, "en", wordlist="best")
        evidence[word] = {"zipf": z, "syllables": phone["maxSyllables"] if phone else None,
                          "phones": phone["phoneKeys"] if phone else [],
                          "sensory": norms[norm_word].get("perceptual") if norm_word else None,
                          "normWord": norm_word}
    profiles, diagnostics = build(proposals, source, wn, evidence)
    meta = {"proposalSha256": sha(args.proposals), "sourceSha256": sha(args.source),
            "wordnetVersion": wn.get_version(), "wordfreqVersion": importlib.metadata.version("wordfreq"),
            "cmudictVersion": importlib.metadata.version("cmudict"), "lancaster": norm_info,
            "sourceProvenance": provenance}
    packs = {"schema": "BFL-corpus-packs/0", "provenance": meta, "profiles": profiles,
             "warning": "Automatically constrained research proposals, not independently reviewed lexicons."}
    table = {"schema": "BFL-lexical-evidence/0", "provenance": meta, "words": evidence}
    for path, data in [(args.packs, packs), (args.evidence, table)]:
        Path(path).write_text(json.dumps(data, sort_keys=True, separators=(",", ":")) + "\n", encoding="utf-8")
    print(json.dumps({"schema": "BFL-corpus-pack-build/0", "diagnostics": diagnostics,
                      "evidenceWords": len(evidence), "sensoryCoverage": sum(e["sensory"] is not None for e in evidence.values()),
                      "pronunciationCoverage": sum(e["syllables"] is not None for e in evidence.values()),
                      "profiles": [{"id": p["id"], "modifiers": len(p["modifiers"]), "groups": [
                          {"id": g["id"], **{k: len(g[k]) for k in ["actors", "verbs", "objects", "objectMods"]}} for g in p["groups"]]} for p in profiles],
                      "packsSha256": sha(args.packs), "evidenceSha256": sha(args.evidence)}, indent=2))

if __name__ == "__main__":
    main()
