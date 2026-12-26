import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from build_scene_compact import past_forms, build

class Lemma:
    def __init__(self,w):self.w=w
    def name(self):return self.w
    def frame_ids(self):return [2]
class Sense:
    def __init__(self,w,p):self.w,self.p=w,p
    def name(self):return self.w+"."+self.p+".01"
    def lexname(self):
        if self.p=="v":return "verb.motion"
        return "noun.animal" if self.w=="cat" else "noun.person" if self.w=="clerk" else "noun.artifact"
    def definition(self):return "fixture"
    def lemmas(self):return [Lemma(self.w)]
    def hypernym_paths(self):return [[Sense("worker","n"),self]] if self.w=="clerk" else [[self]]
class WN:
    def morphy(self,w,p):
        return ({"kettles":"kettle","cats":"cat","clerks":"clerk"}.get(w,w) if p=="n"
                else {"danced":"dance","crept":"creep","purred":"purr","juggled":"juggle","blacked":"black","cleaned":"clean"}.get(w,w))
    def synsets(self,w,pos=None):return [Sense(w,pos or "n")]
    def synset(self,name):
        w,p,_=name.split(".");return Sense(w,p)
class SceneTests(unittest.TestCase):
    def test_past_proposals(self):
        for lemma,form in [("dance","danced"),("hop","hopped"),("carry","carried"),("panic","panicked"),("creep","crept"),("fly","flew")]:
            self.assertIn(form,past_forms(lemma,{"crept":"creep","flew":"fly"}))
        self.assertEqual(past_forms("can",{}),set())
        self.assertNotIn("flying",past_forms("fly",{}))
    def test_ablation_and_role_specific_actors(self):
        ps=[]
        for tier in ("wide","familiar"):
            ps.append({"id":"corpus-absurd-valency-compact-agreement-"+tier+"-v3","syntax":"compact-v1","mode":"absurd","modifiers":["rusty"],
                "groups":[{"id":"things","actors":["kettles"],"actions":[{"id":"clean","verbs":["clean","cleaned"],"objects":["cups"],"objectMods":[]}],
                "imperatives":[{"id":"clean","verbs":["clean"],"objects":["cups"],"objectMods":[]}],"intransitive":["dance","creep","black"]}]})
        base={"schema":"BFL-corpus-packs/1","profiles":ps}
        words="kettles cats clerks rusty clean cleaned cups dance danced creep crept black blacked purr purred juggle juggled".split()
        evidence={"schema":"BFL-lexical-evidence/0","words":{w:{"zipf":4.,"syllables":1,"phones":["K AE T"],"sensory":None,"normWord":None} for w in words}}
        prior={"roleExclusions":{},"humanRoots":["worker.n.01"],"humanAllow":[]}
        policy={"schema":"BFL-scene-compact-policy/0","exclude":["black"],"invariantAnimals":[],"irregularPast":{"crept":"creep"},"classes":[
            {"anchors":["dance","creep"],"groups":["object"]},{"anchors":["purr"],"groups":["animal"]},{"anchors":["juggle"],"groups":["human"]}]}
        rows,table,stats,audit=build(base,evidence,prior,{"rejected":[]},policy,WN(),{w:[["K","AE1","T"]] for w in words},lambda w:4.)
        self.assertEqual(rows[0],ps[0]);self.assertEqual(rows[4],ps[1])
        self.assertIn("black",rows[1]["groups"][0]["intransitive"])
        self.assertIn("crept",rows[1]["groups"][0]["intransitive"])
        self.assertNotIn("blacked",rows[1]["groups"][0]["intransitive"])
        self.assertEqual(rows[2]["groups"][0]["intransitive"],["creep","crept","dance","danced"])
        self.assertEqual(rows[3]["shortClauses"],[{"id":"animal","actors":["cats"],"verbs":["purr","purred"]},{"id":"human","actors":["clerks"],"verbs":["juggle","juggled"]}])
        self.assertEqual(table,evidence["words"])
if __name__=="__main__":
    unittest.main()
