"""Add independently scoped noun compounds and imaginative design labels.

The v6 hybrid is a fixed control; the v7 overlay implementation is reused
without assuming its separate corpus run has finished. All data are public.
"""
import argparse
import copy
import importlib.metadata
import json
from collections import Counter
from functools import lru_cache
from pathlib import Path
from build_corpus_packs import read_json,sha
from build_compact_clauses import WORD,MODALS,EXCLUDED
from build_valency_packs import FLAG
from build_role_capacity import plural_matches
from source_research import phonetic
from semantic_lexicon import resource_hash

def write(path,data):
    Path(path).write_text(json.dumps(data,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")

def select_group(rule,modifiers,heads,ancestors):
    """Return fixed products; explicit roots constrain rather than replace POS."""
    first=sorted(w for w,(lemma,sense,kind) in modifiers.items()
                 if w in rule.get("modifierWords",[]) or kind in rule.get("modifierClasses",[]))
    roots=set(rule.get("headRoots",[]));explicit=set(rule.get("headWords",[]))
    second=sorted(w for w,(lemma,sense,kind) in heads.items()
                  if kind in rule["headClasses"] and
                  (not roots and not explicit or w in explicit or lemma in explicit or bool(ancestors(sense)&roots)))
    return first,second

def build(base,evidence,prior,source,scene,roles,policy,wn,pron,frequency):
    if (base.get("schema")!="BFL-corpus-packs/1" or evidence.get("schema")!="BFL-lexical-evidence/0"
        or policy.get("schema")!="BFL-compound-image-policy/0"):raise ValueError("Invalid compound manifests")
    table=copy.deepcopy(evidence["words"]);audit=[];counts=Counter()
    rejected={r["word"] for r in source["rejected"] if r["tag"].startswith("absurd:")}
    rejected.update(w for tag,ws in prior["roleExclusions"].items() if tag.startswith("absurd:") for w in ws)
    excluded=rejected|set(scene["exclude"])|set(roles["extraExclude"])|MODALS|EXCLUDED
    @lru_cache(maxsize=None)
    def sense(w):
        ss=wn.synsets(w,pos="n");return ss[0] if ss else None
    @lru_cache(maxsize=None)
    def flagged(w):return any(FLAG.search(s.definition()) for s in wn.synsets(w))
    @lru_cache(maxsize=None)
    def ancestors(name):
        s=wn.synset(name);return frozenset({s.name(),*(a.name() for p in s.hypernym_paths() for a in p)})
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
    def log(pid,rule,role,w,record):
        if w not in table:table[w]=ev(w)
        lemma,synset,kind=record
        audit.append({"profile":pid,"group":rule,"role":role,"word":w,"lemma":lemma,"primarySense":synset,"lexname":kind})
    # Resolve roots explicitly. No silently broadening a missing subtree.
    for rule in policy["groups"]:
        for name in rule.get("headRoots",[]):wn.synset(name)
    noun_classes={c for g in policy["groups"] for c in g.get("modifierClasses",[])+g["headClasses"]}
    explicit={w for g in policy["groups"] for w in g.get("modifierWords",[])}
    mods={};heads={};adjectives={}
    descriptive=policy.get("descriptiveDomains") is True
    adjective_anchors={rule["id"]:{s.name() for w in rule.get("adjectiveAnchors",[]) for s in wn.synsets(w,pos="a")[:1]} for rule in policy["groups"] if rule.get("adjectiveAnchors")}
    for w in sorted(pron):
        if not allowed(w,"wide"):continue
        if descriptive:
            ss=wn.synsets(w,pos="a")
            if ss:
                s=ss[0]
                related={s.name(),*(x.name() for x in s.similar_tos())}
                # Include primary adjective senses linked to declared anchors;
                # never indiscriminately treat all adjectives as visual.
                for ident,anchors in adjective_anchors.items():
                    if related&anchors:adjectives.setdefault(ident,{})[w]=(w,s.name(),s.lexname())
        lemma=wn.morphy(w,"n")
        if not lemma or lemma in excluded or flagged(lemma):continue
        s=sense(lemma)
        if not s:continue
        kind=s.lexname()
        record=(lemma,s.name(),kind)
        # Singular/mass noun modifiers only; no arbitrary inflected verbs.
        if w==lemma and (kind in noun_classes or w in explicit):mods[w]=record
        # Head labels may be singular or plural. Both are intentional noun
        # phrases; no claim that singular count nouns are complete clauses.
        if kind in noun_classes and (w==lemma or plural_matches(w,lemma,roles["pluralIrregular"],set(scene["invariantAnimals"]))):
            heads[w]=record
    counts["nounModifierCandidates"]=len(mods);counts["nounHeadCandidates"]=len(heads)
    profiles=[]
    for tier in ("wide","familiar"):
        original=next(p for p in base["profiles"] if p["id"]=="corpus-absurd-valency-compact-caption-hybrid-"+tier+"-v6")
        if original.get("syntax")!="compact-v3":raise ValueError("Expected fixed v6 hybrid")
        profiles.append(copy.deepcopy(original))
        m={w:r for w,r in mods.items() if allowed(w,tier)}
        h={w:r for w,r in heads.items() if allowed(w,tier)}
        groups=[]
        stages=[(1,"compound"),(2,"theme"),(3,"fusion")]
        if policy.get("expandedDomains") is True:stages=[(1,"compound"),(2,"theme"),(3,"fusion"),(4,"expanded")]
        if descriptive:stages.append((5,"descriptive"))
        for stage,label in stages:
            pid="corpus-absurd-valency-compact-image-"+label+"-"+tier+("-v10" if stage==5 else "-v9" if stage==4 else "-v8")
            for rule in policy["groups"]:
                if rule["stage"]!=stage:continue
                pool=m
                if rule.get("adjectiveAnchors"):
                    pool={w:r for w,r in adjectives.get(rule["id"],{}).items() if allowed(w,tier)}
                    rule={**rule,"modifierWords":list(pool)}
                first,second=select_group(rule,pool,h,ancestors)
                # Deterministic existing per-list cap. Actual counts audited.
                def cap(ws):return sorted(sorted(ws,key=lambda w:(-ev(w)["zipf"],w))[:6000])
                first,second=cap(first),cap(second)
                if not first or not second:raise ValueError("Empty compound group "+rule["id"]+" "+tier)
                for w in first:log(pid,rule["id"],"modifier",w,pool[w])
                for w in second:log(pid,rule["id"],"head",w,h[w])
                groups.append({"id":rule["id"],"first":first,"second":second})
            p=copy.deepcopy(original);p["id"]=pid;p["syntax"]="compact-v4";p["extraPairs"]=copy.deepcopy(groups);
            if (policy.get("expandedDomains") is not True or stage!=3) and (not descriptive or stage!=4):profiles.append(p)
    if len(profiles)!=8 or len(table)>50000:raise ValueError("Compound resource budget exceeded")
    return profiles,table,{"counts":dict(counts),"newEvidenceWords":len(table)-len(evidence["words"])},audit

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("base","evidence","prior-policy","source","scene-policy","role-policy","caption-policy","policy","output","output-evidence","audit"):p.add_argument("--"+k,required=True)
    a=p.parse_args()
    import cmudict,wordfreq
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    base,evidence,prior,source,scene,roles,policy=map(read_json,(a.base,a.evidence,a.prior_policy,a.source,a.scene_policy,a.role_policy,a.policy))
    files={"priorPolicySha256":a.prior_policy,"sourceSha256":a.source,"scenePolicySha256":a.scene_policy,"rolePolicySha256":a.role_policy,"captionPolicySha256":a.caption_policy}
    if base["provenance"]!=evidence["provenance"] or any(base["provenance"][k]!=sha(v) for k,v in files.items()):raise ValueError("Compound provenance mismatch")
    profiles,table,stats,audit=build(base,evidence,prior,source,scene,roles,policy,wn,cmudict.dict(),lambda w:wordfreq.zipf_frequency(w,"en",wordlist="best"))
    provenance={"captionPackSha256":sha(a.base),"captionEvidenceSha256":sha(a.evidence),**{k:sha(v) for k,v in files.items()},
        "compoundPolicySha256":sha(a.policy),"builderSha256":sha(__file__),"wordnetVersion":wn.get_version(),"wordnet":resource_hash(wn),
        "cmudictVersion":importlib.metadata.version("cmudict"),"wordfreqVersion":importlib.metadata.version("wordfreq"),"baseProvenance":base["provenance"]}
    warning="Hybrid clauses and noun labels. Thematic and fusion labels are imaginative product concepts, not established English collocations. No human or security validation."
    write(a.output,{"schema":"BFL-corpus-packs/1","provenance":provenance,"profiles":profiles,"warning":warning})
    write(a.output_evidence,{"schema":"BFL-lexical-evidence/0","provenance":provenance,"words":table})
    write(a.audit,{"schema":"BFL-compound-audit/0","provenance":provenance,"diagnostics":stats,"decisions":audit,"warning":warning})
    print(json.dumps({"schema":"BFL-compound-build/0","diagnostics":stats,"profiles":[{"id":p["id"],"groups":[{"id":g["id"],"first":len(g["first"]),"second":len(g["second"])} for g in p.get("extraPairs",[])]} for p in profiles],
        "packSha256":sha(a.output),"evidenceSha256":sha(a.output_evidence),"warning":warning},indent=2))
if __name__=="__main__":main()
