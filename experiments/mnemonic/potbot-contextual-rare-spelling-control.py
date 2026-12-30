"""Context-conditioned rare-word spelling mixtures, with a shuffled-label control."""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import hashlib
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    "char", Path(__file__).with_name("potbot-open-vocabulary-character-control.py"))
_char = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_char)
_ext = _char._ext

GROUPS = {
    "determiner": frozenset("a an the this that these those my your his her its our their".split()),
    "modal": frozenset("can could may might must shall should will would".split()),
    "to": frozenset({"to"}),
    "preposition": frozenset("at by for from in into of on over through under with without".split()),
    "pronoun": frozenset("i you he she it we they me him us them".split()),
    "negation": frozenset({"not", "never"}),
}
BUCKETS = ("start", *GROUPS, "other")
ARMS = ("global", "shuffled-context", "observed-context")
MIN_TYPES = 20
PRIOR_STRENGTH = 100


def bucket(previous):
    if previous == _ext.BOS:
        return "start"
    for name, words in GROUPS.items():
        if previous in words:
            return name
    return "other"


def singleton_contexts(training):
    counts = Counter(w for sentence in training for w in sentence)
    records = {}
    for sentence in training:
        previous = _ext.BOS
        for word in sentence:
            if counts[word] == 1:
                records[word] = bucket(previous)
            previous = word
    return {w: records[w] for w in sorted(records)}


def shuffle_labels(records):
    # A fixed count-preserving perturbation, not a statistical permutation test.
    words = sorted(records, key=lambda w: (hashlib.sha256(w.encode("ascii")).hexdigest(), w))
    if not words:
        return {}
    labels = [records[w] for w in words]
    return dict(zip(words, labels[1:] + labels[:1]))


def logmix(a, b, weight):
    if weight == 0:
        return a
    if weight == 1:
        return b
    x, y = math.log1p(-weight) + a, math.log(weight) + b
    hi, lo = max(x, y), min(x, y)
    return hi + math.log1p(math.exp(lo-hi))


class Contextual:
    """Only the conditional spelling distribution changes; coarse model is fixed."""
    def __init__(self, training, *, min_types=MIN_TYPES):
        _ext.need(min_types >= 1, "Invalid minimum")
        self.base = _char.Hybrid(training)
        self.global_model = self.base.spelling[3]
        observed = singleton_contexts(training)
        shuffled = shuffle_labels(observed)
        self.counts, self.experts = {}, {}
        self.changedLabels = sum(observed[w] != shuffled[w] for w in observed)
        for arm, labels in (("observed-context", observed), ("shuffled-context", shuffled)):
            partition = defaultdict(list)
            for word, group in labels.items():
                partition[group].append(word)
            self.counts[arm] = {g: len(partition[g]) for g in BUCKETS}
            self.experts[arm] = {
                g: _char.Spelling(sorted(partition[g]), self.base.known, 3)
                for g in BUCKETS if len(partition[g]) >= min_types
            }
        _ext.need(self.counts["observed-context"] == self.counts["shuffled-context"],
                  "Context count mismatch")

    def spelling_logs(self, word, group):
        a = self.global_model.unknown_log(word)
        out = [a]
        for arm in ARMS[1:]:
            model = self.experts[arm].get(group)
            count = self.counts[arm][group]
            weight = count / (count + PRIOR_STRENGTH) if model is not None else 0
            out.append(logmix(a, model.unknown_log(word), weight) if model else a)
        return tuple(out)

    def scores(self, sentence):
        rows = self.base.scores(sentence)
        previous = _ext.BOS
        result = []
        for word, (base, _, rare, length) in zip((*sentence, _ext.EOS), rows):
            group = bucket(previous)
            extra = self.spelling_logs(word, group) if rare else (0.0,)*len(ARMS)
            result.append((base, extra, rare, length, group))
            previous = word
        return result


def aggregate(rows):
    n = len(rows)
    _ext.need(n > 0, "Empty denominator")
    rare = [r for r in rows if r[2]]
    chars = sum(r[3] for r in rare)
    base = -math.fsum(r[0] for r in rows)/n
    arms = {}
    for i, arm in enumerate(ARMS):
        cost = -math.fsum(r[1][i] for r in rare)
        entropy = base + cost/n
        arms[arm] = {"wordCrossEntropyNats": entropy, "wordPerplexity": math.exp(entropy),
                     "rareSpellingNatsPerWord": cost/len(rare) if rare else None,
                     "rareSpellingBitsPerCharacter": cost/(chars*math.log(2)) if chars else None}
    by_group = {}
    for group in BUCKETS:
        group_rows = [r for r in rare if r[4] == group]
        by_group[group] = {"rareTokens": len(group_rows),
                           "spellingNatsPerWord": {
                               a: -math.fsum(r[1][i] for r in group_rows)/len(group_rows) if group_rows else None
                               for i,a in enumerate(ARMS)}}
    return {"predictedTokens": n, "rareTokens": len(rare), "rareCharacters": chars,
            "coarseCrossEntropyNats": base, "arms": arms, "byContext": by_group}


def evaluate(raw, books):
    packets, splits, provenance = _char._kn.load_splits(raw, books)
    baseline = _ext._base.evaluate(raw)
    model = Contextual(splits["train"])
    heldout = {r: aggregate([x for s in splits[r] for x in model.scores(s)])
               for r in ("development", "test", "fresh")}
    families = []
    for packet, base in zip(packets, baseline["families"]):
        candidates = [r for r in packet["renderings"] if not r["canonical"]]
        _ext.need(packet["family"] == base["family"] and
                  [r["plan"] for r in candidates] == base["noncanonicalPlans"], "Pilot binding")
        scores = [model.scores(_ext.tokens(r["text"])) for r in candidates]
        arms = {}
        for i, arm in enumerate(ARMS):
            def rank(row):
                ids = row["indices"]
                cells = [r for j in ids for r in scores[j]]
                return row["stylePasses"], math.fsum(r[0]+r[1][i] for r in cells)/len(cells), tuple(-j for j in ids)
            best = max((r for r in base["triples"] if r["passed"]), key=rank)
            arms[arm] = {**best, "planSha256": [_ext._base._audit.digest(candidates[j]["plan"])
                                              for j in best["indices"]]}
        families.append({"family": packet["family"], "sourceSha256": packet["sourceSha256"],
                         "packetSha256": base["packetSha256"], "arms": arms})
    return {"schema": "BFL-contextual-rare-spelling-control/1",
            "exportSha256": baseline["exportSha256"], "corpus": provenance,
            "bucketCounts": model.counts, "expertBuckets": {a: sorted(m) for a,m in model.experts.items()},
            "changedTrainingLabels": model.changedLabels, "priorStrength": PRIOR_STRENGTH,
            "minimumTypes": MIN_TYPES, "heldout": heldout, "families": families,
            "exploratoryReusedBooks": True, "actualPOSTags": False,
            "humanNaturalnessMeasured": False, "humanMemorabilityMeasured": False,
            "semanticReviewPerformed": False, "admittedSources": 0}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    for role in (*_ext.BOOKS, "fresh"):
        parser.add_argument("--"+role, type=Path, required=True)
    args = parser.parse_args()
    print(json.dumps(evaluate(args.export.read_bytes(),
          {r:getattr(args,r).read_bytes() for r in (*_ext.BOOKS,"fresh")}),sort_keys=True,indent=2))


if __name__ == "__main__":
    main()
