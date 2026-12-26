"""Separate two-word visual captions from complete-sentence research.

Build deterministic descriptor-domain branches from explicit anchors and
one-hop primary adjective sense relations. No model-generated text.
"""
import argparse
import copy
import importlib.metadata
import json
from collections import Counter
from functools import lru_cache
from pathlib import Path
from build_corpus_packs import read_json,sha
from build_compact_clauses import WORD
from build_valency_packs import FLAG
from build_role_capacity import plural_matches
from source_research import phonetic
from semantic_lexicon import resource_hash

def write(path,data):
    Path(path).write_text(json.dumps(data,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")

def descriptor_candidates(wn,word,anchor_senses,expanded):
    """Primary sense only; satellite-to-head and head-to-satellite one hop."""
    ss=wn.synsets(word,pos="a")
    if not ss:return None
    s=ss[0]
    if s.name() in anchor_senses:return (s.name(),s.name(),"primary-synonym")
    if expanded:
        for other in sorted(s.similar_tos(),key=lambda x:x.name()):
            if other.name() in anchor_senses:return (s.name(),other.name(),"primary-similar-to-anchor")
    return None

def build(base,evidence,prior,source,scene,roles,policy,wn,pron,frequency):
    if (base.get("schema")!="BFL-corpus-packs/1" or evidence.get("schema")!="BFL-lexical-evidence/0"
        or policy.get("schema")!="BFL-caption-policy/0"):raise ValueError("Invalid caption manifests")
    table=copy.deepcopy(evidence["words"]);audit=[];counts=Counter()
    rejected={r["word"] for r in source["rejected"] if r["tag"].startswith("absurd:")}
    rejected.update(w for tag,ws in prior["roleExclusions"].items() if tag.startswith("absurd:") for w in ws)
    excluded=rejected|set(scene["exclude"])|set(roles["extraExclude"])
    @lru_cache(maxsize=None)
    def primary(w,pos):
        ss=wn.synsets(w,pos=pos);return ss[0] if ss else None
    @lru_cache(maxsize=None)
    def flagged(w):return any(FLAG.search(s.definition()) for s in wn.synsets(w))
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
    @lru_cache(maxsize=None)
    def ancestors(name):
        s=wn.synset(name);return frozenset({s.name(),*(a.name() for path in s.hypernym_paths() for a in path)})
    roots={wn.synset(n).name() for n in prior["humanRoots"]};human_allow=set(prior["humanAllow"])
    def log(pid,group,role,w,lemma,**extra):
        if w not in table:table[w]=ev(w)
        audit.append({"profile":pid,"group":group,"role":role,"word":w,"lemma":lemma,**extra})
    # Noun phrases allow singular labels and plural labels, not bare
    # singular count-noun subjects in complete sentences.
    nouns={g:{} for g in policy["domains"]};adj={}
    for w in sorted(pron):
        if not allowed(w,"wide"):continue
        lemma=wn.morphy(w,"n")
        if lemma and lemma not in excluded and not flagged(lemma):
            s=primary(lemma,"n")
            if s and (w==lemma or plural_matches(w,lemma,roles["pluralIrregular"],set(scene["invariantAnimals"]))):
                for g,classes in policy["domains"].items():
                    if s.lexname() not in classes:continue
                    if g=="human" and w not in human_allow and not ancestors(s.name())&roots:continue
                    nouns[g][w]=(lemma,s.name())
        if (s:=primary(w,"a")):adj[w]=s.name()
    for g in nouns:counts[g+"NounCandidates"]=len(nouns[g])
    counts["AdjectiveCandidates"]=len(adj)
    profiles=[]
    for tier in ("wide","familiar"):
        original=next(p for p in base["profiles"] if p["id"]=="corpus-absurd-valency-compact-mass-"+tier+"-v5")
        profiles.append(copy.deepcopy(original))
        blocked=set(original["modifiers"])|{"the"}
        for g in original["groups"]:
            blocked.update(g["actors"])
            blocked.update(v for a in g["imperatives"] for v in a["verbs"])
        blocked.update(w for g in original.get("shortClauses",[]) for w in g["actors"])
        # Preserve a stable allocation: all explicit anchors first,
        # then primary synonyms, then one-hop similarities. Never assign
        # a descriptor to two incompatible noun-domain branches.
        mapping={};anchor_sets={}
        for rule in policy["groups"]:
            ident=rule["id"]
            anchor_sets[ident]={s.name() for w in rule["anchors"] if (s:=primary(w,"a"))}
            for w in rule["anchors"]:
                if w not in blocked and allowed(w,tier) and (s:=primary(w,"a")):
                    mapping.setdefault(w,(ident,s.name(),s.name(),"authored-anchor"))
        for expanded in (False,True):
            pid="corpus-absurd-valency-compact-caption-"+("related" if expanded else "anchor")+"-"+tier+"-v6"
            for w in adj:
                if w in mapping or w in blocked or not allowed(w,tier):continue
                for rule in policy["groups"]:
                    hit=descriptor_candidates(wn,w,anchor_sets[rule["id"]],expanded)
                    if hit:
                        mapping[w]=(rule["id"],*hit);break
            groups=[]
            for rule in policy["groups"]:
                ident=rule["id"]
                desc=sorted(w for w,m in mapping.items() if m[0]==ident)
                pool={}
                for domain in rule["domains"]:
                    pool.update({w:m for w,m in nouns[domain].items() if allowed(w,tier)})
                # Remove every descriptor from its own noun list. Keep
                # noun sets FIXED across narrow and broad caption modes
                # by excluding all eligible adjective surfaces, not just
                # the selected descriptor list.
                ns=sorted(w for w in pool if w not in adj)
                # Current pack limits each edge to 6000 words.
                ns=sorted(sorted(ns,key=lambda w:(-ev(w)["zipf"],w))[:6000])
                if not desc or not ns:continue
                for w in desc:
                    _,sense,anchor,method=mapping[w];log(pid,ident,"descriptor",w,w,sense=sense,anchorSense=anchor,method=method)
                for w in ns:
                    lemma,sense=pool[w];log(pid,ident,"noun",w,lemma,sense=sense,method="primary-noun-domain")
                groups.append({"id":ident,"descriptors":desc,"nouns":ns})
            if not groups:raise ValueError("No caption branches")
            p={"id":pid,"mode":"absurd","syntax":"caption-v1","groups":[],"modifiers":[],"captionGroups":groups}
            profiles.append(p)
        hybrid=copy.deepcopy(original);hybrid["id"]="corpus-absurd-valency-compact-caption-hybrid-"+tier+"-v6"
        hybrid["syntax"]="compact-v3";hybrid["shortClauses"]=copy.deepcopy(original.get("shortClauses",[]))
        hybrid["captionGroups"]=copy.deepcopy(profiles[-1]["captionGroups"]);profiles.append(hybrid)
    if len(profiles)!=8 or len(table)>50000:raise ValueError("Caption resource budget exceeded")
    return profiles,table,{"counts":dict(counts),"newEvidenceWords":len(table)-len(evidence["words"])},audit

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("base","evidence","prior-policy","source","scene-policy","role-policy","policy","output","output-evidence","audit"):p.add_argument("--"+k,required=True)
    a=p.parse_args()
    import cmudict,wordfreq
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    base,evidence,prior,source,scene,roles,policy=map(read_json,(a.base,a.evidence,a.prior_policy,a.source,a.scene_policy,a.role_policy,a.policy))
    if (base["provenance"]!=evidence["provenance"] or base["provenance"]["priorPolicySha256"]!=sha(a.prior_policy)
        or base["provenance"]["sourceSha256"]!=sha(a.source) or base["provenance"]["scenePolicySha256"]!=sha(a.scene_policy) or base["provenance"]["rolePolicySha256"]!=sha(a.role_policy)):
        raise ValueError("Caption source provenance mismatch")
    profiles,table,stats,audit=build(base,evidence,prior,source,scene,roles,policy,wn,cmudict.dict(),lambda w:wordfreq.zipf_frequency(w,"en",wordlist="best"))
    provenance={"rolePackSha256":sha(a.base),"roleEvidenceSha256":sha(a.evidence),"sourceSha256":sha(a.source),
        "priorPolicySha256":sha(a.prior_policy),"scenePolicySha256":sha(a.scene_policy),"rolePolicySha256":sha(a.role_policy),
        "captionPolicySha256":sha(a.policy),"builderSha256":sha(__file__),"wordnetVersion":wn.get_version(),"wordnet":resource_hash(wn),
        "cmudictVersion":importlib.metadata.version("cmudict"),"wordfreqVersion":importlib.metadata.version("wordfreq"),"baseProvenance":base["provenance"]}
    warning="Visual noun-phrase captions are deliberately not complete sentences. No human naturalness, memory, or security qualification."
    write(a.output,{"schema":"BFL-corpus-packs/1","provenance":provenance,"profiles":profiles,"warning":warning})
    write(a.output_evidence,{"schema":"BFL-lexical-evidence/0","provenance":provenance,"words":table})
    write(a.audit,{"schema":"BFL-caption-audit/0","provenance":provenance,"diagnostics":stats,"decisions":audit,"warning":warning})
    print(json.dumps({"schema":"BFL-caption-build/0","diagnostics":stats,"profiles":[{"id":p["id"],"syntax":p["syntax"],
        "groups":[{"id":g["id"],"descriptors":len(g["descriptors"]),"nouns":len(g["nouns"])} for g in p.get("captionGroups",[])]} for p in profiles],
        "packSha256":sha(a.output),"evidenceSha256":sha(a.output_evidence),"warning":warning},indent=2))
if __name__=="__main__":main()
