import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from build_pair_overlay import adjective_match
class Sense:
    def __init__(self,name,related=()):self.key,self.related=name,related
    def name(self):return self.key
    def similar_tos(self):return [Sense(w) for w in self.related]
class OverlayTests(unittest.TestCase):
    def test_sense_index_and_single_hop(self):
        anchors={"red.a.01"}
        self.assertIsNone(adjective_match([Sense("odd.a.01"),Sense("red.a.01")],anchors,False))
        self.assertEqual(adjective_match([Sense("odd.a.01"),Sense("red.a.01")],anchors,True)["senseIndex"],1)
        self.assertEqual(adjective_match([Sense("scarlet.s.01",["red.a.01"])],anchors,False)["method"],"one-hop-similar")
        self.assertIsNone(adjective_match([Sense("blue.a.01",["other.a.01"])],anchors,True))
if __name__=="__main__":unittest.main()
