"""Build action-conditioned corpus profiles from the earlier wide packs.

Exact sense/role policy, not a general NLP or safety classifier. New automatic
words remain research-only. The prior pack is never overwritten.
"""
import argparse
import hashlib
import json
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path

from build_corpus_packs import sha, read_json

ANIMATE_FRAMES = {9, 10}
INANIMATE_FRAMES = {8, 11}
INANIMATE = {"noun.artifact", "noun.object", "noun.food", "noun.plant"}
FLAG = re.compile(r"\b(?:derogatory|disparaging|offensive|pejorative|ethnic slur|racial slur|term of abuse|contemptuous)\b", re.I)

def sorted_words(xs):
    return sorted(set(xs))

def build(packs, evidence, source, policy, wn):
    if packs["schema"] != "BFL-corpus-packs/0" or policy["schema"] != "BFL-valency-policy/1":
        raise ValueError("Expected original wide pack and versioned policy")
    table = evidence["words"]
    profiles = {p["id"]: p for p in packs["profiles"]}
    exclusions = {k: set(v) for k, v in policy["roleExclusions"].items()}
    rejected = {(r["tag"], r["word"]) for r in source["rejected"]}
    invariant = set(policy["invariantPlurals"])
    counts = Counter()
    missing = set()
    evidence_rows = []

    @lru_cache(maxsize=None)
    def senses(word, pos):
        return tuple(wn.synsets(word, pos=pos))

    @lru_cache(maxsize=None)
    def ancestors(ident):
        s = wn.synset(ident)
        return frozenset({s.name(), *(a.name() for path in s.hypernym_paths() for a in path)})

    @lru_cache(maxsize=None)
    def root_set(ids):
        result = set()
        for ident in ids:
            try:
                result.add(wn.synset(ident).name())
            except Exception:
                missing.add(ident)
        return frozenset(result)

    def root_match(s, ids):
        return bool(s and ancestors(s.name()) & root_set(tuple(ids)))

    @lru_cache(maxsize=None)
    def flagged(word):
        # Look at all dictionary senses, not just the selected one. This is
        # deliberately conservative and cannot detect every unsuitable term.
        return any(FLAG.search(s.definition()) for s in wn.synsets(word))

    def lexical(word, tier):
        r = table.get(word)
        if not r or r["syllables"] is None or r["zipf"] < (3.2 if tier == "familiar" else 2.5) or r["syllables"] > (2 if tier == "familiar" else 3):
            return False
        return not flagged(word)

    def permitted(word, tag, tier):
        if word in exclusions.get(tag, set()) or (tag, word) in rejected:
            counts["roleExcluded"] += 1
            return False
        if not lexical(word, tier):
            counts["lexicalExcluded"] += 1
            return False
        return True

    def noun(word, tag, tier, allow_invariant=False):
        if not permitted(word, tag, tier):
            return None
        lemma = wn.morphy(word, "n")
        if not lemma or lemma == word and not (allow_invariant and word in invariant):
            counts["pluralExcluded"] += 1
            return None
        ss = senses(lemma, "n")
        return ss[0] if ss else None

    def modifiers(pool, allow, tier):
        # Explicit context-compatible adjective inventory, not all projected
        # synonyms. Keep existing words only, with actual adjective senses.
        return sorted_words(w for w in set(pool) & set(allow)
                            if lexical(w, tier) and senses(w, "a"))

    def action_words(pool, anchors, frames, tag, tier, seen):
        anchor_words = set(anchors)
        anchor_senses = set()
        for w in anchor_words:
            lemma = wn.morphy(w, "v")
            ss = senses(lemma, "v") if lemma else ()
            if ss and any(set(l.frame_ids()) & frames for l in ss[0].lemmas() if l.name() == lemma):
                anchor_senses.add(ss[0].name())
        out = []
        for w in sorted_words(pool):
            if w in seen or not permitted(w, tag, tier):
                continue
            lemma = wn.morphy(w, "v")
            ss = senses(lemma, "v") if lemma else ()
            # The finite authored anchor form is a manual compatibility
            # hypothesis. Automatically added synonyms MUST share the same
            # primary synset AND matching-lemma frame, never just a hypernym.
            if w in anchor_words and ss:
                method = "explicit-action-anchor"
            elif (ss and lemma != w and ss[0].name() in anchor_senses
                  and any(set(l.frame_ids()) & frames for l in ss[0].lemmas() if l.name() == lemma)):
                method = "primary-sense-synonym"
            else:
                counts["actionExcluded"] += 1
                continue
            out.append(w)
            evidence_rows.append({"tag": tag, "word": w, "lemma": lemma,
                                  "primarySense": ss[0].name(), "method": method})
            counts[method] += 1
        seen.update(out)
        return out

    output = []
    wide = profiles["corpus-absurd-wide"]
    for tier in ["wide", "familiar"]:
        p = wide["groups"][0]
        actors = [w for w in p["actors"] if (s := noun(w, "absurd:actor", tier, True)) and s.lexname() in INANIMATE]
        human, animal = [], []
        for w in p["objects"]:
            s = noun(w, "absurd:target", tier, True)
            if not s or w in actors:
                continue
            if s.lexname() == "noun.animal":
                animal.append(w)
            elif s.lexname() == "noun.person" and (w in policy["humanAllow"] or root_match(s, policy["humanRoots"])):
                human.append(w)
            else:
                counts["targetCategoryExcluded"] += 1
        # Human and animal target modifiers stay separate. A verb that is
        # appropriate for both gets the common adjective subset rather than
        # silently permitting inappropriate category-specific descriptors.
        mods = [w for w in modifiers(wide["modifiers"], policy["absurd"]["subjectMods"], tier) if w not in actors]
        human_mods = modifiers(p["objectMods"], policy["absurd"]["humanMods"], tier)
        animal_mods = modifiers(p["objectMods"], policy["absurd"]["animalMods"], tier)
        actions, seen = [], set()
        for rule in policy["absurd"]["classes"]:
            objs = sorted_words(human if rule["target"] == "human" else human+animal)
            om = human_mods if rule["target"] == "human" else sorted_words(set(human_mods) & set(animal_mods))
            verbs = action_words(p["verbs"], rule["anchors"], ANIMATE_FRAMES, "absurd:action", tier, seen)
            if verbs and objs:
                actions.append({"id": rule["id"], "verbs": verbs, "objects": objs,
                                "objectMods": [w for w in om if w not in objs]})
        if not actors or not actions or not mods:
            raise ValueError("Empty absurd valency language")
        output.append({"id": "corpus-absurd-valency-"+tier+"-v1", "mode": "absurd", "modifiers": sorted_words(mods),
                       "groups": [{"id": "personification", "actors": sorted_words(actors), "actions": actions}]})
        counts["absurd:"+tier+":humanTargets"] = len(human)
        counts["absurd:"+tier+":animalTargets"] = len(animal)

    wide = profiles["corpus-diligent-wide"]
    # The earlier corpus profile already uses occupation-specific actor
    # subtrees; retain that grouping and independently filter surface form.
    groups, seen_actors = [], set(wide["modifiers"])
    for g in wide["groups"]:
        domain = g["id"]
        actors = [w for w in g["actors"] if w not in seen_actors and (s := noun(w, "diligent:"+domain+":actor", "wide", True)) and s.lexname() == "noun.person"]
        seen_actors.update(actors)
        actions, seen = [], set()
        for rule in policy["diligent"][domain]:
            target = []
            for w in g["objects"]:
                if w in exclusions.get(domain+":target", set()):
                    counts["observedTargetExcluded"] += 1
                    continue
                s = noun(w, "diligent:"+domain+":target", "wide", True)
                if s and (w in rule["allow"] or root_match(s, rule["roots"])) and s.lexname() not in {"noun.person", "noun.animal"}:
                    target.append(w)
            verbs = action_words(g["verbs"], rule["anchors"], INANIMATE_FRAMES, "diligent:"+domain+":action", "wide", seen)
            if target and verbs:
                actions.append({"id": rule["id"], "verbs": verbs, "objects": sorted_words(target),
                                "objectMods": [w for w in modifiers(g["objectMods"], rule["mods"], "wide") if w not in target]})
        if not actors or not actions:
            raise ValueError("Empty diligent domain "+domain)
        groups.append({"id": domain, "actors": sorted_words(actors), "actions": actions})
    output.append({"id": "corpus-diligent-valency-wide-v1", "mode": "diligent",
                   "modifiers": modifiers(wide["modifiers"], wide["modifiers"], "wide"), "groups": groups})
    return output, {"counts": dict(sorted(counts.items())), "missingRoots": sorted(missing)}, evidence_rows

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    for name in ["packs", "evidence", "source", "policy", "output", "audit"]:
        ap.add_argument("--"+name, required=True)
    a = ap.parse_args()
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    old, evidence, source, policy = map(read_json, (a.packs, a.evidence, a.source, a.policy))
    profiles, diagnostics, rows = build(old, evidence, source, policy, wn)
    # A separate explicit manifest; do not reuse a prior ID with new ranks.
    provenance = {"basePacksSha256": sha(a.packs), "evidenceSha256": sha(a.evidence),
                  "sourceSha256": sha(a.source), "policySha256": sha(a.policy),
                  "builderSha256": sha(__file__), "wordnetVersion": wn.get_version(),
                  "sourceProvenance": old["provenance"]}
    result = {"schema": "BFL-corpus-packs/1", "provenance": provenance, "profiles": profiles,
              "warning": "Action-conditioned research hypotheses; not independently qualified or safe for secret backups."}
    Path(a.output).write_text(json.dumps(result, sort_keys=True, separators=(",", ":"))+"\n", encoding="utf-8")
    Path(a.audit).write_text(json.dumps({"schema": "BFL-valency-audit/1", "provenance": provenance,
        "diagnostics": diagnostics, "actionEvidence": rows}, indent=2)+"\n", encoding="utf-8")
    print(json.dumps({"schema": "BFL-valency-build/1", "sha256": sha(a.output), "diagnostics": diagnostics,
        "profiles": [{"id": p["id"], "modifiers": len(p["modifiers"]), "groups": [
          {"id": g["id"], "actors": len(g["actors"]), "actions": [{"id": v["id"], "verbs": len(v["verbs"]),
          "targets": len(v["objects"]), "modifiers": len(v["objectMods"])} for v in g["actions"]]} for g in p["groups"]]} for p in profiles]}, indent=2))

if __name__ == "__main__":
    main()
