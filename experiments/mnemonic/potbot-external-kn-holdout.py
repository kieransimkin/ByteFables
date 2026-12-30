"""Fixed-discount interpolated Kneser–Ney and fresh-book holdout comparison.

No fitting on held-out texts, human ratings, native inference or admission.
"""
from __future__ import annotations

import argparse
from collections import Counter
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import time

_spec = importlib.util.spec_from_file_location(
    "external", Path(__file__).with_name("potbot-external-ngram-corpus-control.py"))
_external = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_external)

FRESH = ("35", "GITenberg/The-Time-Machine_35", "154a5c628743bd7d35d1af0fc4bcc017f0e111e1",
         "35.txt", "274f8365792e456d976f64578a4b3a71502db45e", "ascii")
DISCOUNT = .75
ARMS = ("fixed", "witten-bell", "absolute-discount", "kneser-ney")
# Independent decoded-text calculation after method/discount freeze.
FRESH_REFERENCE = {"fixed": (280.0143746930676, 442.3067925471215),
                   "witten-bell": (175.10291599727776, 216.01751332091757),
                   "absolute-discount": (166.492379741624, 186.0840806356691),
                   "kneser-ney": (163.38375534228697, 175.51343782997566)}


class KneserNey(_external.LM):
    """Single-discount interpolation; raw highest-order and continuation lower counts."""

    def __init__(self, training):
        super().__init__(training, smoothing="absolute-discount")
        self.cont = {1: Counter(), 2: Counter()}
        for key in self.ngrams[2]:
            self.cont[1][key[1:]] += 1
        for key in self.ngrams[3]:
            self.cont[2][key[1:]] += 1
        self.cont_total = sum(self.cont[1].values())
        self.cont_contexts = Counter()
        self.cont_types = Counter()
        for key, count in self.cont[2].items():
            self.cont_contexts[key[:-1]] += count
            self.cont_types[key[:-1]] += 1
        _external.need(self.cont_total > 0 and self.cont[1][(_external.UNK,)] > 0,
                       "Training must contain mapped rare tokens for positive UNK mass")

    def probability(self, history, word, order):
        # Keep the external experiment's common unigram comparator unchanged.
        if order == 1:
            return super().probability(history, word, 1)
        _external.need(order in (2, 3), "Unknown order")
        p = self.cont[1][(word,)] / self.cont_total
        for n in range(2, order + 1):
            ctx = history[-(n-1):]
            if n == order:
                count = self.contexts[n][ctx]
                hit = self.ngrams[n][ctx + (word,)]
                types = self.types[n][ctx]
            else:
                # Lower bigram effective count = distinct left contexts of a trigram.
                count = self.cont_contexts[ctx]
                hit = self.cont[2][ctx + (word,)]
                types = self.cont_types[ctx]
            if count:
                p = (max(hit - DISCOUNT, 0) + DISCOUNT * types * p) / count
        return p


def load_splits(export_raw, books):
    _external.need(set(books) == {*_external.BOOKS, "fresh"}, "Exact four corpus roles required")
    frozen = _external._base._audit.load(export_raw)
    _external._base._audit.audit(frozen)
    packets = [i["packet"] for i in frozen["packets"]]
    pilot = {_external.tokens(r["text"]) for p in packets for r in p["renderings"]}
    seen, splits, provenance = set(pilot), {}, {}
    for role in (*_external.BOOKS, "fresh"):
        raw = books[role]
        if role == "fresh":
            ident, repo, commit, path, blob, encoding = FRESH
            _external.need(_external.git_blob(raw) == blob, "Fresh corpus blob mismatch")
            segments = _external.segments(raw, encoding)
            info = {"bookId": ident, "repository": repo, "commit": commit, "path": path,
                    "gitBlobSha1": blob, "sha256": hashlib.sha256(raw).hexdigest(), "encoding": encoding}
        else:
            segments, info = _external.load_book(role, raw)
        retained, dup, matches = [], 0, 0
        for s in segments:
            if s in pilot:
                matches += 1
            elif s in seen:
                dup += 1
            else:
                seen.add(s)
                retained.append(s)
        _external.need(bool(retained), "Empty corpus split")
        splits[role] = retained
        provenance[role] = {**info, "inputSegments": len(segments), "retainedSegments": len(retained),
                            "excludedDuplicateSegments": dup, "excludedExactPilotMatches": matches}
    return packets, splits, provenance


