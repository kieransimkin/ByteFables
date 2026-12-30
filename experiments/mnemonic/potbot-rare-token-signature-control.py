"""Compare rare-word suffix signatures on a common prediction alphabet.

No POS annotation, open-vocabulary spelling probability or human quality claim.
"""
from __future__ import annotations

import argparse
from collections import Counter
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    "kn", Path(__file__).with_name("potbot-external-kn-holdout.py"))
_kn = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_kn)
_ext = _kn._external
SUFFIXES = ("ness", "ment", "tion", "able", "ing", "est", "ed", "ly", "er", "s")
CLASSES = ("<rare-digit>", *("<rare-" + s + ">" for s in SUFFIXES), "<rare-other>")
ORDER = 2


def signature(word):
    if any(c.isdigit() for c in word):
        return CLASSES[0]
    for suffix in SUFFIXES:
        if len(word) >= len(suffix) + 2 and word.endswith(suffix):
            return "<rare-" + suffix + ">"
    return CLASSES[-1]


class SignatureBigram:
    """Ordinary interpolated absolute discount with an explicit alphabet.

    Known lexicon is exactly the original train-only >=2 vocabulary.
    Fixed rare classes are retained even when absent from training.
    """
    def __init__(self, training):
        self.known = {w for w, n in Counter(w for s in training for w in s).items() if n >= 2}
        self.coarse = _ext.LM(training, smoothing="absolute-discount")
        self.alphabet = self.known | set(CLASSES) | {_ext.EOS}
        self.unigrams, self.bigrams, self.contexts, self.types = (Counter() for _ in range(4))
        self.rare = Counter()
        for sentence in training:
            prev = _ext.BOS
            for word in (*sentence, _ext.EOS):
                token = self.map(word)
                if token in CLASSES:
                    self.rare[token] += 1
                self.unigrams[token] += 1
                if not self.bigrams[prev, token]:
                    self.types[prev] += 1
                self.bigrams[prev, token] += 1
                self.contexts[prev] += 1
                prev = token
        self.total = sum(self.unigrams.values())
        self.rare_total = sum(self.rare.values())

    def map(self, word):
        return word if word in self.known or word == _ext.EOS else signature(word)

    def coarse_map(self, word):
        return word if word in self.known or word == _ext.EOS else _ext.UNK

    def probability(self, previous, token):
        p = (self.unigrams[token] + 1) / (self.total + len(self.alphabet))
        n = self.contexts[previous]
        if n:
            p = (max(self.bigrams[previous, token] - .75, 0) + .75*self.types[previous]*p)/n
        return p

    def prior(self, token):
        return (self.rare[token] + 1) / (self.rare_total + len(CLASSES))

    def scores(self, sentence):
        """Return log probabilities of both models on both common alphabets."""
        previous = coarse_previous = _ext.BOS
        rows = []
        for word in (*sentence, _ext.EOS):
            token, coarse_token = self.map(word), self.coarse_map(word)
            coarse = self.coarse.probability((_ext.BOS, coarse_previous), coarse_token, 2)
            fine = self.probability(previous, token)
            rare = token in CLASSES
            marginal = (math.fsum(self.probability(previous, c) for c in CLASSES) if rare else fine)
            # Baseline fine prediction = coarse probability times a fixed
            # training-only class prior. Both fine distributions normalize.
            lifted = coarse * self.prior(token) if rare else coarse
            rows.append((math.log(coarse), math.log(marginal), math.log(lifted),
                         math.log(fine), rare, token if rare else None))
            previous, coarse_previous = token, coarse_token
        return rows


def aggregate(rows):
    n = len(rows)
    _ext.need(n > 0, "Empty score denominator")
    labels = ("baselineCoarse", "signatureMarginalCoarse", "baselineLiftedFine", "signatureFine")
    result = {k: {"crossEntropyNats": -math.fsum(r[i] for r in rows)/n,
                  "perplexity": math.exp(-math.fsum(r[i] for r in rows)/n)}
              for i, k in enumerate(labels)}
    rare = [r for r in rows if r[4]]
    return {"predictedTokens": n, "rareTokens": len(rare),
            "rareClassCounts": {c: sum(r[5] == c for r in rare) for c in CLASSES},
            "scores": result,
            "rareConditionalClassCrossEntropyNats": {
                "baselinePrior": -math.fsum(r[2]-r[0] for r in rare)/len(rare) if rare else None,
                "signatureContext": -math.fsum(r[3]-r[1] for r in rare)/len(rare) if rare else None}}


def evaluate(raw, books):
    packets, splits, provenance = _kn.load_splits(raw, books)
    model = SignatureBigram(splits["train"])
    baseline = _ext._base.evaluate(raw)
    heldout = {role: aggregate([r for s in splits[role] for r in model.scores(s)])
               for role in ("development", "test", "fresh")}
    families = []
    for packet, base in zip(packets, baseline["families"]):
        candidates = [r for r in packet["renderings"] if not r["canonical"]]
        _ext.need(packet["family"] == base["family"] and
                   [r["plan"] for r in candidates] == base["noncanonicalPlans"], "Pilot binding")
        scores = [model.scores(_ext.tokens(r["text"])) for r in candidates]
        results = {}
        for idx, arm in enumerate(("baselineCoarse", "signatureMarginalCoarse",
                                   "baselineLiftedFine", "signatureFine")):
            def rank(row):
                ids = row["indices"]
                cells = [x for i in ids for x in scores[i]]
                return row["stylePasses"], math.fsum(x[idx] for x in cells)/len(cells), tuple(-i for i in ids)
            best = max((r for r in base["triples"] if r["passed"]), key=rank)
            ids = best["indices"]
            cells = [x for i in ids for x in scores[i]]
            results[arm] = {**best, "planSha256": [_ext._base._audit.digest(candidates[i]["plan"]) for i in ids],
                            "rareTokens": sum(x[4] for x in cells),
                            "rareClassCounts": dict(sorted(Counter(x[5] for x in cells if x[4]).items()))}
        families.append({"family": packet["family"], "sourceSha256": packet["sourceSha256"],
                         "packetSha256": base["packetSha256"], "arms": results})
    return {"schema": "BFL-rare-token-signature-control/1", "exportSha256": baseline["exportSha256"],
            "corpus": provenance, "classes": list(CLASSES), "knownWords": len(model.known),
            "coarseAlphabetSize": len(model.coarse.vocab), "fineAlphabetSize": len(model.alphabet),
            "trainRareClassCounts": {c: model.rare[c] for c in CLASSES},
            "heldout": heldout, "families": families, "exploratoryReusedBooks": True,
            "actualPOSTags": False, "openVocabularyWordProbability": False,
            "humanNaturalnessMeasured": False, "humanMemorabilityMeasured": False,
            "semanticReviewPerformed": False, "admittedSources": 0}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    for role in (*_ext.BOOKS, "fresh"):
        parser.add_argument("--" + role, type=Path, required=True)
    args = parser.parse_args()
    result = evaluate(args.export.read_bytes(),
                      {r: getattr(args, r).read_bytes() for r in (*_ext.BOOKS, "fresh")})
    print(json.dumps(result, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
