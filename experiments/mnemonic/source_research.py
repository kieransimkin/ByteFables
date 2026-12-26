"""Public lexical source research; no candidate word is approved automatically.

Join British legacy spellings and authored semantic role hypotheses to WordNet
morphology/frames, VerbNet, CMUdict, wordfreq and optional Lancaster norms.
The output is an evidence/review queue, never a registered decoder resource.
"""
import argparse
import csv
import hashlib
import importlib.metadata
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path

from semantic_lexicon import POS, read_rows, semantic_features, fit, predict, evaluate, resource_hash, fold
from expand_plurals import regular_plural

LANCASTER_SHA = "445d363fb1f9f3e50b86d88e2f46cdc9a22b5dd8a713ce4e7be2a773d57f43c5"
ANIMATE = {"noun.person", "noun.animal"}
INANIMATE = {"noun.artifact", "noun.object", "noun.plant", "noun.food"}
SIMPLE_NOUN = re.compile(r"[a-z]{2,40}")
SOCIAL = {"verb.communication", "verb.social", "verb.emotion", "verb.competition", "verb.cognition"}


def load_norms(path, expected=None):
    path = Path(path)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if expected and expected != digest:
        raise ValueError("Lancaster source checksum mismatch")
    result = {}
    with path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        headers = reader.fieldnames or []
        word_col = next((k for k in headers if k.strip().lower() == "word"), None)
        columns = {"visual": "Visual.mean", "haptic": "Haptic.mean", "auditory": "Auditory.mean",
                   "perceptual": "Max_strength.perceptual"}
        if not word_col or any(k not in headers for k in columns.values()):
            raise ValueError("Unexpected Lancaster CSV header")
        for row in reader:
            word = row[word_col].strip().lower()
            if not SIMPLE_NOUN.fullmatch(word):
                continue
            values = {k: float(row[col]) for k, col in columns.items() if row[col].strip() not in {"", "NA", "NaN"}}
            if any(not math.isfinite(v) or not 0 <= v <= 5 for v in values.values()):
                raise ValueError("Invalid Lancaster scale")
            if word in result:
                # Do not silently resolve ambiguous duplicate spellings.
                raise ValueError("Duplicate Lancaster spelling: " + word)
            result[word] = values
    if not result:
        raise ValueError("Empty Lancaster norms")
    return result, {"status": "loaded", "sha256": digest, "singleWordEntries": len(result),
                    "source": "Lynott et al. 2020, OSF 7emr6", "license": "CC BY 4.0"}


def semantic_candidates(wn, vn, role, surface, lemma, synsets):
    tags = set()
    frames = set()
    if not synsets:
        return [], []
    # Primary WordNet sense is a reproducible prioritisation heuristic,
    # not a corpus-derived disambiguation decision.
    primary = synsets[0].lexname()
    if role == "nouns":
        if primary in ANIMATE:
            tags.add("absurd:target")
        elif primary in INANIMATE:
            tags.add("absurd:actor")
    elif role == "verbs":
        for s in synsets:
            for l in s.lemmas():
                if l.name() == lemma:
                    frames.update(l.frame_ids())
        if primary in SOCIAL and frames & {9, 10}:
            tags.add("absurd:action")
        if frames & {8, 11}:
            tags.add("direct-inanimate-object")
    return sorted(tags), sorted(frames)


def phonetic(pronunciations, surface):
    variants = pronunciations.get(surface, [])
    if not variants:
        return None
    counts = [sum(p[-1:].isdigit() for p in phones) for phones in variants]
    # Remove stress only for the homophone diagnostic, not syllable count.
    keys = sorted({" ".join(re.sub(r"[012]$", "", p) for p in phones) for phones in variants})
    return {"minSyllables": min(counts), "maxSyllables": max(counts), "phoneKeys": keys}


def potential_surfaces(rows, wn):
    candidates = {}
    for row in rows:
        if row.get("source") != "large-v1/en-GB":
            continue
        role, word = row["role"], row["word"]
        if not SIMPLE_NOUN.fullmatch(word):
            continue
        if role == "nouns":
            lemma = wn.morphy(word, "n")
            if not lemma:
                continue
            if lemma != word and (word.endswith("s") or word in {"children", "mice", "geese", "teeth", "feet", "men", "women", "people", "oxen", "lice"}):
                candidates.setdefault((role, word), (lemma, row["index"], "attested-plural"))
            if lemma == word:
                plural = regular_plural(word)
                if plural and wn.morphy(plural, "n") == word:
                    candidates.setdefault((role, plural), (word, row["index"], "regular-plural"))
        elif role == "verbs":
            lemma = wn.morphy(word, "v")
            # The legacy role is past verbs; still require an inflected
            # WordNet match and a simple direct-object frame later.
            if lemma and lemma != word:
                candidates.setdefault((role, word), (lemma, row["index"], "legacy-past-form"))
        elif role == "adjectives" and wn.synsets(word, pos="a"):
            candidates.setdefault((role, word), (wn.morphy(word, "a") or word, row["index"], "legacy-adjective"))
    return candidates


