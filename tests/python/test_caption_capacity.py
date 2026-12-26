import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from build_caption_capacity import descriptor_candidates
class Sense:
    def __init__(self,name,related=()):self.key,self.related=name,related
    def name(self):return self.key
    def similar_tos(self):return [Sense(w) for w in self.related]
class WN:
    def synsets(self,w,pos=None):
        return {"red":[Sense("red.a.01")],"crimson":[Sense("red.a.01")],
          "scarlet":[Sense("scarlet.s.01",["red.a.01"])],"odd":[Sense("odd.a.01"),Sense("red.a.01")],
          "blue":[Sense("blue.a.01",["other.a.01"])]}.get(w,[])
class CaptionTests(unittest.TestCase):
    def test_primary_and_one_hop_only(self):
        wn=WN();anchors={"red.a.01"}
        self.assertEqual(descriptor_candidates(wn,"crimson",anchors,False),("red.a.01","red.a.01","primary-synonym"))
        self.assertIsNone(descriptor_candidates(wn,"scarlet",anchors,False))
        self.assertEqual(descriptor_candidates(wn,"scarlet",anchors,True),("scarlet.s.01","red.a.01","primary-similar-to-anchor"))
        self.assertIsNone(descriptor_candidates(wn,"odd",anchors,True))
        self.assertIsNone(descriptor_candidates(wn,"blue",anchors,True))
if __name__=="__main__":unittest.main()
