"""Screen finite transitive surfaces from the existing frozen lexical evidence."""
import json
import sys
from functools import lru_cache
from pathlib import Path
from nltk.corpus import wordnet as wn
from build_compact_clauses import WORD, MODALS, EXCLUDED, CLASSES
from build_valency_packs import FLAG
from build_frame_screened_openings import EVIDENCE_SHA, sha, tense

def build(evidence, wordnet, excluded):
    @lru_cache(maxsize=None)
    def primary(w):
        senses = wordnet.synsets(w, pos="v")
        return senses[0] if senses else None
    @lru_cache(maxsize=None)
    def flagged(w):
        return any(FLAG.search(s.definition()) for s in wordnet.synsets(w))
    rows = []
    for w, e in sorted(evidence["words"].items()):
        z, syllables = e.get("zipf"), e.get("syllables")
        if not WORD.fullmatch(w) or w in excluded or not isinstance(z, (float,int)) or z < 2.5 or not isinstance(syllables,int) or not 1 <= syllables <= 3:
            continue
        lemma = wordnet.morphy(w,"v")
        if not lemma or not WORD.fullmatch(lemma) or lemma in excluded or tense(w,lemma) != "past":
            continue
        s = primary(lemma)
        if not s or primary(w) != s or s.lexname() not in CLASSES or flagged(w) or flagged(lemma):
            continue
        frames = sorted({f for l in s.lemmas() if l.name() == lemma for f in l.frame_ids()} & {8,9,10})
        if frames:
            rows.append({"word":w,"lemma":lemma,"sense":s.name(),"frames":frames,"zipf":z,"syllables":syllables})
    return rows

def main():
    evidence_path, roles_path, scene_path, output = sys.argv[1:]
    raw = Path(evidence_path).read_bytes()
    assert sha(raw) == EVIDENCE_SHA and wn.get_version() == "3.0"
    evidence = json.loads(raw)
    assert evidence["schema"] == "BFL-lexical-evidence/0"
    roles = json.loads(Path(roles_path).read_bytes())
    scene = json.loads(Path(scene_path).read_bytes())
    excluded = MODALS | EXCLUDED | set(roles["extraExclude"]) | set(scene["exclude"])
    rows = build(evidence, wn, excluded)
    assert rows
    Path(output).write_text(json.dumps({"schema":"BFL-transitive-opening-extension/1","evidenceSha256":EVIDENCE_SHA,"wordnetVersion":"3.0","rows":rows},sort_keys=True)+"\n")
    print("Screened finite transitive surfaces:",len(rows))
if __name__ == "__main__":
    main()
