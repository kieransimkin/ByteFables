import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from score_style_blocks import context_lifts
class Model:
    def score(self,texts,*,target_only):
        assert target_only
        return [[{"logprob":-6. if s.startswith("The ") else -2.,"pieces":2}] for s in texts]
class ContextTests(unittest.TestCase):
    def test_control_deduplication_and_per_piece_lift(self):
        self.assertEqual(context_lifts(Model(),["Garden lamps.","Garden lamps.","Copper lamps."]),{"Copper lamps.":2.,"Garden lamps.":2.})
    def test_target_piece_mismatch_rejected(self):
        class Broken:
            def score(self,texts,*,target_only):
                return [[{"logprob":-2.,"pieces":1 if s.startswith("The ") else 2}] for s in texts]
        with self.assertRaisesRegex(ValueError,"subtoken"):context_lifts(Broken(),["Garden lamps."])
if __name__=="__main__":unittest.main()
