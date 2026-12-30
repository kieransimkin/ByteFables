"""Host handoff tests. All reviews and mocked runtime observations are synthetic."""
import csv
import importlib.util
import io
import os
from pathlib import Path
from unittest import TestCase, main
from unittest.mock import Mock, patch

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-matched-rewrite-harness.py"
spec = importlib.util.spec_from_file_location("harness", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


def worksheet(raw, accept=(), reject=()):
    _, rows = b._import._audit.audit(b._import._audit.load(raw))
    for row in rows:
        if row["family"] in accept or row["family"] in reject:
            row.update(decision="accept" if row["family"] in accept else "reject",
                       reason="fabricated", reviewer="test-only", reviewEvidence="test-only")
    out = io.StringIO(newline="")
    writer = csv.DictWriter(out, fieldnames=b._import._audit.FIELDS)
    writer.writeheader()
    writer.writerows(rows)
    return out.getvalue().encode()


class MatchedTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = Path(os.environ["BFL_TYPED_REVIEW_EXPORT"]).read_bytes()

    def cohort(self, verifier=None):
        return b.Cohort(self.raw, worksheet(self.raw, ("clockwork", "kite"), ("theatre",)),
                        verifier if verifier is not None else Mock(return_value=True))

    def test_blank_does_not_verify_or_plan(self):
        verify = Mock(return_value=True)
        c = b.Cohort(self.raw, worksheet(self.raw), verify)
        verify.assert_not_called()
        self.assertEqual(len(c.plan()["families"]), 12)
        self.assertEqual(c.plan()["plannedGroups"], [])
        self.assertEqual(c.audit({}, verify)["plannedPairs"], 0)

    def test_only_verified_families_get_both_arms(self):
        verify = Mock(side_effect=[True, False])
        c = self.cohort(verify)
        self.assertEqual(verify.call_count, 2)
        self.assertEqual([r["status"] for r in c.plan()["families"][:3]],
                         ["review_verified_by_host", "review_gate_failed", "blocked_reject"])
        self.assertEqual(c.plan()["plannedGroups"],
                         [{"family": "clockwork", "profileId": a} for a in b.ARMS])
        with self.assertRaises(ValueError):
            c.prepare_next("kite", b.ARMS[0], {}, None, None)
        with patch.object(b._bridge, "prepare_next", return_value=("test", "request")) as prepare:
            self.assertEqual(c.prepare_next("clockwork", b.ARMS[0], {}, None, None), ("test", "request"))
            self.assertEqual(prepare.call_args.args[2].source_sha256,
                             c.plan()["families"][0]["sourceSha256"])

    def test_failures_and_absence_stay_in_denominator(self):
        c = self.cohort()
        verify = Mock(return_value=False)
        obs = {("clockwork", b.ARMS[0]): {"failure": "unavailable"},
               ("clockwork", b.ARMS[1]): {"observed_target": {}, "profile": None, "state": None}}
        report = c.audit(obs, verify)
        self.assertEqual(report["plannedPairs"], 2)
        self.assertEqual(report["replayedPairs"], 0)
        self.assertEqual([r["status"] for r in report["groups"]],
                         ["host_reported_failure", "receipt_verification_failed",
                          "not_observed", "not_observed"])
        verify.assert_called_once()
        with self.assertRaises(ValueError):
            c.audit({("theatre", b.ARMS[0]): {"failure": "unavailable"}}, verify)

    def test_paired_metrics_keep_failed_quality_group(self):
        c = self.cohort()
        obs = {("clockwork", a): {"observed_target": {}, "profile": None, "state": None}
               for a in b.ARMS}
        def replay(arm, target, source, profile, state):
            second = arm == b.ARMS[1]
            return {"profileId": arm, "sourceSha256": source.source_sha256,
                    "renderingsSha256": source.renderings_sha256, "passed": second,
                    "meanWordEdit": .5 if second else .25, "stylePasses": 3 if second else 1}
        with patch.object(b._bridge, "audit_completed", side_effect=replay):
            report = c.audit(obs, Mock(return_value=True))
        self.assertEqual(report["plannedPairs"], 2)
        self.assertEqual(report["replayedPairs"], 1)
        self.assertEqual(report["pairedReplayed"], [{"family": "clockwork", "bothPassed": False,
                         "wordEditDeltaSecondMinusFirst": .25, "stylePassDeltaSecondMinusFirst": 2}])
        self.assertEqual(report["armSummary"][b.ARMS[0]]["passingGroups"], 0)
        self.assertEqual(report["armSummary"][b.ARMS[1]]["passingGroups"], 1)
        self.assertTrue(report["armSummary"][b.ARMS[1]]["deterministicFeasibility"])
        self.assertFalse(report["independentOutputSemanticsMeasured"])

    def test_replay_error_preserved(self):
        c = self.cohort()
        obs = {("clockwork", b.ARMS[0]): {"observed_target": {}, "profile": None, "state": None}}
        with patch.object(b._bridge, "audit_completed", side_effect=ValueError("test")):
            report = c.audit(obs, Mock(return_value=True))
        self.assertEqual(report["groups"][0]["status"], "replay_failed")
        self.assertIsNone(report["groups"][0]["metrics"])


if __name__ == "__main__":
    main()
