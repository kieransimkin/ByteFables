"""Exact overlapping-prefix expansion from frozen v6 hybrid grammars.

Separate reclaimed descriptor roots, non-primary adjective sense proposals,
and manner imperatives. Use existing noun pools; keep all previous paths.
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
from build_role_capacity import frame_evidence
from source_research import phonetic
from semantic_lexicon import resource_hash

def write(path,data):
    Path(path).write_text(json.dumps(data,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")

def adjective_match(senses,anchors,any_sense):
    for index,s in enumerate(senses if any_sense else senses[:1]):
        if s.name() in anchors:
            return {"sense":s.name(),"anchorSense":s.name(),"senseIndex":index,"method":"same-synset"}
        for other in sorted(s.similar_tos(),key=lambda x:x.name()):
            if other.name() in anchors:
                return {"sense":s.name(),"anchorSense":other.name(),"senseIndex":index,"method":"one-hop-similar"}
    return None

def build(base,evidence,prior,source,scene,roles,captions,manner,wn,pron,frequency):
    if (base.get("schema")!="BFL-corpus-packs/1" or evidence.get("schema")!="BFL-lexical-evidence/0"
        or manner.get("schema")!="BFL-manner-pair-policy/0"):raise ValueError("Invalid overlay manifests")
    table=copy.deepcopy(evidence["words"]);audit=[];counts=Counter()
    rejected={r["word"] for r in source["rejected"] if r["tag"].startswith("absurd:")}
    rejected.update(w for tag,ws in prior["roleExclusions"].items() if tag.startswith("absurd:") for w in ws)
    excluded=rejected|set(scene["exclude"])|set(roles["extraExclude"])|MODALS|EXCLUDED
    @lru_cache(maxsize=None)
    def senses(w,pos):return tuple(wn.synsets(w,pos=pos))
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
    def log(pid,group,role,w,**extra):
        if w not in table:
            if not ev(w):raise ValueError("Missing evidence "+w)
            table[w]=ev(w)
        audit.append({"profile":pid,"group":group,"role":role,"word":w,**extra})
    adj={w:senses(w,"a") for w in sorted(pron) if allowed(w,"wide") and senses(w,"a")}
    counts["adjectiveCandidates"]=len(adj)
    anchor_sets={g["id"]:{ss[0].name() for w in g["anchors"] if (ss:=senses(w,"a"))} for g in captions["groups"]}
    authored={}
    for g in captions["groups"]:
        for w in g["anchors"]:authored.setdefault(w,g["id"])
    profiles=[]
    for tier in ("wide","familiar"):
        original=next(p for p in base["profiles"] if p["id"]=="corpus-absurd-valency-compact-caption-hybrid-"+tier+"-v6")
        if original.get("syntax")!="compact-v3":raise ValueError("Expected v6 hybrid")
        profiles.append(copy.deepcopy(original))
        fixed={g["id"]:g["nouns"] for g in original["captionGroups"]}
        used={w for g in original["captionGroups"] for w in g["descriptors"]}
        mapping={}
        for any_sense in (False,True):
            pid="corpus-absurd-valency-compact-overlay-"+("senses" if any_sense else "roots")+"-"+tier+"-v7"
            for w,ss in adj.items():
                if w in used or w in mapping or not allowed(w,tier):continue
                if w in authored and authored[w] in fixed:
                    mapping[w]=(authored[w],{"sense":ss[0].name(),"anchorSense":ss[0].name(),"senseIndex":0,"method":"authored-anchor"});continue
                for g in captions["groups"]:
                    if g["id"] not in fixed:continue
                    hit=adjective_match(ss,anchor_sets[g["id"]],any_sense)
                    if hit:
                        mapping[w]=(g["id"],hit);break
            groups=[]
            for ident,ns in fixed.items():
                ds=sorted(w for w,m in mapping.items() if m[0]==ident)
                if not ds:continue
                for w in ds:log(pid,ident,"descriptor",w,**mapping[w][1])
                groups.append({"id":"caption-"+ident,"first":ds,"second":ns})
            if not groups:raise ValueError("No overlay descriptors")
            p=copy.deepcopy(original);p["id"]=pid;p["syntax"]="compact-v4";p["extraPairs"]=groups;profiles.append(p)
        full=copy.deepcopy(profiles[-1]);full["id"]="corpus-absurd-valency-compact-overlay-manner-"+tier+"-v7"
        classes=roles["verbClasses"]["human"]
        for rule in manner["groups"]:
            verbs=[]
            for w in rule["anchors"]:
                if not allowed(w,tier) or wn.morphy(w,"v")!=w:continue
                m=frame_evidence(wn,w,classes,(2,),True)
                if m:verbs.append(w);log(full["id"],rule["id"],"imperative",w,**m)
            adverbs=[]
            for w in rule["adverbs"]:
                if allowed(w,tier) and (ss:=senses(w,"r")):
                    adverbs.append(w);log(full["id"],rule["id"],"adverb",w,sense=ss[0].name(),method="authored-manner")
            if verbs and adverbs:
                # Both positions are explicit; the union counts overlapping
                # pairs once, even if a verb or adverb is in several groups.
                full["extraPairs"].append({"id":"verb-"+rule["id"],"first":sorted(set(verbs)),"second":sorted(set(adverbs))})
                full["extraPairs"].append({"id":"adverb-"+rule["id"],"first":sorted(set(adverbs)),"second":sorted(set(verbs))})
        if len(full["extraPairs"])<=len(profiles[-1]["extraPairs"]):raise ValueError("No manner pairs")
        profiles.append(full)
    if len(profiles)!=8 or len(table)>50000:raise ValueError("Overlay budget exceeded")
    return profiles,table,{"counts":dict(counts),"newEvidenceWords":len(table)-len(evidence["words"])},audit

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("base","evidence","prior-policy","source","scene-policy","role-policy","caption-policy","policy","output","output-evidence","audit"):p.add_argument("--"+k,required=True)
    a=p.parse_args()
    import cmudict,wordfreq
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    base,evidence,prior,source,scene,roles,captions,manner=map(read_json,(a.base,a.evidence,a.prior_policy,a.source,a.scene_policy,a.role_policy,a.caption_policy,a.policy))
    files={"priorPolicySha256":a.prior_policy,"sourceSha256":a.source,"scenePolicySha256":a.scene_policy,"rolePolicySha256":a.role_policy,"captionPolicySha256":a.caption_policy}
    if base["provenance"]!=evidence["provenance"] or any(base["provenance"][k]!=sha(v) for k,v in files.items()):raise ValueError("Overlay provenance mismatch")
    profiles,table,stats,audit=build(base,evidence,prior,source,scene,roles,captions,manner,wn,cmudict.dict(),lambda w:wordfreq.zipf_frequency(w,"en",wordlist="best"))
    provenance={"captionPackSha256":sha(a.base),"captionEvidenceSha256":sha(a.evidence),**{k:sha(v) for k,v in files.items()},
        "mannerPolicySha256":sha(a.policy),"builderSha256":sha(__file__),"wordnetVersion":wn.get_version(),"wordnet":resource_hash(wn),
        "cmudictVersion":importlib.metadata.version("cmudict"),"wordfreqVersion":importlib.metadata.version("wordfreq"),"baseProvenance":base["provenance"]}
    warning="Hybrid caption and clause language, additional non-primary adjective senses and authored manner hypotheses. No human ratings or security validation."
    write(a.output,{"schema":"BFL-corpus-packs/1","provenance":provenance,"profiles":profiles,"warning":warning})
    write(a.output_evidence,{"schema":"BFL-lexical-evidence/0","provenance":provenance,"words":table})
    write(a.audit,{"schema":"BFL-overlay-audit/0","provenance":provenance,"diagnostics":stats,"decisions":audit,"warning":warning})
    print(json.dumps({"schema":"BFL-overlay-build/0","diagnostics":stats,"profiles":[{"id":p["id"],"groups":[{"id":g["id"],"first":len(g["first"]),"second":len(g["second"])} for g in p.get("extraPairs",[])]} for p in profiles],
        "packSha256":sha(a.output),"evidenceSha256":sha(a.output_evidence),"warning":warning},indent=2))
if __name__=="__main__":main()
