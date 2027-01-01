"""Create controlled broad descriptive label groups, not attested phrases."""
import json
import sys
from functools import lru_cache
from pathlib import Path
from nltk.corpus import wordnet as wn
from build_compact_clauses import WORD, MODALS, EXCLUDED
from build_valency_packs import FLAG
from build_frame_screened_openings import EVIDENCE_SHA, sha
from build_concrete_tail_extension import CONCRETE, MATERIAL
from build_role_capacity import plural_matches

CLASSES = set(CONCRETE + MATERIAL + ["noun.person","noun.location","noun.phenomenon"])

def build(evidence, wordnet, roles, scene):
    excluded = MODALS | EXCLUDED | set(roles["extraExclude"]) | set(scene["exclude"])
    @lru_cache(maxsize=None)
    def allowed(w):
        return bool(w and WORD.fullmatch(w) and w not in excluded and
                    not any(FLAG.search(s.definition()) for s in wordnet.synsets(w)))
    singular, plural, adjectives = {}, {}, {}
    for w, row in sorted(evidence["words"].items()):
        z, syllables = row.get("zipf"), row.get("syllables")
        if not isinstance(z,(int,float)) or z < 2.5 or not isinstance(syllables,int) or not 1 <= syllables <= 3 or not allowed(w):
            continue
        lemma = wordnet.morphy(w,"n")
        if allowed(lemma):
            ss, surface = wordnet.synsets(lemma,pos="n"), wordnet.synsets(w,pos="n")
            if ss and surface and ss[0] == surface[0] and ss[0].lexname() in CLASSES:
                rec = {"lemma":lemma,"sense":ss[0].name(),"lexname":ss[0].lexname()}
                if w == lemma:
                    singular[w] = rec
                if plural_matches(w,lemma,roles["pluralIrregular"],set(scene["invariantAnimals"])):
                    plural[w] = rec
        # Only adjective clusters with an uninflected surface and a lemma
        # that is not marked predicative-only or postnominal-only.
        if wordnet.morphy(w,"a") == w:
            ss = wordnet.synsets(w,pos="a")
            if ss and ss[0].lexname() == "adj.all":
                markers = [l.syntactic_marker() for l in ss[0].lemmas() if l.name()==w]
                if markers and any(m in (None,"a") for m in markers):
                    adjectives[w] = {"lemma":w,"sense":ss[0].name(),"lexname":ss[0].lexname()}
    def cap(pool):
        return sorted(sorted(pool,key=lambda w:(-evidence["words"][w]["zipf"],w))[:6000])
    groups, audits = [], []
    for prefix, modifiers in [("broad-nominal",singular),("broad-adjectival",adjectives)]:
        for suffix, heads in [("singular",singular),("plural",plural)]:
            first, second = cap(modifiers), cap(heads)
            assert first and second
            gid = prefix+"-"+suffix
            groups.append({"id":gid,"first":first,"second":second})
            audits.append({"id":gid,"first":{w:modifiers[w] for w in first},"second":{w:heads[w] for w in second}})
    return groups,audits

def main():
    evidence_path,parent_path,report_path,roles_path,scene_path,output = sys.argv[1:]
    raw = Path(evidence_path).read_bytes()
    p_raw = Path(parent_path).read_bytes()
    r_raw = Path(report_path).read_bytes()
    evidence,parent,report = map(json.loads,[raw,p_raw,r_raw])
    assert sha(raw)==EVIDENCE_SHA and wn.get_version()=="3.0"
    assert evidence["schema"]=="BFL-lexical-evidence/0"
    assert parent["variant"]=="inflected-tail-v1" and parent["evidenceSha256"]==EVIDENCE_SHA
    assert report["schema"]=="BFL-glimmerfable-concrete-tail-expansion/1" and report["bits"]==16
    assert report["extensionSha256"]==sha(p_raw) and report["expandedPairs"]=="82333544"
    assert len(report["results"])==2 and all(r["status"]=="qualified" for r in report["results"])
    roles,scene = [json.loads(Path(p).read_bytes()) for p in (roles_path,scene_path)]
    groups,audit = build(evidence,wn,roles,scene)
    assert len(parent["groups"])==20 and len(groups)==4
    result = {"schema":"BFL-broad-tail-census/1","evidenceSha256":EVIDENCE_SHA,"wordnetVersion":"3.0",
              "parentExtensionSha256":sha(p_raw),"parentReportSha256":sha(r_raw),
              "parentGroupCount":len(parent["groups"]),"groups":parent["groups"]+groups,"audit":audit,
              "limitations":"Broad nominal and adjective labels are class-level syntactic hypotheses, not attested collocations, pair-level semantics, or reviewed canon."}
    Path(output).write_text(json.dumps(result,sort_keys=True,separators=(",",":"))+"\n")
    print(json.dumps([{"id":g["id"],"first":len(g["first"]),"second":len(g["second"])} for g in groups],indent=2))
if __name__=="__main__":
    main()
