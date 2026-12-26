"""Synthetic corpus fixtures for review-only expansion rules."""
import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "experiments" / "mnemonic"))
from expand_plurals import regular_plural, plural_candidates


class FakeSynset:
    def name(self):
        return "bookend.n.01"

    def lexname(self):
        return "noun.artifact"

    def hypernyms(self):
        return []

    def instance_hypernyms(self):
        return []

    def similar_tos(self):
        return []


class FakeWordNet:
    def morphy(self, word, pos):
        return {"bookend": "bookend", "bookends": "bookend", "dog": "dog", "dogs": "dog"}.get(word)

    def synsets(self, word, pos):
        return [FakeSynset()] if self.morphy(word, pos) else []


class ExpansionTests(unittest.TestCase):
    def test_rules(self):
        self.assertEqual(regular_plural("berry"), "berries")
        self.assertEqual(regular_plural("box"), "boxes")
        self.assertEqual(regular_plural("dog"), "dogs")
        self.assertIsNone(regular_plural("wolf"))
        self.assertIsNone(regular_plural("dogs"))

    def test_requires_morphology_and_pronunciation(self):
        rows = [{"role": "nouns", "word": w, "tags": [], "source": "large-v1/en-GB", "index": i}
                for i, w in enumerate(["bookend", "dog", "wolf", "unverified"])]
        stats, proposals = plural_candidates(rows, FakeWordNet(),
            {"bookends": [["B", "UH1", "K", "EH2", "N", "D", "Z"]]}, None, {})
        self.assertEqual(stats["proposals"], 1)
        self.assertEqual(stats["pronunciationMissing"], 1)
        self.assertEqual(stats["ruleExcluded"], 1)
        self.assertEqual(stats["baseNotVerified"], 1)
        self.assertEqual(proposals[0]["status"], "needs-review")
        self.assertEqual(proposals[0]["word"], "bookends")
        self.assertEqual(proposals[0]["maxSyllables"], 2)


if __name__ == "__main__":
    unittest.main()
