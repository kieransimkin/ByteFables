"""Exercise capacity-expansion rules on controlled lexical fixtures."""
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from expand_valency_capacity import build

class Lemma:
    def __init__(self,word):
        self.word=word
    def name(self):
        return self.word
    def frame_ids(self):
        return [8,9,11]

class Sense:
    def __init__(self,word,pos):
        self.word,self.pos=word,pos
    def name(self):
        return self.word+"."+self.pos+".01"
    def lexname(self):
        return "noun.artifact" if self.pos=="n" else "verb.contact"
    def definition(self):
        return "derogatory term" if self.word=="slur" else "fixture"
    def hypernym_paths(self):
        return [[self]]
    def lemmas(self):
        return [Lemma(self.word)]

class WordNet:
    def morphy(self,word,pos):
        if pos=="n":
            return word[:-1] if word.endswith("s") else word
        if pos=="v":
            return {"advised":"advise","cleaned":"clean","checked":"check"}.get(word,word)
        return word
    def synsets(self,word,pos=None):
        return [Sense(word,pos or "n")]
    def synset(self,name):
        w,p,_=name.split(".")
        return Sense(w,p)

def evidence(words):
    return {"schema":"BFL-lexical-evidence/0","words":{w:{"zipf":4.,"syllables":2,"phones":["K AE T"],"sensory":None,"normWord":None} for w in words}}
class CapacityExpansionTests(unittest.TestCase):
    def test_original_profiles_preserved_and_new_actions_conditioned(self):
        profiles=[]
        for tier in ["wide","familiar"]:
            profiles.append({"id":"corpus-absurd-valency-"+tier+"-v1","mode":"absurd","modifiers":["rusty"],
                "groups":[{"id":"personification","actors":["kettles"],"actions":[{"id":"social","verbs":["advised"],"objects":["clerks"],"objectMods":[]}]}]})
        base={"schema":"BFL-corpus-packs/1","provenance":{"evidenceSha256":"fixture"},"profiles":profiles}
        all_words="kettles clerks advised advise rusty chairs tables lamps cleaned clean slurs".split()
        ev=evidence(all_words)
        physical={"schema":"BFL-physical-valency-policy/0","rules":[{"id":"clean","verbs":["cleaned"],"roots":[],"allow":["chairs","tables"],"mods":["rusty"]}]}
        source={"evidenceDigest":"fixture","review":{"rejected":[{"tag":"absurd:actor","word":"lamps"}]}}
        prior={"roleExclusions":{}}
        rows,table,stats,audit=build(base,ev,source,prior,physical,WordNet(),{w:[["K","AE1","T"]] for w in all_words},lambda w:4.)
        self.assertEqual(rows[:2],profiles)
        self.assertEqual(len(rows),6)
        for p in rows[2:]:
            social=p["groups"][0]["actions"][0]
            self.assertEqual(social["verbs"],["advise","advised"])
            if "physical" in p["id"]:
                self.assertEqual(p["groups"][0]["actions"][1]["objects"],["chairs","tables"])
                self.assertEqual(p["groups"][0]["actions"][1]["verbs"],["clean","cleaned"])
                self.assertNotIn("lamps",p["groups"][0]["actors"])
                self.assertNotIn("slurs",p["groups"][0]["actors"])
        self.assertEqual(ev["words"],table)

if __name__=="__main__":
    unittest.main()
