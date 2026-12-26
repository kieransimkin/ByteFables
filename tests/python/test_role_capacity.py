import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from build_role_capacity import plural_matches,frame_evidence,build

class Lemma:
    def __init__(self,w,fs):self.w,self.fs=w,fs
    def name(self):return self.w
    def frame_ids(self):return self.fs
class Sense:
    def __init__(self,w,p,frames=(2,),label="verb.motion",index=1,lemma=None):
        self.w,self.p,self.fs,self.label,self.i,self.lemma=w,p,frames,label,index,lemma or w
    def name(self):return self.w+"."+self.p+"."+str(self.i).zfill(2)
    def lexname(self):
        return self.label if self.p=="v" else {"cat":"noun.animal","clerk":"noun.person","water":"noun.substance"}.get(self.w,"noun.artifact")
    def definition(self):return "fixture"
    def lemmas(self):return [Lemma(self.lemma,self.fs)]
    def hypernym_paths(self):return [[Sense("worker","n"),self]] if self.w=="clerk" else [[self]]
class WN:
    def morphy(self,w,p):
        if p=="n":return {"kettles":"kettle","lamps":"lamp","cups":"cup","cats":"cat","clerks":"clerk"}.get(w,w)
        return {"danced":"dance","glowed":"glow","glows":"glow","shimmered":"shimmer","shimmers":"shimmer","skipped":"skip","cleaned":"clean"}.get(w,w)
    def synsets(self,w,pos=None):
        if pos=="v":
            if w=="skip":return [Sense(w,"v",(8,),index=1),Sense(w,"v",(2,),index=2)]
            if w=="wrong":return [Sense(w,"v",(2,),lemma="other")]
            if w in ("glow","shimmer"):return [Sense(w,"v",(1,))]
            if w=="dance":return [Sense(w,"v",(2,))]
            return []
        return [Sense(w,pos or "n")]
    def synset(self,name):
        w,p,_=name.split(".");return Sense(w,p)

class RoleCapacityTests(unittest.TestCase):
    def test_plural_and_frame_rules(self):
        self.assertTrue(plural_matches("buses","bus",{},set()))
        self.assertTrue(plural_matches("mice","mouse",{"mice":"mouse"},set()))
        self.assertTrue(plural_matches("deer","deer",{},{"deer"}))
        self.assertFalse(plural_matches("water","water",{},set()))
        self.assertFalse(plural_matches("children","child",{},set()))
        wn=WN()
        self.assertIsNone(frame_evidence(wn,"skip",["verb.motion"],[2],True))
        self.assertEqual(frame_evidence(wn,"skip",["verb.motion"],[2],False)["senseIndex"],1)
        self.assertIsNone(frame_evidence(wn,"wrong",["verb.motion"],[2],False))
        self.assertIsNone(frame_evidence(wn,"glow",["verb.motion"],[2],False))
    def test_additive_roles_senses_and_singular_agreement(self):
        ps=[]
        for tier in ("wide","familiar"):
            ps.append({"id":"corpus-absurd-valency-compact-past-"+tier+"-v4","syntax":"compact-v1","mode":"absurd","modifiers":["rusty"],
                "groups":[{"id":"things","actors":["kettles"],"actions":[{"id":"clean","verbs":["clean","cleaned"],"objects":["cups"],"objectMods":[]}],
                "imperatives":[{"id":"clean","verbs":["clean"],"objects":["cups"],"objectMods":[]}],"intransitive":["dance","danced"]}]})
        words="kettles lamps cats clerks water rusty clean cleaned cups dance danced glow glowed glows shimmer shimmered shimmers skip skipped".split()
        evidence={"schema":"BFL-lexical-evidence/0","words":{w:{"zipf":4.,"syllables":1,"phones":["K AE T"],"sensory":None,"normWord":None} for w in words}}
        policy={"schema":"BFL-role-capacity-policy/0","extraExclude":[],"pluralIrregular":{},"nounClasses":{"object":["noun.artifact"],"animal":["noun.animal"],"human":["noun.person"]},
          "verbClasses":{g:["verb.motion"] for g in ("object","animal","human")},"massGroups":[{"id":"material","subjects":["water"],"classes":["physical"]}]}
        scene={"schema":"BFL-scene-compact-policy/0","exclude":[],"invariantAnimals":[],"irregularPast":{},"classes":[{"id":"physical","anchors":["glow","shimmer","dance"]}]}
        prior={"roleExclusions":{},"humanRoots":["worker.n.01"],"humanAllow":[]}
        rows,table,stats,audit=build({"schema":"BFL-corpus-packs/1","profiles":ps},evidence,prior,{"rejected":[]},scene,policy,WN(),{w:[["K","AE1","T"]] for w in words},lambda w:4.)
        self.assertEqual(rows[0],ps[0])
        self.assertEqual(rows[1]["shortClauses"][0]["actors"],["cups","lamps"])
        self.assertNotIn("skip",rows[1]["shortClauses"][0]["verbs"])
        self.assertIn("skip",rows[2]["groups"][0]["intransitive"])
        self.assertNotIn("glow",rows[2]["shortClauses"][1]["verbs"])
        self.assertEqual(rows[3]["shortClauses"][-1],{"id":"material","actors":["water"],"verbs":["glowed","glows","shimmered","shimmers"]})
        self.assertTrue(any(r["method"]=="non-primary-frame" and r["word"]=="skip" for r in audit))
        self.assertEqual(table,evidence["words"])

if __name__=="__main__":unittest.main()
