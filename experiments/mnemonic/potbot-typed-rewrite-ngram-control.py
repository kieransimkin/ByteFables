"""Exploratory tiny-corpus bigram control, not a validated naturalness model."""
import argparse
from collections import Counter
from fractions import Fraction
import importlib.util
import json
import math
from pathlib import Path
import re

_spec = importlib.util.spec_from_file_location("baseline", Path(__file__).with_name("potbot-typed-rewrite-exhaustive.py"))
_base = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_base)
_audit = _base._audit

BOS, EOS, UNK = "<bos>", "<eos>", "<unk>"


def tokens(text):
    return re.findall(r"[a-z0-9]+", _base.normal(text))


class Bigram:
    def __init__(self, texts):
        sequences = [tokens(t) for t in texts]
        self.vocab = {w for seq in sequences for w in seq} | {EOS, UNK}
        self.pairs = Counter()
        self.contexts = Counter()
        for seq in sequences:
            for a, b in zip([BOS] + seq, seq + [EOS]):
                self.pairs[a, b] += 1
                self.contexts[a] += 1

    def score(self, text):
        raw = tokens(text)
        seq = [w if w in self.vocab else UNK for w in raw]
        p = Fraction(1)
        for a, b in zip([BOS] + seq, seq + [EOS]):
            p *= Fraction(self.pairs[a, b] + 1, self.contexts[a] + len(self.vocab))
        return p, len(seq) + 1, seq.count(UNK)


def better(a, b):
    # Exact comparison of geometric means without floating-point tie breaks.
    if a[0] != b[0]:
        return a[0] > b[0]
    pa, na, ia = a[1:]
    pb, nb, ib = b[1:]
    left, right = pa ** nb, pb ** na
    return left > right or (left == right and ia < ib)


def evaluate(raw):
    data = _audit.load(raw)
    baseline = _base.evaluate(raw)
    packets = [item["packet"] for item in data["packets"]]
    rows = []
    for packet, base in zip(packets, baseline["families"]):
        if packet["family"] != base["family"]:
            raise ValueError("Family order differs")
        training = [p for p in packets if p["family"] != packet["family"]]
        model = Bigram([p["source"] for p in training])
        candidates = [r for r in packet["renderings"] if not r["canonical"]]
        if [r["plan"] for r in candidates] != base["noncanonicalPlans"]:
            raise ValueError("Plan order differs")
        scores = [model.score(r["text"]) for r in candidates]

        def rank(row):
            ids = tuple(row["indices"])
            probability = math.prod(scores[i][0] for i in ids)
            length = sum(scores[i][1] for i in ids)
            return row["stylePasses"], probability, length, ids

        feasible = [r for r in base["triples"] if r["passed"]]
        best = feasible[0]
        best_rank = rank(best)
        for row in feasible[1:]:
            candidate = rank(row)
            if better(candidate, best_rank):
                best, best_rank = row, candidate

        def describe(row):
            style, probability, length, ids = rank(row)
            return {**row, "planSha256": [_audit.digest(candidates[i]["plan"]) for i in ids],
                    "meanLogProbability": (math.log(probability.numerator) -
                                           math.log(probability.denominator)) / length,
                    "predictedTokens": length, "unknownTokens": sum(scores[i][2] for i in ids)}

        rows.append({"family": packet["family"], "sourceSha256": packet["sourceSha256"],
                     "packetSha256": base["packetSha256"],
                     "trainingSourceSha256": [p["sourceSha256"] for p in training],
                     "vocabularySize": len(model.vocab),
                     "ngram": describe(best),
                     "firstFeasible": describe(base["firstFeasible"]),
                     "styleThenEdit": describe(base["styleThenEditOptimal"])})
    return {"schema": "BFL-typed-rewrite-ngram-control/1", "exportSha256": baseline["exportSha256"],
            "families": rows, "passingFamilies": sum(r["ngram"]["passed"] for r in rows),
            "sameSetAsStyleThenEdit": sum(set(r["ngram"]["indices"]) == set(r["styleThenEdit"]["indices"]) for r in rows),
            "sameSetAsFirstFeasible": sum(set(r["ngram"]["indices"]) == set(r["firstFeasible"]["indices"]) for r in rows),
            "naturalnessMeasured": False, "semanticReviewPerformed": False,
            "humanMemorabilityMeasured": False, "nativeInferencePerformed": False,
            "admittedSources": 0}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    args = parser.parse_args()
    print(json.dumps(evaluate(args.export.read_bytes()), sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
