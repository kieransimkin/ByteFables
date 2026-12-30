"""Integration tests against real pinned upstream renderer, no native inference."""
import importlib.util
from copy import deepcopy
from pathlib import Path
from unittest import TestCase, main
from unittest.mock import Mock

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-typed-review-packets.py"
spec = importlib.util.spec_from_file_location("packets", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

def accepted(p):
    # Synthetic unit-test fixture only, not a real semantic review.
    review = b.blank_review(p)
    review.update(reviewer="test-only", reviewEvidence="test-only")
    for row in review["decisions"]:
        row.update(decision="accept", reason="test-only")
    return review

class PacketTests(TestCase):
    def test_cohort_coverage_and_determinism(self):
        ps = b.packets()
        self.assertEqual(ps, b.packets())
        self.assertEqual(len(ps), 12)
        self.assertEqual(len({p["frame"]["action"] for p in ps}), 12)
        self.assertEqual(sum(len(p["renderings"]) for p in ps), 114)
        for p in ps:
            self.assertEqual(sum(r["canonical"] for r in p["renderings"]), 1)
            self.assertEqual(len({r["text"] for r in p["renderings"]}), len(p["renderings"]))
            self.assertTrue(all(r["decision"] is None for r in b.blank_review(p)["decisions"]))

    def test_requires_complete_review_and_external_verification(self):
        p = b.packets()[0]
        verifier = Mock(return_value=True)
        with self.assertRaises(ValueError):
            b.reviewed_source(p, b.blank_review(p), verifier)
        verifier.assert_not_called()
        r = accepted(p)
        for result in (False, None, 1):
            with self.assertRaises(ValueError):
                b.reviewed_source(p, r, lambda *_: result)
        s = b.reviewed_source(p, r, verifier)
        verifier.assert_called_once_with(p, r)
        self.assertEqual(s.source_sha256, p["sourceSha256"])
        self.assertEqual(s.renderings_sha256, p["renderingsSha256"])
        self.assertEqual(s.text, p["source"])

    def test_rejects_missing_rejected_or_reordered_rendering(self):
        p = b.packets()[0]
        r = accepted(p)
        verifier = Mock(return_value=True)
        for decision in (None, "reject", "uncertain"):
            bad = deepcopy(r)
            bad["decisions"][0]["decision"] = decision
            with self.assertRaises(ValueError):
                b.reviewed_source(p, bad, verifier)
        for ds in (r["decisions"][:-1], list(reversed(r["decisions"])),
                   [r["decisions"][0]] * len(r["decisions"])):
            with self.assertRaises(ValueError):
                b.reviewed_source(p, {**r, "decisions": ds}, verifier)
        verifier.assert_not_called()

    def test_rejects_tampering_and_cross_family_reuse(self):
        p, q = b.packets()[:2]
        r = accepted(p)
        verifier = Mock(return_value=True)
        bad = deepcopy(p)
        bad["renderings"][0]["text"] += " Changed."
        for packet, review in ((bad, r), (q, r), (p, {**r, "reviewer": ""})):
            with self.assertRaises(ValueError):
                b.reviewed_source(packet, review, verifier)
        verifier.assert_not_called()

if __name__ == "__main__":
    main()
