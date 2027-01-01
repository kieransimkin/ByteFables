"""Extend a qualified concrete pair manifest using evidence-backed morphology.

Retain every parent Cartesian group. New labels are editorial class
combinations; action frames are syntactic hypotheses, not attested phrases.
"""
import argparse
import json
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
from nltk.corpus import wordnet as wn
from build_compact_clauses import WORD, MODALS, EXCLUDED, CLASSES
from build_valency_packs import FLAG
from build_role_capacity import plural_matches
from build_concrete_tail_extension import RULES, CONCRETE, MATERIAL
from build_frame_screened_openings import EVIDENCE_SHA, tense

def sha(raw):
    return sha256(raw).hexdigest()

EXTRA_RULES = [
    {"id":"place-inhabitants","modifierClasses":["noun.location"],
     "headClasses":["noun.person","noun.animal","noun.plant","noun.food"]},
    {"id":"place-landscape","modifierClasses":["noun.location"],
     "headClasses":["noun.location","noun.substance","noun.shape","noun.phenomenon"]},
    {"id":"role-fusion","modifierClasses":["noun.person","noun.phenomenon"],
     "headClasses":["noun.person"]},
]

def build(evidence, parent, roles, scene, wordnet):
    excluded=MODALS | EXCLUDED | set(roles["extraExclude"]) | set(scene["exclude"])
    irregular=roles["pluralIrregular"]
    invariants=set(scene["invariantAnimals"])
    @lru_cache(maxsize=None)
    def primary(w,pos):
        senses=wordnet.synsets(w,pos=pos)
        return senses[0] if senses else None
    @lru_cache(maxsize=None)
    def flagged(w):
        return any(FLAG.search(s.definition()) for s in wordnet.synsets(w))
    def allowed(w):
        return bool(w and WORD.fullmatch(w) and w not in excluded and not flagged(w))
    singular,plural,verbs={},{},{}
    for w,row in sorted(evidence["words"].items()):
        z,syllables=row.get("zipf"),row.get("syllables")
        if not isinstance(z,(float,int)) or z<2.5 or not isinstance(syllables,int) or not 1<=syllables<=3: continue
        if not allowed(w): continue
        lemma=wordnet.morphy(w,"n")
        if allowed(lemma):
            sense=primary(lemma,"n")
            if sense and primary(w,"n")==sense:
                rec={"lemma":lemma,"sense":sense.name(),"lexname":sense.lexname()}
                if w==lemma: singular[w]=rec
                if plural_matches(w,lemma,irregular,invariants): plural[w]=rec
        lemma=wordnet.morphy(w,"v")
        if not allowed(lemma): continue
        sense=primary(lemma,"v")
        if not sense or primary(w,"v")!=sense or sense.lexname() not in CLASSES: continue
        frames=sorted({f for l in sense.lemmas() if l.name()==lemma for f in l.frame_ids()} & {1,2})
        # Bare plural present or verified regular past only. No guessed
        # irregular tense, third-person singular or participial form.
        form="plural-present" if w==lemma else "past" if tense(w,lemma)=="past" else None
        if frames and form: verbs[w]={"lemma":lemma,"sense":sense.name(),"lexname":sense.lexname(),"frames":frames,"form":form}
    def cap(ws):
        return sorted(sorted(set(ws),key=lambda w:(-evidence["words"][w]["zipf"],w))[:6000])
    def pool(records,classes):
        return [w for w,r in records.items() if r["lexname"] in classes]
    groups=[{"id":g["id"],"first":list(g["first"]),"second":list(g["second"])} for g in parent["groups"]]
    parent_count=len(groups)
    audit=[]
    def add(id,first,second,first_records,second_records,kind):
        first,second=cap(first),cap(second)
        if not first or not second: return
        groups.append({"id":id,"first":first,"second":second})
        audit.append({"id":id,"kind":kind,"first":{w:first_records[w] for w in first},
                      "second":{w:second_records[w] for w in second}})
    # Preserve parent modifiers exactly. Newly added plural heads are
    # screened independently with both reverse and forward morphology.
    for rule,g in zip(RULES,parent["groups"]):
        assert rule["id"]==g["id"]
        first=[w for w in g["first"] if w in singular]
        add(g["id"]+"-plural",first,pool(plural,rule["headClasses"]),singular,plural,"plural-label")
    for rule in EXTRA_RULES:
        first=pool(singular,rule["modifierClasses"])
        add(rule["id"],first,pool(singular,rule["headClasses"]),singular,singular,"singular-label")
        add(rule["id"]+"-plural",first,pool(plural,rule["headClasses"]),singular,plural,"plural-label")
    # WordNet frames: 1 Something ----s, 2 Somebody ----s.
    # Restrict subject classes to corresponding inanimate/animate domains.
    for frame,classes,label in [(1,["noun.artifact","noun.object","noun.phenomenon"],"object"),(2,["noun.person","noun.animal"],"actor")]:
        subjects=pool(plural,classes)
        for form in ["plural-present","past"]:
            add(label+"-"+form,subjects,[w for w,r in verbs.items() if frame in r["frames"] and r["form"]==form],
                plural,verbs,"finite-intransitive")
    assert parent_count==5 and parent_count<len(groups)<=24
    assert len({g["id"] for g in groups})==len(groups)
    assert groups[:parent_count]==parent["groups"]
    words=dict(parent["words"])
    # Existing union consumer needs evidence membership for every word;
    # preserve earlier noun evidence when a surface has multiple roles.
    # The per-group audit carries role-specific sense and morphology.
    for a in audit:
        for side in ["first","second"]:
            for w,record in a[side].items(): words.setdefault(w,record)
    return groups,words,audit

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for key in ["evidence","parent_extension","parent_report","roles","scene","output","audit"]:
        p.add_argument(key)
    a=p.parse_args()
    eraw=Path(a.evidence).read_bytes()
    praw=Path(a.parent_extension).read_bytes()
    rraw=Path(a.parent_report).read_bytes()
    evidence,parent,report=map(json.loads,[eraw,praw,rraw])
    roles=json.loads(Path(a.roles).read_bytes());scene=json.loads(Path(a.scene).read_bytes())
    assert sha(eraw)==EVIDENCE_SHA and evidence["schema"]=="BFL-lexical-evidence/0"
    assert wn.get_version()=="3.0"
    assert roles["schema"]=="BFL-role-capacity-policy/0" and scene["schema"]=="BFL-scene-compact-policy/0"
    assert parent["schema"]=="BFL-concrete-tail-extension/1" and parent["evidenceSha256"]==EVIDENCE_SHA
    assert report["schema"]=="BFL-glimmerfable-concrete-tail-expansion/1" and report["bits"]==16
    assert report["extensionSha256"]==sha(praw) and report["expandedPairs"]=="67073501"
    assert report["fullPairs"]=="50935274" and len(report["results"])==2
    assert all(r["status"]=="qualified" for r in report["results"])
    assert report["finalModelEligible"] is False and report["selectedModel"] is None
    groups,words,audit=build(evidence,parent,roles,scene,wn)
    out={"schema":"BFL-concrete-tail-extension/1","variant":"inflected-tail-v1","evidenceSha256":EVIDENCE_SHA,"wordnetVersion":"3.0",
         "parentRun":53163137730,"parentExtensionSha256":sha(praw),"parentReportSha256":sha(rraw),"parentExpandedPairs":report["expandedPairs"],
         "groups":groups,"words":words,
         "limitations":"Parent exact groups retained. Primary noun and verb sense evidence, verified plural morphology and regular past forms; editorial labels and frame-based clauses are not pair-level attestation or human review."}
    Path(a.output).write_text(json.dumps(out,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
    Path(a.audit).write_text(json.dumps({"schema":"BFL-inflected-tail-audit/1","extensionSha256":sha(Path(a.output).read_bytes()),"groups":audit},sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
    print(json.dumps([{"id":g["id"],"first":len(g["first"]),"second":len(g["second"])} for g in groups],indent=2))
if __name__=="__main__":main()
