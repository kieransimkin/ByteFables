"""Independent historical-fiction ngram control; aggregate diagnostics only."""
from __future__ import annotations

import argparse
from collections import Counter
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import re
import time

_spec = importlib.util.spec_from_file_location("baseline", Path(__file__).with_name("potbot-typed-rewrite-exhaustive.py"))
_base = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_base)

BOOKS = {
    "train": ("1342", "GITenberg/Pride-and-Prejudice_1342", "81db45c9c48c592f0b77f01fc59e677ad0a5634e",
              "1342.txt", "0a7d439c2f34b0dfacb88b7116429a9575b5735c", "ascii"),
    "development": ("46", "GITenberg/A-Christmas-Carol_46", "b173bd3787848ecbded8d036ed9f5326c738da19",
                    "46.txt", "965b5e85a21b935941469b28dd525b9d89baed0d", "ascii"),
    "test": ("1661", "GITenberg/The-Adventures-of-Sherlock-Holmes_1661", "7e5dd2703fbf503c004063e96ab7c61262375e5f",
             "1661-8.txt", "ea9235417718bb0a438795c1dd7cbf65472b40fb", "latin-1"),
}
BOS, EOS, UNK = "<bos>", "<eos>", "<unk>"
ORDERS = (1, 2, 3)
SMOOTHING = ('fixed', 'witten-bell', 'absolute-discount')


def need(ok, message):
    if not ok:
        raise ValueError(message)


def git_blob(raw):
    return hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()


def tokens(text):
    return tuple(re.findall(r"[a-z0-9]+", _base.normal(text)))


def segments(raw, encoding):
    text = raw.decode(encoding)
    starts = list(re.finditer(r"^\*\*\* START OF THIS PROJECT GUTENBERG EBOOK[^\r\n]*\*\*\*\r?$", text, re.M))
    ends = list(re.finditer(r"^\*\*\* END OF THIS PROJECT GUTENBERG EBOOK[^\r\n]*\*\*\*\r?$", text, re.M))
    need(len(starts) == len(ends) == 1 and starts[0].end() < ends[0].start(), "Book boundary mismatch")
    body = text[starts[0].end():ends[0].start()]
    # Deterministic punctuation-based segments, not linguistic sentence annotation.
    return [s for part in re.split(r"[.!?]+", body) if (s := tokens(part))]


def load_book(role, raw):
    ident, repo, commit, path, blob, encoding = BOOKS[role]
    need(git_blob(raw) == blob, "Corpus blob mismatch: " + role)
    return segments(raw, encoding), {"bookId": ident, "repository": repo, "commit": commit,
                                    "path": path, "gitBlobSha1": blob,
                                    "sha256": hashlib.sha256(raw).hexdigest(), "encoding": encoding}


class LM:
    """Count model with fixed recursive interpolation and shared vocabulary."""
    def __init__(self, training, *, smoothing="fixed"):
        need(smoothing in SMOOTHING, "Unknown smoothing method")
        self.smoothing = smoothing
        counts = Counter(w for s in training for w in s)
        self.vocab = {w for w, count in counts.items() if count >= 2} | {EOS, UNK}
        self.ngrams = {n: Counter() for n in ORDERS}
        self.contexts = {n: Counter() for n in ORDERS}
        for sentence in training:
            history = (BOS, BOS)
            for token in (*self.map(sentence), EOS):
                for n in ORDERS:
                    ctx = history[-(n-1):] if n > 1 else ()
                    self.ngrams[n][ctx + (token,)] += 1
                    self.contexts[n][ctx] += 1
                history = (history[-1], token)
        # Count distinct observed continuations per history, using train only.
        self.types = {n: Counter() for n in (2, 3)}
        if smoothing != "fixed":
            for n in (2, 3):
                for key in self.ngrams[n]:
                    self.types[n][key[:-1]] += 1

    def map(self, sentence):
        return tuple(w if w in self.vocab else UNK for w in sentence)

    def probability(self, history, word, order):
        p = (self.ngrams[1][(word,)] + 1) / (self.contexts[1][()] + len(self.vocab))
        for n in range(2, order + 1):
            ctx = history[-(n-1):]
            count = self.contexts[n][ctx]
            if count == 0:
                continue
            hit = self.ngrams[n][ctx + (word,)]
            if self.smoothing == "fixed":
                # Original fixed pseudo-count; keep the historical control.
                p = (hit + 5 * p) / (count + 5)
            else:
                types = self.types[n][ctx]
                if self.smoothing == "witten-bell":
                    p = (hit + types * p) / (count + types)
                else:
                    # Fixed D=0.75; interpolated ordinary absolute discount,
                    # not Kneser-Ney (lower-order counts are not continuation counts).
                    p = (max(hit - .75, 0) + .75 * types * p) / count
        return p

    def score(self, sentence, order):
        need(order in ORDERS, "Unknown order")
        seq = self.map(sentence)
        history = (BOS, BOS)
        terms = []
        for word in (*seq, EOS):
            terms.append(math.log(self.probability(history, word, order)))
            history = (history[-1], word)
        return math.fsum(terms), len(terms), seq.count(UNK)