def collect(rows, seeds, wn, vn, pron, frequency, norms):
    model = fit(seeds)
    known = {(r["role"], r["word"]) for r in seeds}
    counts = Counter()
    result = []
    for (role, surface), (lemma, index, morphology) in sorted(potential_surfaces(rows, wn).items()):
        counts[role + ":surface"] += 1
        if (role, surface) in known:
            counts[role + ":seed"] += 1
            continue
        phone = phonetic(pron, surface)
        if not phone:
            counts[role + ":missingPronunciation"] += 1
            continue
        if phone["maxSyllables"] > 4:
            counts[role + ":overFourSyllables"] += 1
            continue
        zipf = frequency(surface)
        if not math.isfinite(zipf) or zipf < 2.5:
            counts[role + ":lowFrequency"] += 1
            continue
        synsets = wn.synsets(lemma, pos=POS[role])
        if not synsets:
            counts[role + ":missingSense"] += 1
            continue
        tags, frames = semantic_candidates(wn, vn, role, surface, lemma, synsets)
        ev = semantic_features(wn, vn, role, surface)
        suggestions = predict(model, role, ev, limit=5)
        if role == "nouns" and not tags and not suggestions:
            continue
        if role == "verbs" and not set(frames) & {8, 9, 10, 11}:
            counts[role + ":noSimpleObjectFrame"] += 1
            continue
        norm_word = surface if surface in norms else lemma if lemma in norms else None
        result.append({"role": role, "word": surface, "lemma": lemma, "source": "large-v1/en-GB",
                       "index": index, "morphology": morphology, "status": "needs-review",
                       "zipf": zipf, **phone, "primaryLexname": synsets[0].lexname(),
                       "senseCount": len(synsets), "primarySense": synsets[0].name(),
                       "frameIds": frames, "verbnetClasses": ev["verbnetClasses"],
                       "ruleTags": tags, "suggestions": suggestions,
                       "normWord": norm_word, "sensory": norms.get(norm_word)})
        counts[role + ":proposed"] += 1
    return result, dict(sorted(counts.items()))


def ranked_queues(proposals):
    queues = defaultdict(list)
    for p in proposals:
        # Higher-confidence queues: only basic semantics and specific
        # object frames. Classifier suggestions are evidence, not approval.
        tags = list(p["ruleTags"])
        if p["role"] == "nouns":
            tags += [s["tag"] for s in p["suggestions"] if s["tag"].startswith("diligent:") and s["similarity"] >= .35]
        elif p["role"] == "verbs" and "direct-inanimate-object" in tags:
            tags += [s["tag"] for s in p["suggestions"] if s["tag"].startswith("diligent:") and s["similarity"] >= .35]
        elif p["role"] == "adjectives":
            tags += [s["tag"] for s in p["suggestions"] if s["similarity"] >= .35]
        for tag in sorted(set(tags)):
            if tag != "direct-inanimate-object":
                queues[tag].append(p)
    for tag, ps in queues.items():
        # Fixed, explicit heuristic. Frequency and shorter pronunciation
        # dominate; visual/perceptual evidence is a secondary tie-break.
        ps.sort(key=lambda p: (-p["zipf"], p["maxSyllables"],
                               -(p["sensory"] or {}).get("perceptual", -1),
                               p["senseCount"], p["word"]))
    return dict(sorted(queues.items()))


def audit_seeds(seeds, frequency, pron, norms):
    groups = defaultdict(list)
    for r in seeds:
        for tag in r["tags"]:
            groups[tag].append(r)
    report = {}
    for tag, rs in sorted(groups.items()):
        z = [frequency(r["word"]) for r in rs]
        covered = [r for r in rs if phonetic(pron, r["word"])]
        report[tag] = {"n": len(rs), "zipfBelow3": sum(x < 3 for x in z),
                       "meanZipf": round(sum(z) / len(z), 3),
                       "pronunciationCoverage": len(covered),
                       "overThreeSyllables": sum(phonetic(pron, r["word"])["maxSyllables"] > 3 for r in covered),
                       "sensoryExactCoverage": sum(r["word"] in norms for r in rs)}
    return report


