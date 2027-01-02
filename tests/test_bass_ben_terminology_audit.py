import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "experiments" / "mnemonic"))
from audit_bass_ben_terminology import audit


ROOT = Path(__file__).resolve().parents[1]
CORPUS = json.loads((ROOT / "experiments/mnemonic/bass-ben-terminology-v1.json").read_text())
ALIAS_PACK = json.loads((ROOT / "experiments/mnemonic/bass-ben-alias-pronunciations-v1.json").read_text())


class Sense:
    def __init__(self, name):
        self._name = name

    def name(self):
        return self._name


class FakeWordNet:
    def __init__(self):
        self.data = {
            "bass": [Sense("bass.n.01"), Sense("bass.n.02")],
            "liquid": [Sense("liquid.n.01"), Sense("liquid.a.01")],
            "candy": [Sense("candy.n.01")],
            "rave": [Sense("rave.n.01")],
            "break": [Sense("break.n.01")],
        }

    def synsets(self, token):
        return self.data.get(token, [])

    def morphy(self, token, pos):
        return token if self.data.get(token) else None

    def get_version(self):
        return "3.0"


class TerminologyAuditTests(unittest.TestCase):
    def setUp(self):
        self.evidence = {
            "schema": "BFL-lexical-evidence/0",
            "words": {
                "bass": {"zipf": 4.2, "syllables": 1, "phones": ["B AE1 S"]},
                "liquid": {"zipf": 3.8, "syllables": 2, "phones": ["L IH1 K W IH0 D"]},
                "candy": {"zipf": 3.6, "syllables": 2, "phones": ["K AE1 N D IY0"]},
                "rave": {"zipf": 3.4, "syllables": 1, "phones": ["R EY1 V"]},
                "break": {"zipf": 4.0, "syllables": 1, "phones": ["B R EY1 K"]},
            },
        }
        self.report = audit(CORPUS, self.evidence, FakeWordNet(), alias_pack=ALIAS_PACK)
        self.by_id = {row["id"]: row for row in self.report["terms"]}

    def test_single_word_is_only_a_candidate_for_semantic_review(self):
        row = self.by_id["bass-sub"]
        self.assertEqual(row["status"], "compound-concept-pending")
        bass = row["tokens"][0]
        self.assertEqual(bass["status"], "evidence-complete-pending-context")
        self.assertEqual(bass["wordnetSenseCount"], 2)
        self.assertTrue(row["semanticAndContextualReviewRequired"])

        rave = self.by_id["rave"]
        self.assertEqual(rave["status"], "single-token-candidate-pending-semantic-review")

    def test_compounds_and_domain_labels_are_not_promoted_to_single_words(self):
        amen = self.by_id["amen-break"]
        self.assertEqual(amen["status"], "compound-concept-pending")
        self.assertEqual([x["token"] for x in amen["tokens"]], ["amen", "break"])
        four = self.by_id["four-to-the-floor"]
        self.assertEqual(four["status"], "compound-concept-pending")
        four_token = next(x for x in four["tokens"] if x["token"] == "4×4")
        self.assertEqual(four_token["status"], "domain-label-or-symbol")

    def test_owner_pronunciations_are_carried_per_token(self):
        wob = self.by_id["wob-wub"]
        cue = next(x for x in wob["tokens"] if x["token"] == "wob")
        self.assertEqual(cue["ownerPronunciationCue"], "Pronounced as spelled.")
        self.assertEqual(cue["ownerPronunciationPack"]["primary"], ["W AA B"])
        kandi = self.by_id["kandi"]
        self.assertEqual(kandi["tokens"][0]["ownerPronunciationCue"], "Pronounced like candy.")
        self.assertEqual(kandi["tokens"][0]["ownerPronunciationPack"]["primary"], ["K AE N D IY"])

    def test_no_lexical_result_bypasses_contextual_review(self):
        self.assertEqual(self.report["summary"]["terms"], len(CORPUS["terminology"]))
        self.assertTrue(all(x["semanticAndContextualReviewRequired"] for x in self.report["terms"]))
        self.assertTrue(any(x["status"] == "not-ready" for x in self.report["terms"]))
        self.assertTrue(any(x["status"] == "compound-concept-pending" for x in self.report["terms"]))
        self.assertNotEqual(self.by_id["rave"]["status"], "admitted")
        self.assertIn("No term is admitted", " ".join(self.report["limitations"]))


if __name__ == "__main__":
    unittest.main()
