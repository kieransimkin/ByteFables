"""Trusted-host handoff and paired audit for the frozen typed rewrite pilot.

No dispatch, automatic approval, runtime admission, or retry. Host callbacks
must independently establish review provenance and actual native receipts.
"""
from __future__ import annotations

from collections import Counter
from copy import deepcopy
import importlib.util
from pathlib import Path


def _load(name):
    path = Path(__file__).with_name(name + ".py")
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


_import = _load("import-potbot-typed-review-worksheet")
_packets = _load("potbot-typed-review-packets")
_bridge = _load("potbot-qualified-rewrites")
ARMS = _bridge.MODELS
FAILURES = ("unavailable", "not_admitted", "dispatch_failed", "incomplete", "invalid_terminal")


def need(ok, message):
    if not ok:
        raise ValueError(message)


class Cohort:
    """In-memory trusted host object, not a portable authorization token."""

    def __init__(self, export_raw, worksheet_raw, verify_independent_review):
        need(callable(verify_independent_review), "Independent review verifier required")
        imported = _import.import_worksheet(export_raw, worksheet_raw)
        frozen = _import._audit.load(export_raw)
        originals = {i["packet"]["family"]: i["packet"] for i in frozen["packets"]}
        self._sources = {}
        self._records = []
        self._export_sha = imported["exportSha256"]
        self._worksheet_sha = imported["worksheetSha256"]
        for row in imported["families"]:
            family = row["family"]
            packet = originals[family]
            record = {
                "family": family, "packetSha256": row["packetSha256"],
                "reviewSha256": row["reviewSha256"], "counts": row["counts"],
                "importStatus": row["status"], "status": row["status"],
                "sourceSha256": packet["sourceSha256"],
                "renderingsSha256": packet["renderingsSha256"],
            }
            if row["status"] == "awaiting_provenance_verification":
                try:
                    source = _packets.reviewed_source(
                        packet, row["review"], verify_independent_review)
                except ValueError:
                    record["status"] = "review_gate_failed"
                else:
                    self._sources[family] = source
                    record["status"] = "review_verified_by_host"
            self._records.append(record)

    def plan(self):
        """All original families retained; both arms planned for each verified source."""
        return {
            "schema": "BFL-potbot-matched-rewrite-plan/1",
            "exportSha256": self._export_sha, "worksheetSha256": self._worksheet_sha,
            "families": deepcopy(self._records),
            "arms": list(ARMS), "attemptsPerArm": 3,
            "plannedGroups": [{"family": f, "profileId": arm}
                              for f in self._sources for arm in ARMS],
            "liveAdmissionGranted": False,
        }

    def prepare_next(self, family, profile_id, observed_target, profile, state):
        need(family in self._sources and profile_id in ARMS, "Unverified family or unknown arm")
        return _bridge.prepare_next(profile_id, observed_target, self._sources[family], profile, state)

    def audit(self, observations, verify_native_receipts):
        """Replay both arms; preserve missing and failed groups in the denominator.

        observations maps (family, profile_id) to either an explicitly
        host-reported failure or the exact target/profile/completed state.
        verify_native_receipts is a trusted host verification callback, not a
        mock or catalogue-derived assertion. No error text or raw reviews exported.
        """
        need(callable(verify_native_receipts), "Native receipt verifier required")
        expected = {(f, a) for f in self._sources for a in ARMS}
        need(type(observations) is dict and set(observations) <= expected,
             "Unexpected family or profile observation")
        groups = []
        for family, source in self._sources.items():
            for arm in ARMS:
                row = {"family": family, "profileId": arm, "status": "not_observed",
                       "metrics": None}
                ident = (family, arm)
                if ident in observations:
                    obs = observations[ident]
                    need(type(obs) is dict, "Malformed observation")
                    if set(obs) == {"failure"}:
                        need(obs["failure"] in FAILURES, "Unknown host failure")
                        row.update(status="host_reported_failure", failure=obs["failure"])
                    else:
                        need(set(obs) == {"observed_target", "profile", "state"},
                             "Observation fields")
                        target, profile, state = (obs[k] for k in ("observed_target", "profile", "state"))
                        if verify_native_receipts(family, arm, target, profile, state) is not True:
                            row["status"] = "receipt_verification_failed"
                        else:
                            try:
                                report = _bridge.audit_completed(arm, target, source, profile, state)
                            except ValueError:
                                row["status"] = "replay_failed"
                            else:
                                need(report["profileId"] == arm and
                                     report["sourceSha256"] == source.source_sha256 and
                                     report["renderingsSha256"] == source.renderings_sha256,
                                     "Replay identity mismatch")
                                row.update(status="replayed", metrics=report)
                groups.append(row)
        paired = []
        for family in self._sources:
            pair = [r for r in groups if r["family"] == family]
            if all(r["status"] == "replayed" for r in pair):
                a, b = (r["metrics"] for r in pair)
                paired.append({"family": family, "bothPassed": a["passed"] and b["passed"],
                               "wordEditDeltaSecondMinusFirst": b["meanWordEdit"] - a["meanWordEdit"],
                               "stylePassDeltaSecondMinusFirst": b["stylePasses"] - a["stylePasses"]})
        arm_summary = {}
        for arm in ARMS:
            rows = [r for r in groups if r["profileId"] == arm]
            replayed = [r["metrics"] for r in rows if r["status"] == "replayed"]
            arm_summary[arm] = {
                "plannedGroups": len(rows), "replayedGroups": len(replayed),
                "passingGroups": sum(m["passed"] for m in replayed),
                "statusCounts": dict(sorted(Counter(r["status"] for r in rows).items())),
                "deterministicFeasibility": _bridge.profile_spec(arm)["deterministicFeasibility"],
            }
        return {
            "schema": "BFL-potbot-matched-rewrite-audit/1", "plan": self.plan(),
            "groups": groups, "armSummary": arm_summary, "pairedReplayed": paired,
            "plannedPairs": len(self._sources), "replayedPairs": len(paired),
            "humanMemorabilityMeasured": False, "independentOutputSemanticsMeasured": False,
            "liveAdmissionGranted": False,
        }
