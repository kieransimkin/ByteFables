"""Prepare reproducible role-aware contextual policy contrasts and vectors.

No secret phrases or human labels. The declared action-target graph supplies
labels; the model receives lexical vectors, never action membership tables.
"""
import argparse
import hashlib
import json
import random
import re
from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path

from semantic_embeddings import project, DIM, SCALE
from semantic_lexicon import resource_hash

def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def write(path, data):
    Path(path).write_text(json.dumps(data, sort_keys=True, separators=(",", ":"))+"\n", encoding="utf-8")

def primary_features(wn, word, pos):
    lemma = wn.morphy(word, pos) or word
    ss = wn.synsets(lemma, pos=pos)
    if not ss:
        return lemma, []
    s = ss[0]
    features = {"syn:"+s.name(), "lex:"+s.lexname()}
    visited, frontier = {s}, {s}
    for _ in range(5):
        frontier = {h for n in frontier for h in n.hypernyms()+n.instance_hypernyms()}-visited
        visited.update(frontier)
        features.update("hyp:"+h.name() for h in frontier)
    if pos == "v":
        features.update("frame:"+str(f) for l in s.lemmas() if l.name() == lemma for f in l.frame_ids())
    return lemma, sorted(features)

def prepare(pack, source, wn):
    if pack.get("schema") != "BFL-corpus-packs/1":
        raise ValueError("Expected valency pack")
    profiles = {p["id"]: p for p in pack["profiles"]}
    roles = {k: set() for k in ["actors", "verbs", "targets", "modifiers"]}
    for p in profiles.values():
        roles["modifiers"].update(p["modifiers"])
        for g in p["groups"]:
            roles["actors"].update(g["actors"])
            for a in g["actions"]:
                roles["verbs"].update(a["verbs"])
                roles["targets"].update(a["objects"])
                roles["modifiers"].update(a["objectMods"])
    @lru_cache(maxsize=None)
    def lemma(word):
        return wn.morphy(word, "v") or word
    def split(verb):
        return "holdout" if int.from_bytes(hashlib.sha256(("BFL-context-v0:"+lemma(verb)).encode()).digest()[:4],"big")%5 == 0 else "train"

    def accepted(p, triple):
        actor, verb, target = triple
        return any(actor in g["actors"] and any(verb in a["verbs"] and target in a["objects"] for a in g["actions"]) for g in p["groups"])
    def parse(text):
        if not re.fullmatch(r"[A-Z][a-z]* [a-z]+ [a-z]+\.", text):
            raise ValueError("Expected canonical three-word contrast")
        return text[:-1].lower().split(" ")
    def sentence(t):
        return " ".join(t).capitalize()+"."
    rows, used = [], set()
    rng = random.Random(0x43545830)
    def key(a, v, pos, neg):
        return (a,v,*sorted([pos,neg]))
    def add(p, actor, verb, pos, neg, kind, block=None):
        k = key(actor,verb,pos,neg)
        if k in used:
            return False
        good, bad = [actor,verb,pos], [actor,verb,neg]
        if not accepted(p,good) or accepted(p,bad):
            raise ValueError("Inconsistent declared-language contrast")
        used.add(k)
        reverse = bool(rng.getrandbits(1))
        rows.append({"profile":p["id"], "verb":verb, "lemma":lemma(verb), "split":split(verb),
                     "left":sentence(bad if reverse else good), "right":sentence(good if reverse else bad),
                     "choice":"right" if reverse else "left", "kind":kind, "block":block})
        return True
    for r in source:
        p = profiles[r["profile"]]
        if r["choice"] not in {"left","right"}:
            raise ValueError("Invalid contrast choice")
        left,right = parse(r["left"]),parse(r["right"])
        good,bad = (left,right) if r["choice"] == "left" else (right,left)
        if good[:2] != bad[:2] or good[1] != r["verb"] or good[2] == bad[2]:
            raise ValueError("Not a matched target contrast")
        add(p,*good,bad[2],"original")
    # Reciprocal blocks have identical actor and two targets, with the
    # preferred target reversing when the verb changes. A target-only scorer
    # can never get both directions right. Both verb lemmas share a split.
    blocks = 0
    for p in profiles.values():
        if "-familiar-" in p["id"]:
            continue
        for g in p["groups"]:
            for i,a in enumerate(g["actions"]):
                for b in g["actions"][i+1:]:
                    oa,ob = sorted(set(a["objects"])-set(b["objects"])),sorted(set(b["objects"])-set(a["objects"]))
                    if not oa or not ob:
                        continue
                    for part in ["train","holdout"]:
                        va,vb = [v for v in a["verbs"] if split(v)==part],[v for v in b["verbs"] if split(v)==part]
                        if not va or not vb:
                            continue
                        for _ in range(12):
                            actor,v,w,x,y = rng.choice(g["actors"]),rng.choice(va),rng.choice(vb),rng.choice(oa),rng.choice(ob)
                            if lemma(v)==lemma(w) or key(actor,v,x,y) in used or key(actor,w,y,x) in used:
                                continue
                            block = "swap-"+str(blocks)
                            add(p,actor,v,x,y,"reciprocal",block)
                            add(p,actor,w,y,x,"reciprocal",block)
                            blocks += 1
    if not all(any(r["split"]==s and r["kind"]==k for r in rows) for s in ["train","holdout"] for k in ["original","reciprocal"]):
        raise ValueError("Insufficient matched contrast split")
    docs = {}
    for pos, words in [("n",roles["actors"]|roles["targets"]),("v",roles["verbs"])]:
        for w in sorted(words):
            _,f = primary_features(wn,w,pos)
            docs[pos+":"+w] = f
    vectors = project(docs)
    return rows, {k:sorted(v) for k,v in roles.items()}, {
        "nouns":{k[2:]:v for k,v in vectors.items() if k.startswith("n:")},
        "verbs":{k[2:]:v for k,v in vectors.items() if k.startswith("v:")}}, blocks

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ["packs","contrasts","dataset","vectors"]:
        p.add_argument("--"+name,required=True)
    a=p.parse_args()
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    pack=json.loads(Path(a.packs).read_text(encoding="utf-8"))
    lines=Path(a.contrasts).read_text(encoding="utf-8").splitlines()
    meta=json.loads(lines[0])
    if meta.get("schema")!="BFL-valency-contrasts/1" or meta.get("packsSha256")!=digest(a.packs):
        raise ValueError("Contrast provenance does not match pack")
    rows,roles,vectors,blocks=prepare(pack,list(map(json.loads,lines[1:])),wn)
    provenance={"packsSha256":digest(a.packs),"contrastsSha256":digest(a.contrasts),
                "builderSha256":digest(__file__),"wordnetVersion":wn.get_version(),"wordnet":resource_hash(wn),
                "split":"SHA256 of prefixed WordNet verb lemma modulo five",
                "projection":"primary-sense shared signed random indexing, 64 int8 dimensions"}
    write(a.dataset,{"schema":"BFL-contextual-contrasts/0","provenance":provenance,"rows":rows})
    write(a.vectors,{"schema":"BFL-contextual-vectors/0","provenance":provenance,"dimension":DIM,"scale":SCALE,"roles":roles,"vectors":vectors})
    print(json.dumps({"schema":"BFL-contextual-source-report/0","pairs":len(rows),"reciprocalBlocks":blocks,
         "split":{s:{"pairs":sum(r["split"]==s for r in rows),"lemmas":len({r["lemma"] for r in rows if r["split"]==s}),
                      "reciprocalPairs":sum(r["split"]==s and r["kind"]=="reciprocal" for r in rows)} for s in ["train","holdout"]},
         "roleCounts":{k:len(v) for k,v in roles.items()},"vectorCounts":{k:len(v) for k,v in vectors.items()},
         "datasetSha256":digest(a.dataset),"vectorsSha256":digest(a.vectors),
         "warning":"Policy-derived comparisons, not independent human preference or recall."},indent=2))

if __name__=="__main__":
    main()
