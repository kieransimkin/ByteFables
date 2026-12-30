"""Normalized word/character backoff controls on the existing frozen pilot."""
from __future__ import annotations

import argparse
from collections import Counter
from functools import lru_cache
import importlib.util
import json
import math
from pathlib import Path
import string

_spec = importlib.util.spec_from_file_location(
    "kn", Path(__file__).with_name("potbot-external-kn-holdout.py"))
_kn = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_kn)
_ext = _kn._external
CHARS = tuple(string.ascii_lowercase + string.digits)
START, END = "^", "$"
ORDERS = (1, 2, 3)


class Spelling:
    """Distribution over nonempty normalized alphanumeric words."""

    def __init__(self, rare, known, order):
        _ext.need(order in ORDERS and bool(rare), "Nonempty rare training set and valid order")
        self.order = order
        self.known = frozenset(known)
        self.counts = [Counter() for _ in ORDERS]
        self.totals = [Counter() for _ in ORDERS]
        self.starts = Counter(w[0] for w in rare)
        self.start_total = len(rare)
        for word in rare:
            _ext.need(bool(word) and all(c in CHARS for c in word), "Invalid normalized word")
            history = START + word[0]
            for ch in (*word[1:], END):
                for n in range(order):
                    ctx = history[-n:] if n else ""
                    self.counts[n][ctx, ch] += 1
                    self.totals[n][ctx] += 1
                history += ch
        # Remove the finite known lexicon from the normalized spelling support.
        self.known_mass = math.fsum(math.exp(self.raw_log(w)) for w in sorted(self.known))
        _ext.need(0 <= self.known_mass < 1, "Invalid known-word exclusion mass")
        self.log_unknown_mass = math.log1p(-self.known_mass)

    def conditional(self, history, char):
        p = (self.counts[0]["", char] + 1) / (self.totals[0][""] + len(CHARS) + 1)
        for n in range(1, self.order):
            ctx = history[-n:]
            p = (self.counts[n][ctx, char] + 5*p) / (self.totals[n][ctx] + 5)
        return p

    def raw_log(self, word):
        _ext.need(bool(word) and all(c in CHARS for c in word), "Invalid spelling")
        terms = [math.log((self.starts[word[0]] + 1)/(self.start_total + len(CHARS)))]
        history = START + word[0]
        for char in (*word[1:], END):
            terms.append(math.log(self.conditional(history, char)))
            history += char
        return math.fsum(terms)

    @lru_cache(maxsize=65536)
    def unknown_log(self, word):
        _ext.need(word not in self.known, "Known words excluded from spelling backoff")
        return self.raw_log(word) - self.log_unknown_mass


class Hybrid:
    def __init__(self, training):
        counts = Counter(w for s in training for w in s)
        self.known = {w for w,n in counts.items() if n >= 2}
        rare = sorted(w for w,n in counts.items() if n == 1)
        self.coarse = _ext.LM(training, smoothing="absolute-discount")
        self.spelling = {n: Spelling(rare, self.known, n) for n in ORDERS}
        self.rare_training_types = len(rare)

    def scores(self, sentence):
        previous = _ext.BOS
        rows = []
        for word in (*sentence, _ext.EOS):
            rare = word not in self.known and word != _ext.EOS
            mapped = _ext.UNK if rare else word
            base = math.log(self.coarse.probability((_ext.BOS,previous),mapped,2))
            extra = tuple(self.spelling[n].unknown_log(word) if rare else 0.0 for n in ORDERS)
            rows.append((base,extra,rare,len(word) if rare else 0))
            previous = mapped
        return rows


def aggregate(rows):
    size = len(rows)
    _ext.need(size > 0, "Empty prediction denominator")
    rare = [r for r in rows if r[2]]
    chars = sum(r[3] for r in rare)
    base = -math.fsum(r[0] for r in rows)/size
    result = {}
    for i,n in enumerate(ORDERS):
        cost = -math.fsum(r[1][i] for r in rare)
        entropy = base + cost/size
        result[str(n)] = {"wordCrossEntropyNats":entropy,"wordPerplexity":math.exp(entropy),
                         "rareSpellingNatsPerWord":cost/len(rare) if rare else None,
                         "rareSpellingBitsPerCharacter":cost/(chars*math.log(2)) if chars else None}
    return {"predictedTokens":size,"rareTokens":len(rare),"rareCharacters":chars,
            "coarseCrossEntropyNats":base,"coarsePerplexity":math.exp(base),"spellingOrders":result}


def evaluate(raw, books):
    packets,splits,provenance = _kn.load_splits(raw,books)
    baseline = _ext._base.evaluate(raw)
    model = Hybrid(splits["train"])
    heldout = {role:aggregate([r for s in splits[role] for r in model.scores(s)])
               for role in ("development","test","fresh")}
    families = []
    for packet,base in zip(packets,baseline["families"]):
        candidates = [r for r in packet["renderings"] if not r["canonical"]]
        _ext.need(packet["family"] == base["family"] and
                  [r["plan"] for r in candidates] == base["noncanonicalPlans"],"Pilot binding")
        scores = [model.scores(_ext.tokens(r["text"])) for r in candidates]
        arms = {}
        for order in (0,*ORDERS):
            def rank(row):
                ids = row["indices"]
                cells = [r for i in ids for r in scores[i]]
                return (row["stylePasses"],
                        math.fsum(r[0]+(r[1][order-1] if order else 0) for r in cells)/len(cells),
                        tuple(-i for i in ids))
            best = max((r for r in base["triples"] if r["passed"]),key=rank)
            ids = best["indices"]
            arms[str(order)] = {**best,"planSha256":[_ext._base._audit.digest(candidates[i]["plan"]) for i in ids],
                                "rareTokens":sum(r[2] for i in ids for r in scores[i])}
        families.append({"family":packet["family"],"sourceSha256":packet["sourceSha256"],
                         "packetSha256":base["packetSha256"],"arms":arms})
    return {"schema":"BFL-open-vocabulary-character-control/1","exportSha256":baseline["exportSha256"],
            "corpus":provenance,"knownWords":len(model.known),"rareTrainingTypes":model.rare_training_types,
            "knownMass":{str(n):model.spelling[n].known_mass for n in ORDERS},
            "heldout":heldout,"families":families,"exploratoryReusedBooks":True,
            "humanNaturalnessMeasured":False,"humanMemorabilityMeasured":False,
            "semanticReviewPerformed":False,"admittedSources":0}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export",type=Path)
    for role in (*_ext.BOOKS,"fresh"):
        parser.add_argument("--"+role,type=Path,required=True)
    args=parser.parse_args()
    print(json.dumps(evaluate(args.export.read_bytes(),
          {r:getattr(args,r).read_bytes() for r in (*_ext.BOOKS,"fresh")}),sort_keys=True,indent=2))


if __name__=="__main__":
    main()
