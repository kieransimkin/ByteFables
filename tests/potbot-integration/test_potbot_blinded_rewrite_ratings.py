"""Fabricated ratings test contracts only; no independent human observations."""
import copy
import importlib.util
import os
from pathlib import Path
from unittest import TestCase, main
from unittest.mock import Mock

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-blinded-rewrite-ratings.py"
spec = importlib.util.spec_from_file_location("blind_ratings", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class RatingsTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = Path(os.environ["BFL_TYPED_REVIEW_EXPORT"]).read_bytes()

    def test_full_blind_pool_and_independent_order(self):
        p, m = b.make_panel(self.raw, b"a" * 32)
        q, n = b.make_panel(self.raw, b"b" * 32)
        self.assertEqual(len(m), 102)
        self.assertEqual(len(p["items"]), 102)
        self.assertFalse(set(m) & set(n))
        self.assertEqual({r["candidate"] for r in p["items"]}, {r["candidate"] for r in q["items"]})
        self.assertTrue(all(set(r) == {"itemId", "source", "candidate", "naturalness",
                                      "clarity", "semantics"} for r in p["items"]))
        self.assertEqual(b.make_panel(self.raw, b"a" * 32), (p, m))

    def test_reject_mutations_and_unverified_provenance(self):
        key = b"a" * 32
        p, _ = b.make_panel(self.raw, key)
        for field, value in (("naturalness", True), ("clarity", 6), ("candidate", "modified"),
                             ("semantics", "maybe"), ("itemId", "unknown")):
            q = copy.deepcopy(p)
            q["items"][0][field] = value
            with self.assertRaises(ValueError):
                b.read_panel(self.raw, key, q, Mock(return_value=True))
        for rows in (p["items"][:-1], [p["items"][0]] * 102):
            with self.assertRaises(ValueError):
                b.read_panel(self.raw, key, {**p, "items": rows}, Mock(return_value=True))
        with self.assertRaises(ValueError):
            b.read_panel(self.raw, key, p, Mock(return_value=False))

    def test_missing_ratings_and_exact_item_binding(self):
        key = b"a" * 32
        p, m = b.make_panel(self.raw, key)
        row = p["items"][0]
        row.update(naturalness=4, semantics="uncertain")
        result = b.read_panel(self.raw, key, p, Mock(return_value=True))
        binding = m[row["itemId"]]
        self.assertEqual(result[(binding["sourceSha256"], binding["planSha256"])],
                         {"naturalness": 4, "clarity": None, "semantics": "uncertain"})
        self.assertEqual(sum(r["clarity"] is None for r in result.values()), 102)

    def test_matched_selection_join_preserves_failures_and_missingness(self):
        base = b._baseline.evaluate(self.raw)
        f = base["families"][0]
        family = {"family": f["family"], "sourceSha256": f["sourceSha256"],
                  "packetSha256": f["packetSha256"], "status": "review_verified_by_host"}
        plans = [b._audit.digest(f["noncanonicalPlans"][i])
                 for i in f["firstFeasible"]["indices"]]
        native = {"plan": {"exportSha256": base["exportSha256"], "families": [family]},
                  "plannedPairs": 1, "groups": [
                      {"family": f["family"], "profileId": b.ARMS[0], "status": "replayed",
                       "metrics": {"selectedPlanSha256": plans}},
                      {"family": f["family"], "profileId": b.ARMS[1], "status": "not_observed",
                       "metrics": None}]}
        cohort = Mock()
        cohort.audit.return_value = native
        panels = []
        for key in (b"a" * 32, b"b" * 32):
            p, _ = b.make_panel(self.raw, key)
            for row in p["items"]:
                row.update(naturalness=4, semantics="equivalent")
            panels.append((key, p, Mock(return_value=True)))
        report = b.compare(cohort, {}, Mock(), self.raw, panels)
        self.assertEqual(len(report["groups"]), 4)
        self.assertEqual(report["groups"][0]["ratings"], report["groups"][2]["ratings"])
        self.assertEqual(report["groups"][0]["ratings"]["clarity"]["None"], 6)
        self.assertIsNone(report["groups"][1]["ratings"])
        self.assertTrue(report["groups"][0]["allSixSemanticEquivalent"])
        self.assertFalse(report["humanMemorabilityMeasured"])
        analysis = report["pairedAnalysis"]
        self.assertEqual(len(analysis["pairs"]), 6)
        extra = report["exploratoryHeldoutBigram"]
        self.assertEqual(len(extra["pairs"]), 4)
        self.assertTrue(all(p["second"] == "heldout-bigram" for p in extra["pairs"]))
        self.assertEqual(analysis["reviewerAgreement"]["naturalness"]["exactAgreement"], 1)
        self.assertIsNone(analysis["reviewerAgreement"]["naturalness"]["kappa"])
        pair = next(p for p in analysis["pairs"] if p["first"] == b.ARMS[0] and p["second"] == "first-feasible")
        self.assertEqual(pair["sharedOutputsHistogram"]["3"], 1)
        self.assertEqual(pair["metrics"]["clarity"]["exactFamilyMeanDelta"], 0)
        native["groups"][0]["metrics"]["selectedPlanSha256"] = ["bad"] * 3
        with self.assertRaises(ValueError):
            b.compare(cohort, {}, Mock(), self.raw, panels)


if __name__ == "__main__":
    main()
