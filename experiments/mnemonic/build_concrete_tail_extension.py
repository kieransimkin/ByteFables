"""Experimental concrete nominal tail extensions from frozen lexical evidence.

These are imaginative design labels, not attested collocations or canon.
Reuse the established noun primary-sense and pronunciation screening.
"""
import argparse
import json
from pathlib import Path
from hashlib import sha256
from functools import lru_cache
from nltk.corpus import wordnet as wn
from build_compact_clauses import WORD, MODALS, EXCLUDED
from build_valency_packs import FLAG
from build_frame_screened_openings import EVIDENCE_SHA
from build_compound_images import select_group

CONCRETE = ["noun.artifact", "noun.object", "noun.animal", "noun.plant", "noun.food"]
MATERIAL = ["noun.substance", "noun.body", "noun.shape"]
RULES = [
    {"id":"role-design", "modifierClasses":["noun.person"], "headClasses":CONCRETE},
    {"id":"role-costume", "modifierClasses":CONCRETE+MATERIAL, "headClasses":["noun.person"]},
    {"id":"place-design", "modifierClasses":CONCRETE+MATERIAL+["noun.person","noun.phenomenon"], "headClasses":["noun.location"]},
    {"id":"living-material", "modifierClasses":MATERIAL, "headClasses":["noun.animal","noun.plant","noun.food"]},
    {"id":"natural-material", "modifierClasses":MATERIAL+["noun.phenomenon"], "headClasses":["noun.substance","noun.shape","noun.phenomenon"]},
]
def build(evidence, wordnet):
    @lru_cache(maxsize=None)
    def flagged(w):
        return any(FLAG.search(s.definition()) for s in wordnet.synsets(w))
    mods, heads = {}, {}
    classes = {c for rule in RULES for c in rule["modifierClasses"]+rule["headClasses"]}
    for w, row in sorted(evidence["words"].items()):
        if not WORD.fullmatch(w) or w in MODALS | EXCLUDED or flagged(w): continue
        z, syllables = row.get("zipf"), row.get("syllables")
        if not isinstance(z,(float,int)) or z < 2.5 or not isinstance(syllables,int) or not 1 <= syllables <= 3: continue
        lemma = wordnet.morphy(w,"n")
        if not lemma or not WORD.fullmatch(lemma) or lemma in MODALS | EXCLUDED or flagged(lemma): continue
        senses = wordnet.synsets(lemma,pos="n")
        surface = wordnet.synsets(w,pos="n")
        if not senses or not surface or surface[0] != senses[0]: continue
        sense = senses[0]
        if sense.lexname() not in classes: continue
        # Only uninflected/mass nouns for both roles, avoiding an inferred plural.
        if w != lemma: continue
        rec = (lemma,sense.name(),sense.lexname())
        mods[w] = rec; heads[w] = rec
    groups=[]
    for rule in RULES:
        first, second = select_group(rule,mods,heads,lambda _:set())
        def cap(ws):
            return sorted(sorted(ws,key=lambda w:(-evidence["words"][w]["zipf"],w))[:6000])
        first,second=cap(first),cap(second)
        if first and second:groups.append({"id":rule["id"],"first":first,"second":second})
    if not groups: raise ValueError("No additional candidate groups")
    return groups, {w:{"lemma":r[0],"sense":r[1],"lexname":r[2]} for w,r in mods.items() if any(w in g["first"] or w in g["second"] for g in groups)}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("evidence");p.add_argument("output");a=p.parse_args()
    raw=Path(a.evidence).read_bytes()
    assert sha256(raw).hexdigest()==EVIDENCE_SHA
    evidence=json.loads(raw)
    assert evidence["schema"]=="BFL-lexical-evidence/0" and wn.get_version()=="3.0"
    groups,words=build(evidence,wn)
    out={"schema":"BFL-concrete-tail-extension/1","evidenceSha256":EVIDENCE_SHA,"wordnetVersion":"3.0","groups":groups,"words":words,
         "limitations":"Primary noun senses, uninflected forms and existing lexical evidence; imaginative class-level labels, no attestation, pair-level semantic review or human recall claim."}
    Path(a.output).write_text(json.dumps(out,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
    print(json.dumps([{"id":g["id"],"first":len(g["first"]),"second":len(g["second"])} for g in groups],indent=2))
if __name__=="__main__":main()
