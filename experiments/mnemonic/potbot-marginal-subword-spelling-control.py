"""Exploratory BPE-piece spelling comparator with exact segmentation marginalization."""
from __future__ import annotations

import argparse
from collections import Counter
from functools import lru_cache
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
BUDGETS = (0, 64, 128)
ARMS = ("char-1", "char-2", "char-3", *(f"piece-{n}" for n in BUDGETS))


def merge(sequence, pair):
    out = []
    i = 0
    while i < len(sequence):
        if tuple(sequence[i:i+2]) == pair:
            out.append("".join(pair))
            i += 2
        else:
            out.append(sequence[i])
            i += 1
    return tuple(out)


def learn(rare, budgets=BUDGETS):
    """Train on singleton types only; lexical tie break, no cross-word merges."""
    _ext.need(bool(rare) and all(w and all(c in _char.CHARS for c in w) for w in rare),
              "Invalid training words")
    _ext.need(tuple(sorted(set(budgets))) == budgets and budgets[0] == 0,
              "Invalid budgets")
    sequences = [tuple(w) for w in sorted(rare)]
    vocabulary = set(_char.CHARS)
    merges, snapshots = [], {}
    for budget in budgets:
        while len(merges) < budget:
            counts = Counter(pair for seq in sequences for pair in zip(seq, seq[1:])
                             if "".join(pair) not in vocabulary)
            eligible = [p for p,c in counts.items() if c >= 2]
            if not eligible:
                break
            pair = min(eligible, key=lambda p: (-counts[p],p))
            vocabulary.add("".join(pair))
            merges.append(pair)
            sequences = [merge(seq,pair) for seq in sequences]
        snapshots[budget] = (tuple(sorted(vocabulary)),tuple(sequences),tuple(merges))
    return snapshots


def logadd(a,b):
    if a == -math.inf:
        return b
    if b == -math.inf:
        return a
    hi,lo = max(a,b),min(a,b)
    return hi + math.log1p(math.exp(lo-hi))


class Pieces:
    """Generative unigram piece process, marginal over all valid segmentations."""
    def __init__(self, snapshot, known):
        vocab,sequences,merges = snapshot
        self.vocab = tuple(vocab)
        self.merges = merges
        self.known = frozenset(known)
        _ext.need(set(_char.CHARS) <= set(vocab) and len(set(vocab)) == len(vocab)
                  and all(p and all(c in _char.CHARS for c in p) for p in vocab),
                  "Invalid piece vocabulary")
        first = Counter(s[0] for s in sequences)
        later = Counter(p for s in sequences for p in (*s[1:],_char.END))
        first_total = sum(first.values()) + len(vocab)
        later_total = sum(later.values()) + len(vocab) + 1
        self.first = {p:math.log((first[p]+1)/first_total) for p in vocab}
        self.later = {p:math.log((later[p]+1)/later_total) for p in (*vocab,_char.END)}
        self.lengths = tuple(sorted({len(p) for p in vocab}))
        self.known_mass = math.fsum(math.exp(self.raw_log(w)) for w in sorted(self.known))
        _ext.need(0 <= self.known_mass < 1, "Invalid known-word mass")
        self.log_unknown_mass = math.log1p(-self.known_mass)

    def raw_log(self,word):
        _ext.need(bool(word) and all(c in _char.CHARS for c in word),"Invalid spelling")
        dp = [0.0]+[-math.inf]*len(word)
        for start in range(len(word)):
            for length in self.lengths:
                stop = start+length
                if stop > len(word):
                    break
                piece = word[start:stop]
                p = (self.first if start == 0 else self.later).get(piece)
                if p is not None:
                    dp[stop] = logadd(dp[stop],dp[start]+p)
        return dp[-1]+self.later[_char.END]

    @lru_cache(maxsize=65536)
    def unknown_log(self,word):
        _ext.need(word not in self.known,"Known words excluded")
        return self.raw_log(word)-self.log_unknown_mass


class Hybrid:
    def __init__(self,training):
        self.char = _char.Hybrid(training)
        counts = Counter(w for s in training for w in s)
        rare = sorted(w for w,n in counts.items() if n == 1)
        self.pieces = {n:Pieces(snap,self.char.known) for n,snap in learn(rare).items()}

    def scores(self,sentence):
        rows = self.char.scores(sentence)
        return [(base, (*extras,*(m.unknown_log(w) if rare else 0.0 for m in self.pieces.values())),
                 rare,length)
                for w,(base,extras,rare,length) in zip((*sentence,_ext.EOS),rows)]


def aggregate(rows):
    n = len(rows)
    _ext.need(n > 0,"Empty denominator")
    rare = [r for r in rows if r[2]]
    chars = sum(r[3] for r in rare)
    base = -math.fsum(r[0] for r in rows)/n
    result = {}
    for i,arm in enumerate(ARMS):
        cost = -math.fsum(r[1][i] for r in rare)
        entropy = base+cost/n
        result[arm] = {"wordCrossEntropyNats":entropy,"wordPerplexity":math.exp(entropy),
                       "rareSpellingNatsPerWord":cost/len(rare) if rare else None,
                       "rareSpellingBitsPerCharacter":cost/(chars*math.log(2)) if chars else None}
    return {"predictedTokens":n,"rareTokens":len(rare),"rareCharacters":chars,
            "coarseCrossEntropyNats":base,"arms":result}


def evaluate(raw,books):
    packets,splits,provenance = _char._kn.load_splits(raw,books)
    baseline = _ext._base.evaluate(raw)
    model = Hybrid(splits["train"])
    heldout = {role:aggregate([r for s in splits[role] for r in model.scores(s)])
               for role in ("development","test","fresh")}
    for row in heldout.values():
        _ext.need(math.isclose(row["arms"]["char-1"]["wordCrossEntropyNats"],
                               row["arms"]["piece-0"]["wordCrossEntropyNats"],abs_tol=1e-12),
                  "Zero-merge model must reproduce character unigram")
    families = []
    for packet,base in zip(packets,baseline["families"]):
        candidates = [r for r in packet["renderings"] if not r["canonical"]]
        _ext.need(packet["family"] == base["family"] and
                  [r["plan"] for r in candidates] == base["noncanonicalPlans"],"Pilot binding")
        scores = [model.scores(_ext.tokens(r["text"])) for r in candidates]
        arms = {}
        for i,arm in enumerate(ARMS):
            def rank(row):
                ids = row["indices"]
                cells = [r for j in ids for r in scores[j]]
                return (row["stylePasses"],math.fsum(r[0]+r[1][i] for r in cells)/len(cells),
                        tuple(-j for j in ids))
            best = max((r for r in base["triples"] if r["passed"]),key=rank)
            arms[arm] = {**best,"planSha256":[_ext._base._audit.digest(candidates[j]["plan"])
                                             for j in best["indices"]]}
        families.append({"family":packet["family"],"sourceSha256":packet["sourceSha256"],
                         "packetSha256":base["packetSha256"],"arms":arms})
    return {"schema":"BFL-marginal-subword-spelling-control/1",
            "exportSha256":baseline["exportSha256"],"corpus":provenance,
            "pieceMetadata":{str(n):{"actualMerges":len(m.merges),"vocabularySize":len(m.vocab),
                "mergeSha256":hashlib.sha256(json.dumps(m.merges,separators=(",",":")).encode()).hexdigest(),
                "knownMass":m.known_mass} for n,m in model.pieces.items()},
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
