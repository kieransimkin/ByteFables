"""Opt-in capacity expansion of the exact valency language.

Use attested plural concrete nouns and action-specific physical target
subtrees, not unrestricted POS combinations. Preserve original profiles.
"""
import argparse
import copy
import hashlib
import importlib.metadata
import json
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path
from build_valency_packs import FLAG, INANIMATE
from build_corpus_packs import read_json, sha
from expand_plurals import regular_plural
from source_research import phonetic
from semantic_lexicon import resource_hash

IRREGULAR = {"teeth":"tooth","feet":"foot","leaves":"leaf","loaves":"loaf","shelves":"shelf","knives":"knife"}
EXTRA_EXCLUSIONS = set("guns rifles pistols bullets bombs weapons drugs narcotics liquors explosives ammunition corpses remains carcasses entrails excrement feces faeces vomits slurs plies".split())
GENERIC = {"be","have","do","can","will","may","must","shall","ought"}
WORD = re.compile(r"[a-z]{2,40}")

def write(path, data):
    Path(path).write_text(json.dumps(data, sort_keys=True, separators=(",", ":"))+"\n", encoding="utf-8")

def build(base, evidence, source, prior, physical, wn, pron, frequency):
    if base.get("schema")!="BFL-corpus-packs/1" or evidence.get("schema")!="BFL-lexical-evidence/0" or physical.get("schema")!="BFL-physical-valency-policy/0":
        raise ValueError("Expected pinned valency/evidence/policy manifests")
    if base["provenance"]["evidenceSha256"] != source["evidenceDigest"]:
        raise ValueError("Evidence does not match original valency pack")
    table=copy.deepcopy(evidence["words"])
    rejected={(r["tag"],r["word"]) for r in source["review"]["rejected"]}
    excluded={k:set(v) for k,v in prior["roleExclusions"].items()}
    counters=Counter()
    missing=set()
    decisions=[]
    @lru_cache(maxsize=None)
    def sense(word,pos):
        ss=wn.synsets(word,pos=pos)
        return ss[0] if ss else None
    @lru_cache(maxsize=None)
    def flagged(word):
        return any(FLAG.search(s.definition()) for s in wn.synsets(word))
    @lru_cache(maxsize=None)
    def ancestors(name):
        s=wn.synset(name)
        return frozenset({s.name(),*(x.name() for p in s.hypernym_paths() for x in p)})
    def root_ids(names):
        out=set()
        for name in names:
            try:
                out.add(wn.synset(name).name())
            except Exception:
                missing.add(name)
        return out
    @lru_cache(maxsize=None)
    def evidence_for(w):
        if w in table:
            return table[w]
        phone=phonetic(pron,w)
        if not phone or not 1<=phone["maxSyllables"]<=3:
            return None
        z=frequency(w)
        if z<2.5:
            return None
        # Do not invent sensory ratings for previously unseen surfaces.
        return {"zipf":z,"syllables":phone["maxSyllables"],"phones":phone["phoneKeys"],
                "sensory":None,"normWord":None}
    def permitted(w,tag,tier):
        if (not WORD.fullmatch(w) or w in EXTRA_EXCLUSIONS or w in excluded.get(tag,set())
            or (tag,w) in rejected):
            return False
        e=evidence_for(w)
        return bool(e and e["syllables"] is not None and e["syllables"] <= (2 if tier=="familiar" else 3)
                    and e["zipf"] >= (3.2 if tier=="familiar" else 2.5) and not flagged(w))
    def retain(w):
        if w not in table:
            e=evidence_for(w)
            if not e:
                raise ValueError("No lexical evidence: "+w)
            table[w]=e
    # This pass deliberately extends beyond legacy dictionaries, using
    # exactly attested CMUdict surfaces and verified WordNet morphology.
    nouns={}
    for w in sorted(pron):
        if not WORD.fullmatch(w) or not w.endswith("s") or not permitted(w,"absurd:actor","wide"):
            continue
        lemma=wn.morphy(w,"n")
        if not lemma or lemma==w or (regular_plural(lemma)!=w and IRREGULAR.get(w)!=lemma):
            continue
        s=sense(lemma,"n")
        if s is None or s.lexname() not in INANIMATE or flagged(lemma):
            continue
        nouns[w]=(lemma,s.name())
    counters["attestedConcretePluralCandidates"]=len(nouns)
    def select(words,limit):
        # Deterministic frequency-prioritised cap, never random subsampling.
        return sorted(sorted(set(words),key=lambda w:(-evidence_for(w)["zipf"],w))[:limit])
    def record(profile,group,action,role,word,method,lemma,synset):
        decisions.append({"profile":profile,"group":group,"action":action,"role":role,
                          "word":word,"method":method,"lemma":lemma,"primarySense":synset})
        retain(word)
    def verb_info(past):
        lemma=wn.morphy(past,"v")
        if not lemma or lemma in GENERIC or not WORD.fullmatch(lemma):
            return None
        s=sense(lemma,"v")
        if not s:
            return None
        frames={f for l in s.lemmas() if l.name()==lemma for f in l.frame_ids()}
        return lemma,s.name(),frames
    def present_forms(profile,group,action,used,tier,forbidden,tag="absurd:action"):
        # Keep all old forms. Add a base form only if its exact surface is
        # attested and its original inflected verb identifies its lemma.
        for old in list(action["verbs"]):
            v=verb_info(old)
            if not v:
                continue
            lemma,synset,_=v
            if lemma==old or lemma in used or lemma in forbidden or not permitted(lemma,tag,tier):
                continue
            action["verbs"].append(lemma);used.add(lemma)
            record(profile,group,action["id"],"verb",lemma,"plural-present-from-existing-past",lemma,synset)
        action["verbs"]=sorted(set(action["verbs"]))
    output=copy.deepcopy(base["profiles"])
    for original in base["profiles"]:
        if original["mode"]=="diligent":
            tense=copy.deepcopy(original)
            tense["id"]="corpus-diligent-valency-tense-wide-v2"
            for g in tense["groups"]:
                used={w for a in g["actions"] for w in a["verbs"]}
                blocked=set(g["actors"])|set(tense["modifiers"])|{w for a in g["actions"] for k in ["objects","objectMods"] for w in a[k]}
                for a in g["actions"]:
                    present_forms(tense["id"],g["id"],a,used,"wide",blocked,"diligent:"+g["id"]+":action")
            output.append(tense)
            continue
        tier="familiar" if "familiar" in original["id"] else "wide"
        if len(original["groups"])!=1:
            raise ValueError("Expected original single personification group")
        tense=copy.deepcopy(original)
        tense["id"]="corpus-absurd-valency-tense-"+tier+"-v2"
        group=tense["groups"][0]
        used={w for a in group["actions"] for w in a["verbs"]}
        forbidden=set(group["actors"])|set(tense["modifiers"])|{w for a in group["actions"] for k in ["objects","objectMods"] for w in a[k]}
        for a in group["actions"]:
            present_forms(tense["id"],group["id"],a,used,tier,forbidden)
        output.append(tense)
        expanded=copy.deepcopy(tense)
        expanded["id"]="corpus-absurd-valency-physical-"+tier+"-v2"
        g=expanded["groups"][0]
        old_actors=set(g["actors"])
        # Exclude any previously declared target or modifier from new
        # subject words; preserve every original actor and its exact paths.
        blocked=set(expanded["modifiers"])|{w for a in g["actions"] for k in ["objects","objectMods","verbs"] for w in a[k]}
        added=select((w for w in nouns if w not in old_actors and w not in blocked and permitted(w,"absurd:actor",tier)),2400)
        g["actors"]=sorted(old_actors|set(added))
        for w in added:
            lemma,synset=nouns[w]
            record(expanded["id"],g["id"],None,"actor",w,"attested-concrete-plural",lemma,synset)
        used={w for a in g["actions"] for w in a["verbs"]}
        for rule in physical["rules"]:
            roots=root_ids(rule["roots"]);allow=set(rule["allow"])
            objects=select((w for w,(lemma,synset) in nouns.items()
                            if permitted(w,"absurd:target",tier) and
                            (w in allow or bool(ancestors(synset)&roots))),1200)
            # Use explicit authored verb anchors, not inferred similarity
            # between physical activities. Require an actual WordNet sense.
            verbs=[]
            for w in rule["verbs"]:
                if w in used or w in g["actors"] or w in expanded["modifiers"] or not permitted(w,"absurd:action",tier):
                    continue
                info=verb_info(w)
                if not info:
                    continue
                # These authored pairs may use a non-primary sense. Do not
                # pretend the primary frame certifies the intended sense.
                verbs.append(w);used.add(w)
                record(expanded["id"],g["id"],rule["id"],"verb",w,"explicit-physical-action-anchor",info[0],info[1])
            mods=sorted(w for w in set(rule["mods"]) if w not in objects and permitted(w,"absurd:modifier",tier) and sense(w,"a"))
            if not verbs or len(objects)<2:
                counters["skippedPhysicalBranches"]+=1
                continue
            a={"id":"physical-"+rule["id"],"verbs":sorted(verbs),"objects":objects,"objectMods":mods}
            present_forms(expanded["id"],g["id"],a,used,tier,set(g["actors"])|set(expanded["modifiers"])|set(objects)|set(mods))
            for w in objects:
                lemma,synset=nouns[w]
                record(expanded["id"],g["id"],a["id"],"target",w,"explicit-target-or-primary-subtree",lemma,synset)
            for w in mods:
                record(expanded["id"],g["id"],a["id"],"modifier",w,"explicit-physical-modifier",w,sense(w,"a").name())
            g["actions"].append(a)
        if len(g["actions"])<=len(group["actions"]) or not added:
            raise ValueError("No physical capacity expansion: "+tier)
        output.append(expanded)
    if len(output)>8 or len(table)>50000:
        raise ValueError("Pack/evidence budget exceeded")
    return output,table,{"counters":dict(counters),"missingRoots":sorted(missing),"newEvidenceWords":len(table)-len(evidence["words"])},decisions

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("base","evidence","source","prior-policy","physical-policy","output","output-evidence","audit"):
        p.add_argument("--"+k,required=True)
    a=p.parse_args()
    import cmudict
    import wordfreq
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    base,evidence,review,prior,physical=map(read_json,(a.base,a.evidence,a.source,a.prior_policy,a.physical_policy))
    if (base["provenance"]["sourceSha256"]!=sha(a.source) or
        base["provenance"]["policySha256"]!=sha(a.prior_policy)):
        raise ValueError("Source or prior policy digest does not match valency pack")
    profiles,table,diagnostics,decisions=build(base,evidence,{"evidenceDigest":sha(a.evidence),"review":review},prior,physical,wn,cmudict.dict(),
        lambda w:wordfreq.zipf_frequency(w,"en",wordlist="best"))
    provenance={"basePacksSha256":sha(a.base),"baseEvidenceSha256":sha(a.evidence),"sourceSha256":sha(a.source),
                "priorPolicySha256":sha(a.prior_policy),"physicalPolicySha256":sha(a.physical_policy),"builderSha256":sha(__file__),
                "wordnetVersion":wn.get_version(),"wordnet":resource_hash(wn),"wordfreqVersion":importlib.metadata.version("wordfreq"),
                "cmudictVersion":importlib.metadata.version("cmudict"),"baseProvenance":base["provenance"]}
    warning="Automated research hypotheses; no independent naturalness, inclusive-language, countability or memory qualification."
    write(a.output,{"schema":"BFL-corpus-packs/1","provenance":provenance,"profiles":profiles,"warning":warning})
    write(a.output_evidence,{"schema":"BFL-lexical-evidence/0","provenance":provenance,"words":table})
    write(a.audit,{"schema":"BFL-capacity-expansion-audit/0","provenance":provenance,"diagnostics":diagnostics,"decisions":decisions,"warning":warning})
    print(json.dumps({"schema":"BFL-capacity-expansion-build/0","packsSha256":sha(a.output),"evidenceSha256":sha(a.output_evidence),
        "diagnostics":diagnostics,"profiles":[{"id":p["id"],"modifiers":len(p["modifiers"]),"groups":[{"id":g["id"],"actors":len(g["actors"]),
        "actions":[{"id":v["id"],"verbs":len(v["verbs"]),"targets":len(v["objects"]),"modifiers":len(v["objectMods"])} for v in g["actions"]]} for g in p["groups"]]} for p in profiles],"warning":warning},indent=2))

if __name__=="__main__":
    main()
