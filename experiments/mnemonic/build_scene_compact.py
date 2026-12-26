"""Controlled scene-conditioned two-word clause expansion.

Preserve v3 as a control, compare morphology-only expansion, explicit vivid
action filtering, and additional independent actor groups. Public research.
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
from build_compact_clauses import WORD,MODALS,EXCLUDED
from build_valency_packs import FLAG
from expand_plurals import regular_plural
from source_research import phonetic
from semantic_lexicon import resource_hash

def write(path,data):
    Path(path).write_text(json.dumps(data,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")

def past_forms(lemma,irregular):
    """Conservative regular candidate spellings; verify attestation separately."""
    if not WORD.fullmatch(lemma) or lemma in MODALS:
        return set()
    if lemma.endswith("e"):
        forms={lemma+"d"}
    elif re.search(r"[^aeiou]y$",lemma):
        forms={lemma[:-1]+"ied"}
    else:
        forms={lemma+"ed"}
        # Doubled final consonants (e.g. hop/hopped, travel/travelled).
        # This is only a proposal. The corpus morphology must agree.
        if re.search(r"[^aeiou][aeiou][bcdfgklmnprst]$",lemma):
            forms.add(lemma+lemma[-1]+"ed")
        if lemma.endswith("c"):
            forms.add(lemma+"ked")
    return forms|{w for w,v in irregular.items() if v==lemma and w!=lemma}

def build(base,evidence,prior,source,policy,wn,pron,frequency):
    if base.get("schema")!="BFL-corpus-packs/1" or evidence.get("schema")!="BFL-lexical-evidence/0" or policy.get("schema")!="BFL-scene-compact-policy/0":
        raise ValueError("Expected v3 source artifacts")
    table=copy.deepcopy(evidence["words"]);decisions=[];counts=Counter()
    rejected={r["word"] for r in source["rejected"] if r["tag"].startswith("absurd:")}
    rejected.update(w for tag,ws in prior["roleExclusions"].items() if tag.startswith("absurd:") for w in ws)
    excluded=set(policy["exclude"])|EXCLUDED|MODALS|rejected
    @lru_cache(maxsize=None)
    def primary(w,pos):
        ss=wn.synsets(w,pos=pos)
        return ss[0] if ss else None
    @lru_cache(maxsize=None)
    def flagged(w):
        return any(FLAG.search(s.definition()) for s in wn.synsets(w))
    @lru_cache(maxsize=None)
    def ancestors(name):
        s=wn.synset(name)
        return frozenset({s.name(),*(a.name() for path in s.hypernym_paths() for a in path)})
    @lru_cache(maxsize=None)
    def ev(w):
        if w in table:return table[w]
        p=phonetic(pron,w)
        if not p or not 1<=p["maxSyllables"]<=3:return None
        return {"zipf":frequency(w),"syllables":p["maxSyllables"],"phones":p["phoneKeys"],"sensory":None,"normWord":None}
    def allowed(w,tier):
        if not isinstance(w,str) or not WORD.fullmatch(w) or w in excluded or flagged(w):return False
        e=ev(w)
        return bool(e and e["syllables"] is not None and e["syllables"]<=(2 if tier=="familiar" else 3)
                    and e["zipf"]>=(3.2 if tier=="familiar" else 2.5))
    def log(pid,role,w,lemma,s,method,group=None):
        if w not in table:table[w]=ev(w)
        decisions.append({"profile":pid,"role":role,"word":w,"lemma":lemma,"primarySense":s,
                          "method":method,"group":group})
    @lru_cache(maxsize=None)
    def intransitive(v):
        s=primary(v,"v")
        return s if s and any(set(l.frame_ids())&{1,2} for l in s.lemmas() if l.name()==v) else None
    # Same PRIMARY synset as an intransitive authored anchor; never infer
    # all hyponyms or all senses of a polysemous verb to be vivid.
    anchors={};synsets={};by_group={"object":{},"animal":{},"human":{}}
    for rule in policy["classes"]:
        for w in rule["anchors"]:
            s=intransitive(w)
            if s:
                anchors[w]=s.name()
                synsets.setdefault(s.name(),set()).update(rule["groups"])
    for w in sorted(pron):
        if not allowed(w,"wide") or wn.morphy(w,"v")!=w:continue
        s=intransitive(w)
        if not s or s.name() not in synsets:continue
        for group in sorted(synsets[s.name()]):
            by_group[group][w]="explicit-scene-anchor" if w in anchors else "primary-sense-scene-synonym"
    counts["sceneBaseVerbCandidates"]=len(set().union(*(set(x) for x in by_group.values())))
    # Only animal plurals and human occupations from the earlier role policy.
    # WordNet's primary person sense alone is not enough to admit a subject.
    missing=set();roots=set()
    for name in prior["humanRoots"]:
        try:roots.add(wn.synset(name).name())
        except Exception:missing.add(name)
    if missing:raise ValueError("Unknown human occupation roots: "+", ".join(sorted(missing)))
    noun_groups={"animal":{},"human":{}}
    invariants=set(policy["invariantAnimals"]);human_allow=set(prior["humanAllow"])
    for w in sorted(pron):
        if not allowed(w,"wide"):continue
        lemma=wn.morphy(w,"n")
        if not lemma or lemma in excluded or flagged(lemma):continue
        s=primary(lemma,"n")
        if not s:continue
        if s.lexname()=="noun.animal" and (w in invariants or lemma!=w and regular_plural(lemma)==w):
            noun_groups["animal"][w]=(lemma,s.name())
        elif s.lexname()=="noun.person" and lemma!=w and regular_plural(lemma)==w and (w in human_allow or ancestors(s.name())&roots):
            noun_groups["human"][w]=(lemma,s.name())
    for group,pool in noun_groups.items():counts[group+"PluralCandidates"]=len(pool)
    # Generate only finite past forms with exact attestation and reverse
    # WordNet morphology, never gerunds or third-person singular surfaces.
    def past(pid,bases,blocked,tier,group):
        out=set()
        for lemma in sorted(set(bases)):
            if not allowed(lemma,tier) or not intransitive(lemma):continue
            for w in sorted(past_forms(lemma,policy["irregularPast"])):
                if w in blocked or w in out or not allowed(w,tier) or wn.morphy(w,"v")!=lemma:continue
                out.add(w)
                log(pid,"past-verb",w,lemma,intransitive(lemma).name(),"attested-past-morphology",group)
        return out
    def scene(pid,group,tier,blocked):
        bases={w for w in by_group[group] if w not in blocked and allowed(w,tier)}
        for w in sorted(bases):
            log(pid,"scene-verb",w,w,intransitive(w).name(),by_group[group][w],group)
        return sorted(bases|past(pid,bases,blocked|bases,tier,group))
    profiles=[]
    for tier in ("wide","familiar"):
        original=next(p for p in base["profiles"] if p["id"]=="corpus-absurd-valency-compact-agreement-"+tier+"-v3")
        if len(original["groups"])!=1 or original["syntax"]!="compact-v1":raise ValueError("Expected v3 single-group profile")
        profiles.append(copy.deepcopy(original))
        tense=copy.deepcopy(original);tense["id"]="corpus-absurd-valency-compact-past-"+tier+"-v4"
        g=tense["groups"][0];old=set(g["intransitive"])
        transitive={w for a in g["actions"] for w in a["verbs"]}
        added=past(tense["id"],old,old|transitive,tier,"object")
        if not added:raise ValueError("No attested past expansion")
        g["intransitive"]=sorted(old|added);profiles.append(tense)
        vivid=copy.deepcopy(original);vivid["id"]="corpus-absurd-valency-compact-scene-"+tier+"-v4"
        g=vivid["groups"][0]
        # This is intentionally NOT a superset of the broad intransitive
        # language. Keep all earlier SVO/imperative/singular paths unchanged.
        g["intransitive"]=scene(vivid["id"],"object",tier,transitive)
        if not g["intransitive"]:raise ValueError("Empty scene action family")
        profiles.append(vivid)
        extended=copy.deepcopy(vivid);extended["id"]="corpus-absurd-valency-compact-scene-expanded-"+tier+"-v4"
        extended["syntax"]="compact-v2";extended["shortClauses"]=[]
        g=extended["groups"][0]
        blocked=set(g["actors"])|set(extended["modifiers"])|{"the"}|{v for a in g["imperatives"] for v in a["verbs"]}
        for group in ("animal","human"):
            actors=sorted(w for w in noun_groups[group] if w not in blocked and allowed(w,tier))
            verbs=scene(extended["id"],group,tier,set())
            if not actors or not verbs:raise ValueError("Empty independent scene group "+group)
            for w in actors:
                lemma,s=noun_groups[group][w]
                log(extended["id"],"scene-actor",w,lemma,s,"attested-plural-actor",group)
            extended["shortClauses"].append({"id":group,"actors":actors,"verbs":verbs});blocked.update(actors)
        profiles.append(extended)
    if len(profiles)!=8 or len(table)>50000:raise ValueError("Scene artifact budget exceeded")
    return profiles,table,{"counts":dict(counts),"newEvidenceWords":len(table)-len(evidence["words"])},decisions

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("base","evidence","prior-policy","source","policy","output","output-evidence","audit"):
        p.add_argument("--"+k,required=True)
    a=p.parse_args()
    import cmudict,wordfreq
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    base,evidence,prior,source,policy=map(read_json,(a.base,a.evidence,a.prior_policy,a.source,a.policy))
    if (base["provenance"]!=evidence["provenance"] or base["provenance"]["priorPolicySha256"]!=sha(a.prior_policy)
        or base["provenance"]["sourceSha256"]!=sha(a.source)):
        raise ValueError("Scene source provenance mismatch")
    profiles,table,stats,decisions=build(base,evidence,prior,source,policy,wn,cmudict.dict(),lambda w:wordfreq.zipf_frequency(w,"en",wordlist="best"))
    provenance={"compactPackSha256":sha(a.base),"compactEvidenceSha256":sha(a.evidence),"priorPolicySha256":sha(a.prior_policy),
        "sourceSha256":sha(a.source),"scenePolicySha256":sha(a.policy),"builderSha256":sha(__file__),"wordnetVersion":wn.get_version(),
        "wordnet":resource_hash(wn),"cmudictVersion":importlib.metadata.version("cmudict"),"wordfreqVersion":importlib.metadata.version("wordfreq"),
        "baseProvenance":base["provenance"]}
    warning="Scene anchors, primary-sense synonyms and past morphology are unreviewed research hypotheses, not human naturalness or memory labels."
    write(a.output,{"schema":"BFL-corpus-packs/1","provenance":provenance,"profiles":profiles,"warning":warning})
    write(a.output_evidence,{"schema":"BFL-lexical-evidence/0","provenance":provenance,"words":table})
    write(a.audit,{"schema":"BFL-scene-compact-audit/0","provenance":provenance,"diagnostics":stats,"decisions":decisions,"warning":warning})
    print(json.dumps({"schema":"BFL-scene-compact-build/0","diagnostics":stats,"profiles":[{"id":p["id"],
        "intransitives":sum(len(g["intransitive"]) for g in p["groups"]),
        "shortClauses":[{"id":g["id"],"actors":len(g["actors"]),"verbs":len(g["verbs"])} for g in p.get("shortClauses",[])]} for p in profiles],
        "packSha256":sha(a.output),"evidenceSha256":sha(a.output_evidence),"warning":warning},indent=2))
if __name__=="__main__":
    main()
