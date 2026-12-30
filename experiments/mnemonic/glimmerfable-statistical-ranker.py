"""GlimmerFable research ranker: matched statistical arms, never codec admission."""
from __future__ import annotations

import argparse
from collections import Counter
import importlib.util
import json
import math
from pathlib import Path
import time


def load(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(name+".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


_ctx = load("potbot-contextual-rare-spelling-control")
_sub = load("potbot-marginal-subword-spelling-control")
_cache = load("potbot-rare-spelling-reuse-cache")
_char = _ctx._char
_ext = _char._ext
SPELLING_ARMS = ("char-1","char-2","char-3","piece-0","piece-64","piece-128",
                 "shuffled-context","observed-context","local-cache","rolling-cache")
ARMS = ("coarse",*SPELLING_ARMS)
PILOT_ARMS = tuple(a for a in ARMS if a != "rolling-cache")
ROLES = ("development","test","fresh")


class Ranker:
    """One train-only vocabulary; each scoring call owns its transient cache.

    Research interface only. A score or structural pass cannot grant admission.
    """
    def __init__(self, training):
        training = tuple(tuple(s) for s in training)
        self.context = _ctx.Contextual(training)
        self.base = self.context.base
        counts = Counter(w for s in training for w in s)
        rare = sorted(w for w,n in counts.items() if n == 1)
        self.pieces = {f"piece-{n}": _sub.Pieces(s,self.base.known)
                       for n,s in _sub.learn(rare).items()}

    def score_segments(self, segments, arm):
        _ext.need(arm in ARMS,"Unknown statistical arm")
        rolling = _cache.Cache(self.base.known) if arm == "rolling-cache" else None
        for sentence in segments:
            sentence = tuple(sentence)
            _ext.need(all(isinstance(w,str) and w and all(c in _char.CHARS for c in w) for w in sentence),
                      "Expected normalized word tokens, without EOS")
            previous = mapped_previous = _ext.BOS
            cache = _cache.Cache(self.base.known) if arm == "local-cache" else rolling
            for word in (*sentence,_ext.EOS):
                rare = word not in self.base.known and word != _ext.EOS
                mapped = _ext.UNK if rare else word
                base = math.log(self.base.coarse.probability((_ext.BOS,mapped_previous),mapped,2))
                extra = 0.0
                if rare and arm != "coarse":
                    if arm.startswith("char-"):
                        extra = self.base.spelling[int(arm[-1])].unknown_log(word)
                    elif arm in self.pieces:
                        extra = self.pieces[arm].unknown_log(word)
                    elif arm in _ctx.ARMS[1:]:
                        group = _ctx.bucket(previous)
                        expert = self.context.experts[arm].get(group)
                        extra = self.base.spelling[3].unknown_log(word)
                        if expert is not None:
                            count = self.context.counts[arm][group]
                            weight = count/(count+_ctx.PRIOR_STRENGTH)
                            extra = _ctx.logmix(extra,expert.unknown_log(word),weight)
                    else:
                        extra = cache.log_probability(word,self.base.spelling[3].unknown_log(word))
                yield base,extra,rare,len(word) if rare else 0
                if cache is not None and word != _ext.EOS:
                    cache.observe(word)
                previous,mapped_previous = word,mapped

    def candidate_scores(self, candidates, arm):
        _ext.need(arm in PILOT_ARMS,"Rolling cache has no independent candidate scope")
        # Each alternative is scored from an empty prefix, never another candidate.
        return [tuple(self.score_segments([_ext.tokens(r["text"])],arm)) for r in candidates]

    def rank_packet(self, packet, ledger, arm):
        candidates = [r for r in packet["renderings"] if not r["canonical"]]
        _ext.need(ledger["packetSha256"] == _ext._base._audit.digest(packet) and
                  ledger["sourceSha256"] == packet["sourceSha256"] and
                  [r["plan"] for r in candidates] == ledger["noncanonicalPlans"],"Pilot binding")
        scores = self.candidate_scores(candidates,arm)
        def rank(row):
            ids = row["indices"]
            cells = [r for i in ids for r in scores[i]]
            return row["stylePasses"],math.fsum(r[0]+r[1] for r in cells)/len(cells),tuple(-i for i in ids)
        best = max((r for r in ledger["triples"] if r["passed"]),key=rank)
        ids = best["indices"]
        return {**best,"meanLogProbability":rank(best)[1],
                "planSha256":[_ext._base._audit.digest(candidates[i]["plan"]) for i in ids],
                "rareTokens":sum(r[2] for i in ids for r in scores[i])}


def aggregate(rows,arm):
    _ext.need(arm in ARMS,"Unknown statistical arm")
    rows = list(rows)
    n = len(rows)
    _ext.need(n > 0,"Empty denominator")
    rare = [r for r in rows if r[2]]
    chars = sum(r[3] for r in rare)
    base = -math.fsum(r[0] for r in rows)/n
    cost = -math.fsum(r[1] for r in rare)
    entropy = base+cost/n
    return {"eventSpace":"coarse-unk" if arm == "coarse" else "actual-normalized-word",
            "predictedTokens":n,"rareTokens":len(rare),"rareCharacters":chars,
            "wordCrossEntropyNats":entropy,"wordPerplexity":math.exp(entropy),
            "rareSpellingNatsPerWord":cost/len(rare) if rare and arm != "coarse" else None}


def evaluate(raw,books):
    packets,splits,provenance = _char._kn.load_splits(raw,books)
    baseline = _ext._base.evaluate(raw)
    start = time.perf_counter()
    model = Ranker(splits["train"])
    training_seconds = time.perf_counter()-start
    families = [{"family":p["family"],"sourceSha256":p["sourceSha256"],
                 "packetSha256":b["packetSha256"],"arms":{},
                 "structuralControls":{k:{**b[k],"planSha256":[_ext._base._audit.digest(b["noncanonicalPlans"][i])
                                      for i in b[k]["indices"]]}
                    for k in ("firstFeasible","styleThenEditOptimal")}}
                for p,b in zip(packets,baseline["families"])]
    heldout,timing = {},{}
    for arm in ARMS:
        start = time.perf_counter()
        heldout[arm] = {role:aggregate(model.score_segments(splits[role],arm),arm) for role in ROLES}
        scoring = time.perf_counter()-start
        selection = None
        if arm in PILOT_ARMS:
            start = time.perf_counter()
            for packet,b,f in zip(packets,baseline["families"],families):
                f["arms"][arm] = model.rank_packet(packet,b,arm)
            selection = time.perf_counter()-start
        timing[arm] = {"heldoutScoringSeconds":scoring,"pilotSelectionSeconds":selection}
    for arm in ARMS:
        for role in ROLES:
            for key in ("predictedTokens","rareTokens","rareCharacters"):
                _ext.need(heldout[arm][role][key] == heldout["coarse"][role][key],"Unmatched denominator")
    return {"schema":"BFL-glimmerfable-statistical-ranker/1","modelFamily":"GlimmerFable",
            "exportSha256":baseline["exportSha256"],"corpus":provenance,
            "heldout":heldout,"families":families,"pilotArms":list(PILOT_ARMS),
            "selectedModel":None,"exploratoryReusedBooks":True,
            "humanNaturalnessMeasured":False,"humanMemorabilityMeasured":False,
            "semanticReviewPerformed":False,"admittedSources":0}, {
            "schema":"BFL-glimmerfable-statistical-ranker-timing/1",
            "sharedTrainingSeconds":training_seconds,"armOrder":list(ARMS),
            "sequentialSharedCaches":True,"arms":timing}


def verify_replay(report, directory):
    """Cross-check independently generated CI ledgers, not a trust/admission gate."""
    specs = (
        ("open-vocabulary-character-report.json",{"char-1":"1","char-2":"2","char-3":"3","coarse":"0"},"character"),
        ("marginal-subword-spelling-report.json",{a:a for a in SPELLING_ARMS[:6]},"arms"),
        ("contextual-rare-spelling-report.json",{"shuffled-context":"shuffled-context",
         "observed-context":"observed-context","char-3":"global"},"arms"),
        ("rare-spelling-reuse-cache-report.json",{"char-3":"global","local-cache":"local-cache",
         "rolling-cache":"rolling-cache"},"arms"),
    )
    for filename,mapping,kind in specs:
        prior = json.loads((directory/filename).read_text(encoding="utf-8"))
        _ext.need(prior["exportSha256"] == report["exportSha256"] and
                  prior["corpus"] == report["corpus"],"Replay corpus binding: "+filename)
        previous = {f["family"]:f for f in prior["families"]}
        _ext.need(set(previous) == {f["family"] for f in report["families"]},"Replay family coverage")
        for arm,old in mapping.items():
            for role in ROLES:
                row = prior["heldout"][role]
                actual = report["heldout"][arm][role]
                expected = (row["coarseCrossEntropyNats"] if old == "0" else
                            row["spellingOrders"][old]["wordCrossEntropyNats"] if kind == "character" else
                            row["arms"][old]["wordCrossEntropyNats"])
                _ext.need(math.isclose(actual["wordCrossEntropyNats"],expected,rel_tol=0,abs_tol=1e-12),
                          "Replay score: "+filename+" "+arm+" "+role)
                _ext.need(all(actual[k] == row[k] for k in ("predictedTokens","rareTokens","rareCharacters")),
                          "Replay denominator: "+filename)
            if arm not in PILOT_ARMS:
                continue
            for f in report["families"]:
                prev = previous[f["family"]]
                _ext.need(all(prev[k] == f[k] for k in ("packetSha256","sourceSha256")),"Replay identity")
                _ext.need(f["arms"][arm]["planSha256"] == prev["arms"][old]["planSha256"],
                          "Replay selection: "+filename+" "+arm+" "+f["family"])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export",type=Path)
    for role in (*_ext.BOOKS,"fresh"):
        parser.add_argument("--"+role,type=Path,required=True)
    parser.add_argument("--timing",type=Path,required=True)
    parser.add_argument("--check-directory",type=Path,required=True)
    args=parser.parse_args()
    report,timing=evaluate(args.export.read_bytes(),{r:getattr(args,r).read_bytes() for r in (*_ext.BOOKS,"fresh")})
    verify_replay(report,args.check_directory)
    args.timing.write_text(json.dumps(timing,sort_keys=True,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(report,sort_keys=True,indent=2))


if __name__=="__main__":
    main()
