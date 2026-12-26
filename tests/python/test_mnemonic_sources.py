import sys
from pathlib import Path
import unittest
import tempfile
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "experiments" / "mnemonic"))
from source_research import phonetic, load_norms, ranked_queues

class SourceTests(unittest.TestCase):
    def test_phone_variants(self):
        result = phonetic({"word": [["W", "ER1", "D"], ["W", "ER0", "D"]]}, "word")
        self.assertEqual(result["maxSyllables"], 1)
        self.assertEqual(result["phoneKeys"], ["W ER D"])
        self.assertIsNone(phonetic({}, "word"))

    def test_norms_require_correct_columns_and_scale(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "norms.csv"
            p.write_text("Word,Visual.mean,Haptic.mean,Auditory.mean,Max_strength.perceptual\nCat,4.2,3.5,2.1,4.2\n", encoding="utf-8")
            norms, meta = load_norms(p)
            self.assertEqual(norms["cat"]["visual"], 4.2)
            self.assertEqual(meta["singleWordEntries"], 1)
            with self.assertRaisesRegex(ValueError, "checksum"):
                load_norms(p, "bad")
            p.write_text("Word,Visual.mean,Haptic.mean,Auditory.mean,Max_strength.perceptual\nCat,9,3.5,2.1,9\n")
            with self.assertRaisesRegex(ValueError, "scale"):
                load_norms(p)

    def test_queues_prioritize_evidence_without_approval(self):
        common = {"role": "nouns", "ruleTags": ["absurd:actor"], "suggestions": [], "maxSyllables": 2, "senseCount": 1, "sensory": None, "status": "needs-review"}
        ps = [{**common, "word": "lamps", "zipf": 4.0}, {**common, "word": "globes", "zipf": 3.0}]
        self.assertEqual([x["word"] for x in ranked_queues(ps)["absurd:actor"]], ["lamps", "globes"])
        self.assertTrue(all(p["status"] == "needs-review" for p in ps))

if __name__ == "__main__":
    unittest.main()
