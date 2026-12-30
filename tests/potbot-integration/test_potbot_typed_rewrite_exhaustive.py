"""Exhaustive structural comparison against actual pinned upstream feasibility code."""
from collections import namedtuple
import importlib.util
import os
from pathlib import Path
import unittest

from potbot.models.controlled_selector import TypedRewriteFrame, RewritePlan, _word_edit
from potbot.models.selector_native_grammar import _viable_triples

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-typed-rewrite-exhaustive.py"
spec = importlib.util.spec_from_file_location("baseline", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

# Diagnostic view for pure upstream enumeration, not a reviewed source.
DiagnosticSource = namedtuple("DiagnosticSource", "frame text")


class ExhaustiveTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = Path(os.environ["BFL_TYPED_REVIEW_EXPORT"]).read_bytes()
        cls.data = b._audit.load(cls.raw)
        cls.report = b.evaluate(cls.raw)

    def test_frozen_counts_and_distinct_triples(self):
        r = self.report
        self.assertEqual((r["familyCount"], r["orderedTriples"], r["passingTriples"]),
                         (12, 6750, 2934))
        self.assertEqual(r["optimalThreeStyleFamilies"], 12)
        self.assertEqual(r["firstFeasiblePassingFamilies"], 12)
        self.assertAlmostEqual(r["familyUniformUnconstrainedPassProbability"], .4334776334776335)
        for row in r["families"]:
            triples = [tuple(t["indices"]) for t in row["triples"]]
            self.assertEqual(len(set(triples)), len(triples))
            self.assertTrue(all(len(set(t)) == 3 for t in triples))
            self.assertEqual(row["uniformViablePassProbability"], 1.0)

    def test_exact_upstream_feasible_sets_and_edit_scores(self):
        for item, row in zip(self.data["packets"], self.report["families"]):
            p = item["packet"]
            frame = TypedRewriteFrame(**p["frame"])
            diagnostic = DiagnosticSource(frame, p["source"])
            upstream = set(_viable_triples(diagnostic))
            plans = [RewritePlan(**plan) for plan in row["noncanonicalPlans"]]
            ours = {tuple(plans[i] for i in t["indices"])
                    for t in row["triples"] if t["passed"]}
            self.assertEqual(ours, upstream, p["family"])
            renderings = [r for r in p["renderings"] if not r["canonical"]]
            self.assertEqual(row["wordEdits"], [_word_edit(p["source"], r["text"]) for r in renderings])

    def test_selection_and_probability_bounds(self):
        for row in self.report["families"]:
            best = row["styleThenEditOptimal"]
            self.assertTrue(best["passed"])
            self.assertEqual(best, max((t for t in row["triples"] if t["passed"]),
                key=lambda t: (t["stylePasses"], t["meanWordEdit"], tuple(-i for i in t["indices"]))))
            self.assertLessEqual(row["uniformViableExpectedWordEdit"],
                                 max(t["meanWordEdit"] for t in row["triples"] if t["passed"]) + 1e-12)
            self.assertGreaterEqual(row["uniformViableExpectedStylePasses"], 2)
            self.assertLessEqual(row["uniformViableExpectedStylePasses"], 3)

    def test_no_semantic_or_native_claims_and_frozen_input(self):
        self.assertFalse(self.report["semanticReviewPerformed"])
        self.assertFalse(self.report["nativeInferencePerformed"])
        self.assertFalse(self.report["humanMemorabilityMeasured"])
        self.assertEqual(self.report["admittedSources"], 0)
        with self.assertRaises(ValueError):
            b.evaluate(self.raw + b" ")


if __name__ == "__main__":
    unittest.main()
