"""Add opt-in compact clause syntax to the expanded public valency packs.

Ablate imperative, intransitive, then definite singular clauses. Existing
plural SVO paths remain unchanged; no free-form neural generation.
"""
import argparse
import copy
import importlib.metadata
import json
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path
from build_corpus_packs import read_json, sha
from build_valency_packs import FLAG
from source_research import phonetic
from semantic_lexicon import resource_hash

WORD=re.compile(r"[a-z]{2,40}")
MODALS=set("be have do can could may might must shall should will would ought".split())
CLASSES={"verb.motion","verb.body","verb.emotion","verb.communication","verb.contact","verb.change","verb.weather","verb.perception"}
# Exclude generic auxiliaries and words which would contradict the intended
# harmless whimsical imagery. A dictionary flag is not a safety guarantee.
EXCLUDED=set("kill die murder rape assault torture bleed shoot stab slash explode detonate poison threaten attack swear curse hate suffer fail".split())
def write(path,data):
    Path(path).write_text(json.dumps(data,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
def third_person(v):
    if v in MODALS:
        return None
    if re.search(r"[^aeiou]y$",v):
        return v[:-1]+"ies"
    if re.search(r"(?:s|x|z|ch|sh|o)$",v):
        return v+"es"
    return v+"s"

def build(base,evidence,audit,prior,source,wn,pron,frequency):
    if base.get("schema")!="BFL-corpus-packs/1" or evidence.get("schema")!="BFL-lexical-evidence/0" or audit.get("schema")!="BFL-capacity-expansion-audit/0":
        raise ValueError("Expected expanded v2 source artifacts")
    table=copy.deepcopy(evidence["words"])
    decisions=[]
    counts=Counter()
    rejected={r["word"] for r in source["rejected"] if r["tag"].startswith("absurd:")}
    rejected.update(w for tag,ws in prior["roleExclusions"].items() if tag.startswith("absurd:") for w in ws)
    @lru_cache(maxsize=None)
    def sense(w,pos):
        ss=wn.synsets(w,pos=pos)
        return ss[0] if ss else None
    @lru_cache(maxsize=None)
    def flagged(w):
        return any(FLAG.search(s.definition()) for s in wn.synsets(w))
    @lru_cache(maxsize=None)
    def ev(w):
        if w in table:
            return table[w]
        p=phonetic(pron,w)
        if not p or not 1<=p["maxSyllables"]<=3:
            return None
        return {"zipf":frequency(w),"syllables":p["maxSyllables"],"phones":p["phoneKeys"],"sensory":None,"normWord":None}
    def allowed(w,tier):
        if not isinstance(w,str) or not WORD.fullmatch(w) or w in MODALS or w in EXCLUDED or w in rejected:
            return False
        e=ev(w)
        return bool(e and e["syllables"] is not None and e["syllables"]<=(2 if tier=="familiar" else 3)
                    and e["zipf"]>=(3.2 if tier=="familiar" else 2.5) and not flagged(w))
    def record(pid,role,w,lemma,s,method):
        if w not in table:
            table[w]=ev(w)
        decisions.append({"profile":pid,"role":role,"word":w,"lemma":lemma,"primarySense":s,"method":method})
    @lru_cache(maxsize=None)
    def frames(w):
        s=sense(w,"v")
        return set(f for l in s.lemmas() if l.name()==w for f in l.frame_ids()) if s else set()
    # First sense and lemma-specific no-complement frames (1/2), not any
    # frame of any polysemous sense. Permit personified motion/body etc.
    # Use bare present forms only: no guessed past morphology.
    pool=[]
    for w in sorted(pron):
        if not allowed(w,"wide") or wn.morphy(w,"v")!=w:
            continue
        s=sense(w,"v")
        if s and s.lexname() in CLASSES and frames(w)&{1,2}:
            pool.append(w)
    counts["intransitiveCandidates"]=len(pool)
    profiles=[]
    for tier in ["wide","familiar"]:
        original=next(p for p in base["profiles"] if p["id"]=="corpus-absurd-valency-physical-"+tier+"-v2")
        if len(original["groups"])!=1:
            raise ValueError("Expected one absurdity group")
        profiles.append(copy.deepcopy(original))
        imp=copy.deepcopy(original);imp["id"]="corpus-absurd-valency-compact-imperative-"+tier+"-v3";imp["syntax"]="compact-v1"
        g=imp["groups"][0]
        blocked=set(g["actors"])|set(imp["modifiers"])|{"the"}
        used=set(blocked);g["imperatives"]=[];g["intransitive"]=[]
        for a in g["actions"]:
            verbs=set()
            for old in a["verbs"]:
                lemma=wn.morphy(old,"v")
                if lemma in used or not allowed(lemma,tier) or wn.morphy(lemma,"v")!=lemma or not sense(lemma,"v"):
                    continue
                verbs.add(lemma)
            if verbs:
                used.update(verbs)
                g["imperatives"].append({**copy.deepcopy(a),"verbs":sorted(verbs)})
                for v in sorted(verbs):
                    record(imp["id"],"imperative",v,v,sense(v,"v").name(),"base-form-of-declared-transitive-action")
        if not g["imperatives"]:
            raise ValueError("No imperative branches")
        profiles.append(imp)
        intr=copy.deepcopy(imp);intr["id"]="corpus-absurd-valency-compact-intransitive-"+tier+"-v3"
        h=intr["groups"][0]
        taken={v for a in h["actions"] for v in a["verbs"]}
        h["intransitive"]=sorted(w for w in pool if w not in taken and allowed(w,tier))
        if not h["intransitive"]:
            raise ValueError("No intransitive branches")
        for v in h["intransitive"]:
            record(intr["id"],"intransitive",v,v,sense(v,"v").name(),"primary-sense-intransitive-frame")
        profiles.append(intr)
        full=copy.deepcopy(intr);full["id"]="corpus-absurd-valency-compact-agreement-"+tier+"-v3"
        h=full["groups"][0]
        actors=set()
        for plural in h["actors"]:
            lemma=wn.morphy(plural,"n")
            if lemma!=plural and allowed(lemma,tier) and lemma not in full["modifiers"] and wn.morphy(lemma,"n")==lemma and sense(lemma,"n"):
                actors.add(lemma)
        # The singular subject is introduced by 'the': never generate bare
        # singular count nouns. Only known inflected past forms or verified
        # third-person forms can be used with it. Keep object number intact.
        old_id="corpus-absurd-valency-"+tier+"-v1"
        old=next(p for p in base["profiles"] if p["id"]==old_id)
        old_past={v for a in old["groups"][0]["actions"] for v in a["verbs"]}
        old_past.update(d["word"] for d in audit["decisions"] if d["profile"]==original["id"] and d["method"]=="explicit-physical-action-anchor")
        used=set();actions=[]
        for a in h["actions"]:
            verbs=set()
            for v in a["verbs"]:
                lemma=wn.morphy(v,"v")
                if v in old_past and lemma!=v and v not in used:
                    verbs.add(v)
                if not lemma or not sense(lemma,"v"):
                    continue
                third=third_person(lemma)
                if third not in used and allowed(third,tier) and wn.morphy(third,"v")==lemma:
                    verbs.add(third)
            if verbs:
                used.update(verbs);actions.append({**copy.deepcopy(a),"verbs":sorted(verbs)})
                for v in sorted(verbs):
                    lemma=wn.morphy(v,"v")
                    record(full["id"],"singular-verb",v,lemma,sense(lemma,"v").name(),"declared-past-or-verified-third-person")
        if not actors or not actions or not allowed("the",tier):
            raise ValueError("No definite singular branch")
        for w in sorted(actors):
            record(full["id"],"singular-actor",w,w,sense(w,"n").name(),"reverse-plural-morphology-with-definite-article")
        record(full["id"],"article","the","the",None,"fixed-definite-article")
        h["singular"]={"actors":sorted(actors),"actions":actions}
        profiles.append(full)
    if len(profiles)!=8 or len(table)>50000:
        raise ValueError("Compact pack exceeds resource budget")
    return profiles,table,{"counts":dict(counts),"newEvidenceWords":len(table)-len(evidence["words"])},decisions

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("base","evidence","audit","prior-policy","source","output","output-evidence","output-audit"):
        p.add_argument("--"+k,required=True)
    a=p.parse_args()
    import cmudict
    import wordfreq
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    base,evidence,audit,prior,source=map(read_json,(a.base,a.evidence,a.audit,a.prior_policy,a.source))
    if (base["provenance"]!=evidence["provenance"] or base["provenance"]!=audit["provenance"] or
        base["provenance"]["priorPolicySha256"]!=sha(a.prior_policy) or base["provenance"]["sourceSha256"]!=sha(a.source)):
        raise ValueError("Compact source provenance mismatch")
    profiles,table,diagnostics,decisions=build(base,evidence,audit,prior,source,wn,cmudict.dict(),lambda w:wordfreq.zipf_frequency(w,"en",wordlist="best"))
    provenance={"expandedPackSha256":sha(a.base),"expandedEvidenceSha256":sha(a.evidence),"expandedAuditSha256":sha(a.audit),
        "sourceSha256":sha(a.source),"priorPolicySha256":sha(a.prior_policy),"builderSha256":sha(__file__),
        "wordnetVersion":wn.get_version(),"wordnet":resource_hash(wn),"cmudictVersion":importlib.metadata.version("cmudict"),
        "wordfreqVersion":importlib.metadata.version("wordfreq"),"baseProvenance":base["provenance"]}
    warning="Unreviewed compact-clause hypotheses. Bare intransitives, imperatives and singular subject forms are not human-validated."
    write(a.output,{"schema":"BFL-corpus-packs/1","provenance":provenance,"profiles":profiles,"warning":warning})
    write(a.output_evidence,{"schema":"BFL-lexical-evidence/0","provenance":provenance,"words":table})
    write(a.output_audit,{"schema":"BFL-compact-audit/0","provenance":provenance,"diagnostics":diagnostics,"decisions":decisions,"warning":warning})
    print(json.dumps({"schema":"BFL-compact-build/0","diagnostics":diagnostics,"profiles":[{"id":p["id"],
        "actors":sum(len(g["actors"]) for g in p["groups"]),
        "imperativeVerbs":sum(len(v["verbs"]) for g in p["groups"] for v in g.get("imperatives",[])),
        "intransitives":sum(len(g.get("intransitive",[])) for g in p["groups"]),
        "singularActors":sum(len(g.get("singular",{}).get("actors",[])) for g in p["groups"]),
        "singularVerbs":sum(len(v["verbs"]) for g in p["groups"] for v in g.get("singular",{}).get("actions",[]))} for p in profiles],
        "packSha256":sha(a.output),"evidenceSha256":sha(a.output_evidence),"warning":warning},indent=2))
if __name__=="__main__":
    main()
