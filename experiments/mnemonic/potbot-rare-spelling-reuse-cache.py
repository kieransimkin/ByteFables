"""Prefix-only rare-spelling reuse with segment-local and rolling caches."""
from __future__ import annotations

import argparse
from collections import Counter, deque
import importlib.util
import json
import math
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    "char", Path(__file__).with_name("potbot-open-vocabulary-character-control.py"))
_char = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_char)
_ext = _char._ext
WINDOW = 128
PRIOR = 20
ARMS = ("global", "local-cache", "rolling-cache")


class Cache:
    """Keep the last WINDOW actual words, with counts restricted to rare words."""
    def __init__(self, known, window=WINDOW):
        _ext.need(type(window) is int and window > 0, "Invalid cache window")
        self.known = frozenset(known)
        self.window = window
        self.words = deque()
        self.counts = Counter()
        self.total = 0

    def observe(self, word):
        _ext.need(bool(word) and all(c in _char.CHARS for c in word),
                  "Only actual normalized words enter cache")
        if len(self.words) == self.window:
            old = self.words.popleft()
            if old not in self.known:
                self.counts[old] -= 1
                self.total -= 1
                if not self.counts[old]:
                    del self.counts[old]
        self.words.append(word)
        if word not in self.known:
            self.counts[word] += 1
            self.total += 1

    def log_probability(self, word, global_log):
        _ext.need(word not in self.known and word != _ext.EOS, "Not a rare spelling")
        # (PRIOR * global probability + observed count)/(PRIOR + rare window count)
        # All mass lies on unknown spellings; empty cache is the original model.
        if not self.total:
            return global_log
        a = math.log(PRIOR) + global_log
        c = self.counts[word]
        if c:
            b = math.log(c)
            hi, lo = max(a,b), min(a,b)
            a = hi + math.log1p(math.exp(lo-hi))
        return a - math.log(PRIOR+self.total)


class Reuse:
    def __init__(self, training):
        self.base = _char.Hybrid(training)

    def score_segments(self, segments):
        rolling = Cache(self.base.known)
        for sentence in segments:
            local = Cache(self.base.known)
            for word,(base,extras,rare,length) in zip((*sentence,_ext.EOS),self.base.scores(sentence)):
                if rare:
                    global_log = extras[2]
                    logs = (global_log,local.log_probability(word,global_log),
                            rolling.log_probability(word,global_log))
                    hits = (word in local.counts, word in rolling.counts)
                else:
                    logs,hits = (0.0,)*3,(False,False)
                # Emit before observing the current token. Never feed EOS.
                yield base,logs,rare,length,hits
                if word != _ext.EOS:
                    local.observe(word)
                    rolling.observe(word)


def aggregate(rows):
    n = len(rows)
    _ext.need(n > 0,"Empty prediction denominator")
    rare = [r for r in rows if r[2]]
    chars = sum(r[3] for r in rare)
    base = -math.fsum(r[0] for r in rows)/n
    arms = {}
    for i,arm in enumerate(ARMS):
        cost = -math.fsum(r[1][i] for r in rare)
        entropy = base+cost/n
        result = {"wordCrossEntropyNats":entropy,"wordPerplexity":math.exp(entropy),
                  "rareSpellingNatsPerWord":cost/len(rare) if rare else None,
                  "rareSpellingBitsPerCharacter":cost/(chars*math.log(2)) if chars else None}
        if i:
            hits = [r for r in rare if r[4][i-1]]
            misses = [r for r in rare if not r[4][i-1]]
            result["cacheHits"] = len(hits)
            result["cacheMisses"] = len(misses)
            result["meanHitDeltaNats"] = -math.fsum(r[1][i]-r[1][0] for r in hits)/len(hits) if hits else None
            result["meanMissDeltaNats"] = -math.fsum(r[1][i]-r[1][0] for r in misses)/len(misses) if misses else None
        arms[arm] = result
    return {"predictedTokens":n,"rareTokens":len(rare),"rareCharacters":chars,
            "coarseCrossEntropyNats":base,"arms":arms}


def evaluate(raw,books):
    packets,splits,provenance = _char._kn.load_splits(raw,books)
    baseline = _ext._base.evaluate(raw)
    model = Reuse(splits["train"])
    heldout = {role:aggregate(list(model.score_segments(splits[role])))
               for role in ("development","test","fresh")}
    families = []
    for packet,base in zip(packets,baseline["families"]):
        candidates = [r for r in packet["renderings"] if not r["canonical"]]
        _ext.need(packet["family"] == base["family"] and
                  [r["plan"] for r in candidates] == base["noncanonicalPlans"],"Pilot binding")
        # Each alternative gets independent empty caches; no candidate-order effect.
        scores = [list(model.score_segments([_ext.tokens(r["text"])])) for r in candidates]
        _ext.need(all(r[1][1] == r[1][2] for s in scores for r in s),"Isolated cache scope")
        arms = {}
        for i,arm in enumerate(ARMS[:2]):
            def rank(row):
                ids = row["indices"]
                cells = [r for j in ids for r in scores[j]]
                return row["stylePasses"],math.fsum(r[0]+r[1][i] for r in cells)/len(cells),tuple(-j for j in ids)
            best = max((r for r in base["triples"] if r["passed"]),key=rank)
            arms[arm] = {**best,"planSha256":[_ext._base._audit.digest(candidates[j]["plan"]) for j in best["indices"]]}
        families.append({"family":packet["family"],"sourceSha256":packet["sourceSha256"],
                         "packetSha256":base["packetSha256"],"arms":arms})
    return {"schema":"BFL-rare-spelling-reuse-cache/1","exportSha256":baseline["exportSha256"],
            "corpus":provenance,"windowWords":WINDOW,"priorStrength":PRIOR,
            "heldout":heldout,"families":families,"pilotRollingEquivalentToLocal":True,
            "prefixOnly":True,"exploratoryReusedBooks":True,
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
