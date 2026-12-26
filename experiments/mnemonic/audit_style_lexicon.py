"""Conservative lexical audit for the two research tracks.

Primary noun-instance and capitalised-only lemma evidence catches some
proper names and abbreviations. This is not a complete named-entity
recogniser or a safety/acceptability guarantee.
"""
import argparse
import json
from pathlib import Path
from collections import Counter
from build_corpus_packs import read_json,sha
from build_valency_packs import FLAG
from semantic_lexicon import resource_hash

def reasons(w,wn,excluded):
    out=[]
    if w in excluded:out.append("editorial-exclusion")
    ss=wn.synsets(w)
    if any(FLAG.search(s.definition()) for s in ss):out.append("dictionary-disparagement-flag")
    ns=wn.synsets(w,pos="n")
    if ns and ns[0].instance_hypernyms():out.append("primary-noun-instance")
    matches=[]
    for pos in ("n","v","a","r"):
        lemma=wn.morphy(w,pos)
        forms={w,lemma}
        for s in wn.synsets(w,pos=pos):
            matches.extend(n for n in s.lemma_names() if n.lower() in forms)
    if matches and not any(n==n.lower() for n in matches):out.append("capitalised-only-matching-lemmas")
    if not ss:out.append("no-wordnet-sense")
    return sorted(set(out))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--evidence",nargs=2,required=True)
    p.add_argument("--scene-policy",required=True)
    p.add_argument("--role-policy",required=True)
    p.add_argument("--policy",required=True)
    p.add_argument("--output",required=True)
    a=p.parse_args()
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    scene,role,policy=map(read_json,(a.scene_policy,a.role_policy,a.policy))
    if policy.get("schema")!="BFL-style-refinement-policy/0":raise ValueError("Invalid policy")
    excluded=set(scene["exclude"])|set(role["extraExclude"])|set(policy["exclude"])
    inputs=list(map(read_json,a.evidence))
    if any(x.get("schema")!="BFL-lexical-evidence/0" for x in inputs):raise ValueError("Invalid evidence")
    words=sorted(set().union(*(set(x["words"]) for x in inputs)))
    rows={w:r for w in words if (r:=reasons(w,wn,excluded))}
    counts=Counter(k for rs in rows.values() for k in rs)
    result={"schema":"BFL-style-lexical-audit/0","provenance":{"evidenceSha256":[sha(x) for x in a.evidence],
        "scenePolicySha256":sha(a.scene_policy),"rolePolicySha256":sha(a.role_policy),"policySha256":sha(a.policy),
        "builderSha256":sha(__file__),"wordnetVersion":wn.get_version(),"wordnet":resource_hash(wn)},
        "wordsScanned":len(words),"excluded":rows,"reasonCounts":dict(counts),
        "warning":"Conservative dictionary and editorial flags; false positives and undetected unwanted senses remain possible."}
    Path(a.output).write_text(json.dumps(result,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
    print(json.dumps({"schema":result["schema"],"wordsScanned":len(words),"excludedWords":len(rows),"reasonCounts":dict(counts)},indent=2))
if __name__=="__main__":main()
