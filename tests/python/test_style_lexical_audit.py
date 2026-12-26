import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from audit_style_lexicon import reasons

class Sense:
    def __init__(self,names,instance=False,definition="fixture"):
        self.names,self.instance,self.text=names,instance,definition
    def instance_hypernyms(self):return [object()] if self.instance else []
    def definition(self):return self.text
    def lemma_names(self):return self.names
class WN:
    def synsets(self,w,pos=None):
        ss={"dover":[Sense(["Dover"],True)],"nmr":[Sense(["NMR"])],"lamp":[Sense(["lamp"])],
            "flagged":[Sense(["flagged"],False,"derogatory term")],"rose":[Sense(["rose","Rose"])]}
        return ss.get(w,[]) if pos in (None,"n") else []
    def morphy(self,w,pos):return w

class AuditTests(unittest.TestCase):
    def test_flags_and_common_homograph(self):
        wn=WN()
        self.assertEqual(reasons("lamp",wn,set()),[])
        self.assertEqual(reasons("rose",wn,set()),[])
        self.assertEqual(reasons("dover",wn,set()),["capitalised-only-matching-lemmas","primary-noun-instance"])
        self.assertEqual(reasons("nmr",wn,set()),["capitalised-only-matching-lemmas"])
        self.assertEqual(reasons("flagged",wn,set()),["dictionary-disparagement-flag"])
        self.assertEqual(reasons("lamp",wn,{"lamp"}),["editorial-exclusion"])
        self.assertEqual(reasons("unknown",wn,set()),["no-wordnet-sense"])
if __name__=="__main__":unittest.main()