def cv_compare(base, expanded):
    # Compare on precisely the original seed rows, with WordNet-lemma folds.
    # Expanded training may use additional rows, but no member of the held
    # out lemma fold; do not report the larger dataset as independent labels.
    out = {}
    for label, source in [("baseline", base), ("expanded", expanded)]:
        counts = defaultdict(Counter)
        for i in range(5):
            model = fit([r for r in source if fold(r) != i])
            for r in base:
                if fold(r) != i:
                    continue
                c = counts[r["role"]]; c["n"] += 1
                pred = predict(model, r["role"], r["evidence"])
                c["top1"] += bool(pred and pred[0]["tag"] in r["tags"])
                c["top3"] += any(p["tag"] in r["tags"] for p in pred)
                c["abstentions"] += not pred
        out[label] = {k: dict(v) for k, v in sorted(counts.items())}
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--legacy", required=True)
    ap.add_argument("--baseline", required=True)
    ap.add_argument("--seeds", required=True)
    ap.add_argument("--norms")
    ap.add_argument("--output", required=True, help="Review-only JSONL")
    args = ap.parse_args()
    import cmudict
    import wordfreq
    from nltk.corpus import wordnet as wn, verbnet as vn
    wn.ensure_loaded(); vn.ensure_loaded()
    with open(args.legacy, encoding="utf-8") as f:
        legacy = read_rows(f)
    def seeds(path):
        with open(path, encoding="utf-8") as f:
            rs = read_rows(f)
        for r in rs:
            r["evidence"] = semantic_features(wn, vn, r["role"], r["word"])
        return rs
    base, expanded = seeds(args.baseline), seeds(args.seeds)
    norms, norms_info = load_norms(args.norms, LANCASTER_SHA) if args.norms else ({}, {"status": "unavailable"})
    pron = cmudict.dict()
    frequency = lambda w: wordfreq.zipf_frequency(w, "en", wordlist="best")
    proposals, funnel = collect(legacy, expanded, wn, vn, pron, frequency, norms)
    queues = ranked_queues(proposals)
    tiers = {}
    for minimum in [2.5, 3.0, 3.5, 4.0]:
        tiers[str(minimum)] = {tag: sum(p["zipf"] >= minimum and p["maxSyllables"] <= 3 for p in ps) for tag, ps in queues.items()}
    provenance = {"wordnetVersion": wn.get_version(), "wordnet": resource_hash(wn), "verbnet": resource_hash(vn),
                  "cmudictVersion": importlib.metadata.version("cmudict"),
                  "cmudictSha256": hashlib.sha256(cmudict.dict_string().encode()).hexdigest(),
                  "wordfreqVersion": importlib.metadata.version("wordfreq"),
                  "wordfreqLicense": "Apache-2.0 code; data CC BY-SA 4.0, see upstream README and attribution",
                  "lancaster": norms_info,
                  "legacySha256": hashlib.sha256(Path(args.legacy).read_bytes()).hexdigest(),
                  "baselineSha256": hashlib.sha256(Path(args.baseline).read_bytes()).hexdigest(),
                  "seedSha256": hashlib.sha256(Path(args.seeds).read_bytes()).hexdigest()}
    info = {"schema": "BFL-source-research/0", "provenance": provenance, "seedCounts": {"baseline": len(base), "expanded": len(expanded)},
            "heldOutComparison": cv_compare(base, expanded), "funnel": funnel,
            "proposals": len(proposals), "normCoverage": sum(p["sensory"] is not None for p in proposals),
            "seedAudit": audit_seeds(expanded, frequency, pron, norms), "tiers": tiers,
            "queuePreview": {tag: [p["word"] for p in ps if p["zipf"] >= 3 and p["maxSyllables"] <= 3][:40] for tag, ps in queues.items()},
            "warning": "All proposed words require review. WordNet morphology does not prove countability; frame IDs do not prove every verb/object pairing; norms are word-level. Do not redistribute derived frequency data without appropriate attribution/license review."}
    # Research artifacts are never loaded by registered decoders.
    with open(args.output, "w", encoding="utf-8") as f:
        f.write(json.dumps({"type": "provenance", **provenance}, sort_keys=True) + "\n")
        for p in proposals:
            f.write(json.dumps(p, sort_keys=True) + "\n")
    print(json.dumps(info, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