def evaluate(export_raw, books):
    packets, splits, provenance = load_splits(export_raw, books)
    baseline = _external._base.evaluate(export_raw)
    reports, timings = [], {}
    for arm in ARMS:
        start = time.perf_counter()
        model = KneserNey(splits["train"]) if arm == "kneser-ney" else _external.LM(
            splits["train"], smoothing=arm)
        timing = {"trainingSeconds": time.perf_counter()-start, "orders": {}}
        for order in (2, 3):
            start = time.perf_counter()
            scores = {role: _external.corpus_score(model, splits[role], order)
                      for role in ("development", "test", "fresh")}
            heldout_seconds = time.perf_counter()-start
            start = time.perf_counter()
            selections = []
            for packet, base in zip(packets, baseline["families"]):
                candidates = [r for r in packet["renderings"] if not r["canonical"]]
                _external.need(packet["family"] == base["family"] and
                               [r["plan"] for r in candidates] == base["noncanonicalPlans"],
                               "Pilot binding")
                values = [model.score(_external.tokens(r["text"]), order) for r in candidates]
                def rank(row):
                    ids = row["indices"]
                    return (row["stylePasses"], math.fsum(values[i][0] for i in ids) /
                            sum(values[i][1] for i in ids), tuple(-i for i in ids))
                best = max((r for r in base["triples"] if r["passed"]), key=rank)
                ids = best["indices"]
                selections.append({"family": packet["family"], "sourceSha256": packet["sourceSha256"],
                                   **best, "meanLogProbability": rank(best)[1],
                                   "unknownTokens": sum(values[i][2] for i in ids),
                                   "planSha256": [_external._base._audit.digest(candidates[i]["plan"]) for i in ids]})
            timing["orders"][str(order)] = {"heldoutScoringSeconds": heldout_seconds,
                                            "pilotSelectionSeconds": time.perf_counter()-start}
            reports.append({"method": arm, "order": order, "heldout": scores,
                            "vocabularySize": len(model.vocab), "families": selections,
                            "passingFamilies": sum(r["passed"] for r in selections)})
        timings[arm] = timing
    # Matched vocabulary and held-out prediction denominators across all arms.
    for row in reports:
        _external.need(row["vocabularySize"] == reports[0]["vocabularySize"], "Vocabulary drift")
        _external.need(row["passingFamilies"] == 12, "Pilot gate")
        fresh = row["heldout"]["fresh"]
        _external.need(fresh["predictedTokens"] == 34672 and fresh["unknownTokens"] == 5704 and
                       fresh["segments"] == 1922 and row["vocabularySize"] == 3900,
                       "Independent fresh denominator mismatch")
        _external.need(math.isclose(fresh["perplexity"], FRESH_REFERENCE[row["method"]][row["order"]-2],
                                    rel_tol=1e-8), "Independent fresh perplexity mismatch")
        for role in ("development", "test", "fresh"):
            for key in ("segments", "predictedTokens", "unknownTokens"):
                _external.need(row["heldout"][role][key] == reports[0]["heldout"][role][key],
                               "Unmatched heldout denominator")
    return {"schema": "BFL-external-kn-fresh-holdout/1", "exportSha256": baseline["exportSha256"],
            "corpus": provenance, "models": reports, "discount": DISCOUNT,
            "selectedModel": None, "previousBooksExploratory": True,
            "humanNaturalnessMeasured": False, "humanMemorabilityMeasured": False,
            "semanticReviewPerformed": False, "admittedSources": 0}, timings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    for role in (*_external.BOOKS, "fresh"):
        parser.add_argument("--" + role, type=Path, required=True)
    parser.add_argument("--timing", type=Path, required=True)
    args = parser.parse_args()
    result, timing = evaluate(args.export.read_bytes(),
                              {r: getattr(args, r).read_bytes() for r in (*_external.BOOKS, "fresh")})
    args.timing.write_text(json.dumps(timing, sort_keys=True, indent=2)+"\n", encoding="utf-8")
    print(json.dumps(result, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
