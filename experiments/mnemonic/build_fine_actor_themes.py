"""Generate fine actor-category keys from pinned primary noun senses.

The category table is deterministic and audited. No model runs at decode.
"""
import argparse
import json
from collections import Counter
from pathlib import Path
from build_corpus_packs import read_json,sha
from semantic_lexicon import resource_hash

def classify(word,wn,policy):
    lemma=wn.morphy(word,"n") or word
    senses=wn.synsets(lemma,pos="n")
    if not senses:return {"word":word,"lemma":lemma,"sense":None,"theme":None,"method":"unclassified"}
    s=senses[0]
    ancestors={s.name(),*(x.name() for path in s.hypernym_paths() for x in path)}
    for group in policy["roots"]:
        matched=sorted(set(group["roots"]) & ancestors)
        if matched:return {"word":word,"lemma":lemma,"sense":s.name(),"theme":group["id"],"method":"primary-hypernym","anchor":matched[0]}
    return {"word":word,"lemma":lemma,"sense":s.name(),"theme":policy["lexnames"].get(s.lexname()),"method":"primary-lexname"}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("pack","prior-report","policy","output"):p.add_argument("--"+name,required=True)
    a=p.parse_args()
    from nltk.corpus import wordnet as wn
    wn.ensure_loaded()
    pack,prior,policy=map(read_json,(a.pack,a.prior_report,a.policy))
    if pack.get("schema")!="BFL-corpus-packs/1" or prior.get("schema")!="BFL-mixed-width-flagships/0" or policy.get("schema")!="BFL-fine-theme-policy/0":raise ValueError("Invalid fine theme input")
    prev=next(r for r in prior["reports"] if r["track"]["id"]=="quirky")
    if prev["packSha256"]!=sha(a.pack):raise ValueError("Prior pack mismatch")
    # The prior certificate does not carry a profile ID, but the exact
    # genome's sentence resource does. Resolve it from the sibling artifact.
    genome=read_json(Path(a.prior_report).parent/"quirky.genome.json")
    ident=genome["resources"]["sentences"][0]["id"]
    profile=next(x for x in pack["profiles"] if x["id"]==ident)
    for group in policy["roots"]:
        for anchor in group["roots"]:wn.synset(anchor)
    words=sorted({w for g in profile["groups"] for w in g["actors"]+g.get("singular",{}).get("actors",[])})
    rows=[classify(w,wn,policy) for w in words]
    keys={r["word"]:r["theme"] for r in rows if r["theme"]}
    counts=Counter(keys.values())
    if len(counts)<2:raise ValueError("Degenerate theme table")
    result={"schema":"BFL-fine-actor-themes/0","profile":ident,"provenance":{"packSha256":sha(a.pack),"priorReportSha256":sha(a.prior_report),"policySha256":sha(a.policy),"builderSha256":sha(__file__),"wordnet":resource_hash(wn),"wordnetVersion":wn.get_version()},"keys":keys,"counts":dict(counts),"decisions":rows,"warning":"Primary noun sense only. Theme labels are hypotheses, not verified semantics."}
    Path(a.output).write_text(json.dumps(result,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
    print(json.dumps({"schema":result["schema"],"profile":ident,"counts":dict(counts),"classified":len(keys),"total":len(words)},indent=2))
if __name__=="__main__":main()
