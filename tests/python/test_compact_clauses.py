import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from build_compact_clauses import third_person
class CompactMorphologyTests(unittest.TestCase):
    def test_conservative_regular_inflection(self):
        for base,third in [("dance","dances"),("carry","carries"),("play","plays"),("wash","washes"),("fix","fixes"),("polish","polishes")]:
            self.assertEqual(third_person(base),third)
        for base in ("be","have","can","do"):
            self.assertIsNone(third_person(base))
if __name__=="__main__":
    unittest.main()
