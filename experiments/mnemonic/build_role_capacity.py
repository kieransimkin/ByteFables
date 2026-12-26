"""Agreement-aware role expansion of v4 compact public research grammars."""
import argparse
import copy
import importlib.metadata
import json
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path
from build_corpus_packs import read_json,sha
from build_compact_clauses import WORD,MODALS,EXCLUDED,third_person
from build_scene_compact import past_forms
from build_valency_packs import FLAG
from expand_plurals import regular_plural
from source_research import phonetic
from semantic_lexicon import resource_hash

def write(path,data):
    Path(path).write_text(json.dumps(data,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")

def plural_matches(surface,lemma,irregular,invariants):
    if surface==lemma:
        return surface in invariants
    if irregular.get(surface)==lemma or regular_plural(lemma)==surface:
        return True
    # More regular proposals than the original deliberately conservative
    # plural builder, still requiring the reverse dictionary morphology.
    if re.search(r"(?:s|x|z|ch|sh|o)$",lemma):
        return surface==lemma+"es" or lemma.endswith("o") and surface==lemma+"s"
    if lemma.endswith(("f","fe")):
        return surface==lemma+"s"
    return False

def frame_evidence(wn,lemma,classes,frames,primary_only):
    ss=wn.synsets(lemma,pos="v")
    for i,s in enumerate(ss[:1] if primary_only else ss):
        if s.lexname() not in classes:continue
        found=sorted({f for l in s.lemmas() if l.name()==lemma for f in l.frame_ids()}&set(frames))
        if found:return {"sense":s.name(),"senseIndex":i,"frames":found,"lexname":s.lexname()}
    return None

def build(base,evidence,prior,source,scene,policy,wn,pron,frequency):
    if (base.get("schema")!="BFL-corpus-packs/1" or evidence.get("schema")!="BFL-lexical-evidence/0"
        or scene.get("schema")!="BFL-scene-compact-policy/0" or policy.get("schema")!="BFL-role-capacity-policy/0"):
        raise ValueError("Invalid role-capacity source manifests")
    table=copy.deepcopy(evidence["words"]);decisions=[];counts=Counter()
    rejected={r["word"] for r in source["rejected"] if r["tag"].startswith("absurd:")}
    rejected.update(w for tag,ws in prior["roleExclusions"].items() if tag.startswith("absurd:") for w in ws)
    excluded=rejected|set(scene["exclude"])|set(policy["extraExclude"])|MODALS|EXCLUDED
    @lru_cache(maxsize=None)
    def primary(w,pos):
        ss=wn.synsets(w,pos=pos);return ss[0] if ss else None
    @lru_cache(maxsize=None)
    def flagged(w):return any(FLAG.search(s.definition()) for s in wn.synsets(w))
    @lru_cache(maxsize=None)
    def ancestors(name):
        s=wn.synset(name);return frozenset({s.name(),*(a.name() for path in s.hypernym_paths() for a in path)})
    @lru_cache(maxsize=None)
    def ev(w):
        if w in table:return table[w]
        p=phonetic(pron,w)
        if not p or not 1<=p["maxSyllables"]<=3:return None
        return {"zipf":frequency(w),"syllables":p["maxSyllables"],"phones":p["phoneKeys"],"sensory":None,"normWord":None}
    @lru_cache(maxsize=None)
    def allowed(w,tier):
        if not isinstance(w,str) or not WORD.fullmatch(w) or w in excluded or flagged(w):return False
        e=ev(w)
        return bool(e and e["syllables"] is not None and e["syllables"]<=(2 if tier=="familiar" else 3)
                    and e["zipf"]>=(3.2 if tier=="familiar" else 2.5))
    def log(pid,group,role,w,lemma,method,**extra):
        if w not in table:table[w]=ev(w)
        decisions.append({"profile":pid,"group":group,"role":role,"word":w,"lemma":lemma,"method":method,**extra})
    @lru_cache(maxsize=None)
    def match(v,group,primary_only):
        # Frame 1: something ----s; frame 2: somebody ----s.
        # Objects may deliberately personify. Animals/humans use frame 2.
        return frame_evidence(wn,v,policy["verbClasses"][group],(1,2) if group=="object" else (2,),primary_only)
    roots={wn.synset(n).name() for n in prior["humanRoots"]}
    human_allow=set(prior["humanAllow"])
    invariants=set(scene["invariantAnimals"])
    nouns={g:{} for g in policy["nounClasses"]};verbs={g:{} for g in policy["verbClasses"]}
    for w in sorted(pron):
        if not allowed(w,"wide"):continue
        lemma=wn.morphy(w,"n")
        if lemma and lemma not in excluded and not flagged(lemma):
            s=primary(lemma,"n")
            if s:
                for g,classes in policy["nounClasses"].items():
                    if s.lexname() not in classes or not plural_matches(w,lemma,policy["pluralIrregular"],invariants if g=="animal" else set()):continue
                    if g=="human" and w not in human_allow and not ancestors(s.name())&roots:continue
                    nouns[g][w]=(lemma,s.name())
        if wn.morphy(w,"v")!=w:continue
        for g in verbs:
            if (m:=match(w,g,False)):verbs[g][w]=m
    for g in nouns:counts[g+"PluralCandidates"]=len(nouns[g])
    for g in verbs:
        counts[g+"AnySenseVerbCandidates"]=len(verbs[g])
        counts[g+"PrimarySenseVerbCandidates"]=sum(m["senseIndex"]==0 for m in verbs[g].values())
    def surfaces(pid,g,tier,primary_only,blocked):
        out={}
        for lemma,m in sorted(verbs[g].items()):
            if primary_only and not match(lemma,g,True) or not allowed(lemma,tier):continue
            for w in sorted({lemma}|past_forms(lemma,scene["irregularPast"])):
                if w in blocked or w in out or not allowed(w,tier) or wn.morphy(w,"v")!=lemma:continue
                out[w]=(lemma,m)
        for w,(lemma,m) in out.items():
            log(pid,g,"verb",w,lemma,"primary-frame" if m["senseIndex"]==0 else "non-primary-frame",**m)
        return sorted(out)
    def mass_surfaces(pid,rule,tier):
        anchors={v for r in scene["classes"] if r["id"] in rule["classes"] for v in r["anchors"]}
        classes=policy["verbClasses"]["object"];out={}
        for lemma in sorted(anchors):
            m=frame_evidence(wn,lemma,classes,(1,),True)
            if not m or not allowed(lemma,tier):continue
            # No bare base verb for a singular mass subject (except forms
            # explicitly recognised as invariant past by the morphology
            # source, which are conservatively excluded here).
            third=third_person(lemma)
            forms=past_forms(lemma,scene["irregularPast"])
            if third:forms.add(third)
            for w in sorted(forms):
                if w==lemma or w in out or not allowed(w,tier) or wn.morphy(w,"v")!=lemma:continue
                out[w]=(lemma,m,"third-person-present" if w==third else "finite-past")
        for w,(lemma,m,form) in out.items():log(pid,rule["id"],"verb",w,lemma,form,**m)
        return sorted(out)
    profiles=[]
    for tier in ("wide","familiar"):
        original=next(p for p in base["profiles"] if p["id"]=="corpus-absurd-valency-compact-past-"+tier+"-v4")
        if len(original["groups"])!=1 or original["syntax"]!="compact-v1":raise ValueError("Expected v4 past profile")
        profiles.append(copy.deepcopy(original))
        plural=copy.deepcopy(original);plural["id"]="corpus-absurd-valency-compact-roles-"+tier+"-v5"
        plural["syntax"]="compact-v2";plural["shortClauses"]=[]
        g=plural["groups"][0]
        blocked=set(g["actors"])|set(plural["modifiers"])|{"the"}|{v for a in g["imperatives"] for v in a["verbs"]}
        for group in ("object","animal","human"):
            actors=sorted(w for w in nouns[group] if w not in blocked and allowed(w,tier))
            vs=surfaces(plural["id"],group,tier,True,set())
            if not actors or not vs:raise ValueError("Empty plural role "+group)
            for w in actors:
                lemma,s=nouns[group][w];log(plural["id"],group,"actor",w,lemma,"attested-plural-role",sense=s)
            plural["shortClauses"].append({"id":group,"actors":actors,"verbs":vs});blocked.update(actors)
        profiles.append(plural)
        broader=copy.deepcopy(plural);broader["id"]="corpus-absurd-valency-compact-senses-"+tier+"-v5"
        g=broader["groups"][0];old=set(g["intransitive"]);taken={v for a in g["actions"] for v in a["verbs"]}
        g["intransitive"]=sorted(old|set(surfaces(broader["id"],"object",tier,False,taken)))
        for group in broader["shortClauses"]:
            group["verbs"]=sorted(set(group["verbs"])|set(surfaces(broader["id"],group["id"],tier,False,set())))
        profiles.append(broader)
        mass=copy.deepcopy(broader);mass["id"]="corpus-absurd-valency-compact-mass-"+tier+"-v5"
        for rule in policy["massGroups"]:
            actors=sorted(w for w in set(rule["subjects"]) if w not in blocked and allowed(w,tier) and wn.morphy(w,"n")==w and primary(w,"n"))
            vs=mass_surfaces(mass["id"],rule,tier)
            if not actors or not vs:raise ValueError("Empty mass role "+rule["id"])
            for w in actors:log(mass["id"],rule["id"],"actor",w,w,"authored-mass-reading",sense=primary(w,"n").name())
            mass["shortClauses"].append({"id":rule["id"],"actors":actors,"verbs":vs});blocked.update(actors)
        profiles.append(mass)
    if len(profiles)!=8 or len(table)>50000:raise ValueError("Role capacity artifact budget exceeded")
    return profiles,table,{"counts":dict(counts),"newEvidenceWords":len(table)-len(evidence["words"])},decisions

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("base","evidence","prior-policy","source","scene-policy","policy","output","output-evidence","audit"):p.add_argument("--"+k,required=True)
    a=p.parse_args()
    import cmudict,wordfreq
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    base,evidence,prior,source,scene,policy=map(read_json,(a.base,a.evidence,a.prior_policy,a.source,a.scene_policy,a.policy))
    if (base["provenance"]!=evidence["provenance"] or base["provenance"]["priorPolicySha256"]!=sha(a.prior_policy)
        or base["provenance"]["sourceSha256"]!=sha(a.source) or base["provenance"]["scenePolicySha256"]!=sha(a.scene_policy)):
        raise ValueError("Role source provenance mismatch")
    profiles,table,stats,decisions=build(base,evidence,prior,source,scene,policy,wn,cmudict.dict(),lambda w:wordfreq.zipf_frequency(w,"en",wordlist="best"))
    provenance={"scenePackSha256":sha(a.base),"sceneEvidenceSha256":sha(a.evidence),"priorPolicySha256":sha(a.prior_policy),
        "sourceSha256":sha(a.source),"scenePolicySha256":sha(a.scene_policy),"rolePolicySha256":sha(a.policy),"builderSha256":sha(__file__),
        "wordnetVersion":wn.get_version(),"wordnet":resource_hash(wn),"cmudictVersion":importlib.metadata.version("cmudict"),
        "wordfreqVersion":importlib.metadata.version("wordfreq"),"baseProvenance":base["provenance"]}
    warning="Dictionary-sense, number and mass-reading hypotheses, not a human-approved lexicon. Non-primary senses may be difficult to recognise."
    write(a.output,{"schema":"BFL-corpus-packs/1","provenance":provenance,"profiles":profiles,"warning":warning})
    write(a.output_evidence,{"schema":"BFL-lexical-evidence/0","provenance":provenance,"words":table})
    write(a.audit,{"schema":"BFL-role-capacity-audit/0","provenance":provenance,"diagnostics":stats,"decisions":decisions,"warning":warning})
    print(json.dumps({"schema":"BFL-role-capacity-build/0","diagnostics":stats,"profiles":[{"id":p["id"],
        "intransitives":sum(len(g["intransitive"]) for g in p["groups"]),
        "shortClauses":[{"id":g["id"],"actors":len(g["actors"]),"verbs":len(g["verbs"])} for g in p.get("shortClauses",[])]} for p in profiles],
        "packSha256":sha(a.output),"evidenceSha256":sha(a.output_evidence),"warning":warning},indent=2))
if __name__=="__main__":
    main()
