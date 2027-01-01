"""Derive lexical grounding proposals from the pinned Compact23 vocabulary.
No new decoder dependency; source sense assignments are archived, not canon.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from nltk.corpus import wordnet as wn

BASE="b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117"
ROOTS={
 "kitchen-disco":["musical_instrument","food","utensil"],
 "drusillas-zoo":["animal"],
 "fish-tank":["fish","crustacean","mollusk","aquatic_plant"],
 "farmyard":["domestic_animal","bird","mammal","crop"],
 "snowy-dance-floor":["decoration","clothing","lamp","snow"],
 "pond":["plant","insect","fungus","amphibian"],
 "moon":["celestial_body","spacecraft","geological_formation"],
 "london-bridge":["vehicle","vessel","bridge","building"],
}
def canonical(x):
    return json.dumps(x,sort_keys=True,separators=(",",":"),ensure_ascii=False)
def main():
    ap=argparse.ArgumentParser();ap.add_argument("genome");ap.add_argument("subjects");ap.add_argument("output");a=ap.parse_args()
    genome=json.loads(Path(a.genome).read_text())
    if sha256(canonical(genome).encode()).hexdigest()!=BASE:raise ValueError("Unexpected frozen genome")
    pack=json.loads(Path(a.subjects).read_text())
    graph=genome["resources"]["sentences"][0]["graph"]
    words=sorted({w for n in graph["nodes"].values() for e in n["edges"] for w in e["words"]})
    groups=[]
    # Pin the actual first noun sense of each requested category label.
    # Unresolved labels are retained as explicit leads, not silently replaced.
    for group in pack["groups"]:
        setting=group["setting"];anchors=ROOTS[setting];resolved={}
        for label in anchors:
            senses=wn.synsets(label,pos=wn.NOUN)
            resolved[label]=senses[0].name() if senses else None
        if not any(resolved.values()):raise ValueError("No category root: "+setting)
        groups.append({"setting":setting,"roots":resolved,"seed":sorted(set([group["cue"],*group["subjects"]])&set(words)),
                       "strict":[],"broad":[]})
    from functools import lru_cache
    @lru_cache(maxsize=None)
    def ancestors(name):
        s=wn.synset(name)
        return frozenset({s.name(),*(p.name() for path in s.hypernym_paths() for p in path)})
    for word in words:
        senses=wn.synsets(word,pos=wn.NOUN)
        paths=[ancestors(s.name()) for s in senses]
        for g in groups:
            roots=set(g["roots"].values())-{None}
            primary=sorted(paths[0]&roots) if paths else []
            broad=sorted(set().union(*paths)&roots) if paths else []
            if primary:g["strict"].append(word)
            if broad:g["broad"].append(word)
    for g in groups:
        g["strict"]=sorted(set(g["strict"])|set(g["seed"]))
        g["broad"]=sorted(set(g["broad"])|set(g["strict"]))
    report={"schema":"BFL-glimmerfable-grounded-lexicon/1","baseId":BASE,"wordnetVersion":wn.get_version(),
            "wordnetZipSha256":"cbda5ea6eef7f36a97a43d4a75f85e07fccbb4f23657d27b4ccbc93e2646ab59",
            "vocabulary":len(words),"groups":groups,"limitations":"Noun surface membership only; homographs and sense selection remain unresolved. Editorial semantic associations, not verified canon."}
    Path(a.output).write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps({"vocabulary":len(words),"groups":[{**{k:g[k] for k in ("setting","roots")},"strict":len(g["strict"]),"broad":len(g["broad"])} for g in groups]},indent=2))
if __name__=="__main__":main()