def corpus_score(model, sentences, order):
    scores = [model.score(s, order) for s in sentences]
    n = sum(r[1] for r in scores)
    need(n > 0, "Empty evaluation split")
    logp = math.fsum(r[0] for r in scores)
    return {"segments": len(scores), "predictedTokens": n, "unknownTokens": sum(r[2] for r in scores),
            "crossEntropyNats": -logp / n, "perplexity": math.exp(-logp / n)}


def evaluate(export_raw, books, *, smoothing="fixed"):
    need(set(books) == set(BOOKS), "Exact corpus roles required")
    baseline = _base.evaluate(export_raw)
    frozen = _base._audit.load(export_raw)
    packets = [x["packet"] for x in frozen["packets"]]
    pilot = {tokens(r["text"]) for p in packets for r in p["renderings"]}
    splits, provenance, seen = {}, {}, set(pilot)
    for role in BOOKS:
        raw_segments, identity = load_book(role, books[role])
        clean = []
        duplicates = 0
        pilot_matches = 0
        for s in raw_segments:
            if s in pilot:
                pilot_matches += 1
            elif s in seen:
                duplicates += 1
            else:
                clean.append(s)
                seen.add(s)
        need(bool(clean), "Empty corpus split")
        splits[role] = clean
        provenance[role] = {**identity, "inputSegments": len(raw_segments),
                            "retainedSegments": len(clean), "excludedDuplicateSegments": duplicates,
                            "excludedExactPilotMatches": pilot_matches}
    start = time.perf_counter()
    model = LM(splits["train"], smoothing=smoothing)
    train_seconds = time.perf_counter() - start
    methods, timings = [], {}
    for order in ORDERS:
        start = time.perf_counter()
        metrics = {role: corpus_score(model, splits[role], order) for role in ("development", "test")}
        eval_seconds = time.perf_counter() - start
        start = time.perf_counter()
        rows = []
        for packet, base in zip(packets, baseline["families"]):
            candidates = [r for r in packet["renderings"] if not r["canonical"]]
            need(packet["family"] == base["family"] and [r["plan"] for r in candidates] == base["noncanonicalPlans"],
                 "Pilot binding")
            scores = [model.score(tokens(r["text"]), order) for r in candidates]
            def rank(row):
                ids = row["indices"]
                return row["stylePasses"], math.fsum(scores[i][0] for i in ids) / sum(scores[i][1] for i in ids), tuple(-i for i in ids)
            best = max((r for r in base["triples"] if r["passed"]), key=rank)
            rows.append({"family": packet["family"], "sourceSha256": packet["sourceSha256"],
                         "packetSha256": base["packetSha256"], **best,
                         "meanLogProbability": rank(best)[1],
                         "unknownTokens": sum(scores[i][2] for i in best["indices"]),
                         "planSha256": [_base._audit.digest(candidates[i]["plan"]) for i in best["indices"]],
                         "sharedWithEditOptimal": len(set(best["indices"]) & set(base["styleThenEditOptimal"]["indices"]))})
        timings[str(order)] = {"heldoutScoringSeconds": eval_seconds, "pilotSelectionSeconds": time.perf_counter()-start}
        methods.append({"order": order, "heldout": metrics, "families": rows,
                        "passingFamilies": sum(r["passed"] for r in rows),
                        "meanWordEdit": math.fsum(r["meanWordEdit"] for r in rows)/len(rows)})
    return {"schema": "BFL-external-ngram-corpus-control/1",
            "exportSha256": baseline["exportSha256"], "corpus": provenance,
            "vocabularySize": len(model.vocab),
            "ngramEntryCounts": {str(n): len(model.ngrams[n]) for n in ORDERS},
            "models": methods, "noTuning": True, "humanNaturalnessMeasured": False,
            "semanticReviewPerformed": False, "humanMemorabilityMeasured": False, "admittedSources": 0}, {
            "schema": "BFL-external-ngram-timing/1", "sharedTrainingSeconds": train_seconds, "orders": timings}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    for role in BOOKS:
        parser.add_argument("--" + role, type=Path, required=True)
    parser.add_argument("--timing", type=Path, required=True)
    args = parser.parse_args()
    report, timing = evaluate(args.export.read_bytes(), {role: getattr(args, role).read_bytes() for role in BOOKS})
    args.timing.write_text(json.dumps(timing, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
