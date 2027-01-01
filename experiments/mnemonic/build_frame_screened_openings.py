"""Screen additional finite opening verbs; editorial scene association, not canon."""
import argparse
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
import re
from nltk.corpus import wordnet as wn
from build_compact_clauses import third_person, MODALS, EXCLUDED
from build_valency_packs import FLAG

EVIDENCE_SHA = "59c74871bb47ab164089a4b5935ba482c702a3b4ad74707c952350420fc509e3"
def sha(raw): return sha256(raw).hexdigest()
def tense(surface, lemma):
    if surface == third_person(lemma): return "present"
    if lemma.endswith("e"): forms = {lemma + "d"}
    elif re.search(r"[^aeiou]y$", lemma): forms = {lemma[:-1] + "ied"}
    else: forms = {lemma + "ed", lemma + lemma[-1] + "ed"}
    return "past" if surface in forms else None

def build(actions, evidence, wordnet):
    @lru_cache(maxsize=None)
    def primary(surface):
        senses = wordnet.synsets(surface, pos="v")
        return senses[0] if senses else None
    @lru_cache(maxsize=None)
    def flagged(surface):
        return any(FLAG.search(s.definition()) for s in wordnet.synsets(surface))
    reserved = {w for g in actions["groups"] for pair in g["forms"] for w in pair}
    roots = [{s.name() for pair in g["forms"] for w in pair
              if (s := primary(w)) is not None} for g in actions["groups"]]
    groups = [{"setting": g["setting"], "roots": sorted(r), "candidates": []}
              for g,r in zip(actions["groups"],roots)]
    for w, record in sorted(evidence["words"].items()):
        if w in reserved or not re.fullmatch("[a-z]{2,40}", w): continue
        z, syllables = record.get("zipf"), record.get("syllables")
        if not isinstance(z,(float,int)) or z < 2.5 or not isinstance(syllables,int) or not 1 <= syllables <= 3: continue
        lemma = wordnet.morphy(w,"v")
        if not lemma or not re.fullmatch("[a-z]+",lemma) or lemma in MODALS | EXCLUDED or w in EXCLUDED: continue
        form = tense(w,lemma)
        if not form: continue
        sense = primary(lemma)
        if not sense or primary(w) != sense or flagged(w) or flagged(lemma): continue
        frames = {f for l in sense.lemmas() if l.name() == lemma for f in l.frame_ids()}
        if 2 not in frames: continue
        parents = {s.name() for s in sense.hypernyms()}
        for g,r in zip(groups,roots):
            matches = sorted(parents & r)
            if sense.name() in r: relation, root = "primary-synset", sense.name()
            elif matches: relation, root = "direct-troponym", matches[0]
            else: continue
            g["candidates"].append({"word":w,"lemma":lemma,"tense":form,
                "sense":sense.name(),"frames":sorted(frames),"relation":relation,
                "root":root,"zipf":z,"syllables":syllables})
    return groups

def main():
    p=argparse.ArgumentParser()
    p.add_argument("actions");p.add_argument("evidence");p.add_argument("output")
    a=p.parse_args()
    action_raw=Path(a.actions).read_bytes();evidence_raw=Path(a.evidence).read_bytes()
    actions,evidence=json.loads(action_raw),json.loads(evidence_raw)
    assert sha(evidence_raw)==EVIDENCE_SHA
    assert actions["schema"]=="BFL-bass-ben-finite-action-openings/1"
    assert evidence["schema"]=="BFL-lexical-evidence/0"
    assert wn.get_version()=="3.0"
    groups=build(actions,evidence,wn)
    result={"schema":"BFL-frame-screened-openings/1","actionPackSha256":sha(action_raw),
            "evidenceSha256":sha(evidence_raw),"wordnetVersion":wn.get_version(),"groups":groups,
            "limitations":"Observed surfaces, primary verb sense, lemma-specific frame 2 and one-hop scene activity relation. Editorial scene assignment; no role-specific valency, context disambiguation or human review."}
    Path(a.output).write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps({g["setting"]:len(g["candidates"]) for g in groups},indent=2))
if __name__=="__main__":main()
