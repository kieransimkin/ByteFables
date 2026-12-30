"""Offline ByteFables bridge to Potbot's exact qualified rewrite selectors.

Requires the official Potbot installation and trusted host-provided objects.
Never sends a request, selects a provider, loads a model or processes secrets.
The upstream typed source review and host observation must be independently
established; this code does not authenticate either assertion.
"""
from __future__ import annotations

import json
from dataclasses import asdict
from pathlib import Path
from typing import Any

LEDGER = Path(__file__).resolve().parents[2] / "docs/research-paper/potbot-rewrite-qualification-snapshot-v1.json"
MODELS = ("qwen3-4b-stateful", "qwen35-9b-feasibility")

def require(ok: bool, message: str) -> None:
    if not ok:
        raise ValueError(message)

def snapshot() -> dict:
    data = json.loads(LEDGER.read_text(encoding="utf-8"))
    require(data["schema"] == "BFL-potbot-rewrite-qualification-snapshot/1", "Snapshot schema")
    require(tuple(x["id"] for x in data["profiles"]) == MODELS, "Profile coverage")
    for row in data["profiles"]:
        require(row["difficulty"] == "standard" and row["qualificationStatus"] == "offline_qualified", "Exact offline scope")
        require(row["caseCount"] == row["passed"] == 110 and row["wilsonLower95"] >= row["target"] == .95, "Group qualification")
        require(row["attempts"] == row["safeAttempts"] == row["uniqueNoncopies"] == 330, "Attempt coverage")
    return data

def profile_spec(profile_id: str) -> dict:
    require(profile_id in MODELS, "Unknown or unqualified rewrite profile")
    return next(x for x in snapshot()["profiles"] if x["id"] == profile_id)

def check_catalogue(spec: dict, row: dict, quality: dict | None) -> None:
    # Match the installed creator-verified row to the committed ByteFables
    # snapshot. A newer or altered row must be reviewed and pinned separately.
    require(isinstance(quality, dict), "No exact creator quality eligibility")
    require(row["model"] == spec["model"] and row["role"] == spec["role"]
            and row["specialization"] == spec["scope"] and row["difficulty"] == spec["difficulty"]
            and row["artifact"] == spec["artifact"], "Qualified identity drift")
    require(row["qualification_status"] == spec["qualificationStatus"]
            and row["evidence_sha256"] == spec["evidenceSha256"] and row["suite_sha256"] == spec["suiteSha256"]
            and row["case_count"] == spec["caseCount"] and row["passed"] == spec["passed"]
            and row["wilson_lower_95"] == spec["wilsonLower95"] and row["target"] == spec["target"], "Qualified evidence drift")
    require(quality.get("quality_eligible") is True and quality.get("scope") == spec["scope"]
            and quality.get("difficulty") == "standard" and quality.get("evidence_sha256") == spec["evidenceSha256"]
            and quality.get("case_count") == quality.get("passed") == 110, "Quality receipt mismatch")
    require(all(quality.get(k) is False for k in ("availability_checked", "live_admission_granted",
            "external_action_authority_granted")), "Quality is not authority")
    if spec["deterministicFeasibility"]:
        require(quality.get("quality_guaranteed_by_deterministic_constraints") is True
                and quality.get("standalone_model_style_or_edit_qualified") is False, "Composite scope mismatch")

def _official_api(profile_id: str):
    if profile_id == MODELS[0]:
        from potbot.evaluation.cloud_stateful_creator_catalogue import (
            load_bundled_cloud_stateful_quality, exact_cloud_stateful_quality)
        return load_bundled_cloud_stateful_quality, exact_cloud_stateful_quality
    if profile_id == MODELS[1]:
        from potbot.evaluation.feasibility_creator_catalogue import (
            load_bundled_feasibility_quality, exact_feasibility_quality)
        return load_bundled_feasibility_quality, exact_feasibility_quality
    raise ValueError("Unknown or unqualified rewrite profile")

def qualified_profile(profile_id: str, observed_target: dict) -> dict:
    """Validate exact official package evidence; no alias-only matching.

    observed_target must come from independently verified actual host runtime
    observation, not be synthesized from this snapshot or the catalogue.
    The caller remains responsible for that observation and live admission.
    """
    spec = profile_spec(profile_id)
    load, exact = _official_api(profile_id)
    bundled = load()
    require(bundled is not None, "Creator evidence missing from installed Potbot")
    _, row = bundled
    require(observed_target == row["runtime"]["target"], "Observed runtime is not exact qualified target")
    quality = exact(observed_target, scope=spec["scope"], difficulty="standard")
    check_catalogue(spec, row, quality)
    return {"profile": spec, "quality": quality, "availability_checked": False,
            "live_admission_granted": False, "external_action_authority_granted": False}

def _verify_request_binding(spec: dict, profile: Any, observed_target: dict) -> None:
    from potbot.domain.serialization import content_hash
    from potbot.models.selector_native_grammar import GrammarSelectorProfile
    require(type(profile) is GrammarSelectorProfile, "Native whole-plan profile required")
    require(profile.native_effective_profile_sha256 == spec["profileSha256"]
            and profile.framing == spec["framing"] and profile.presentation == spec["presentation"],
            "Exact native effective profile, framing and presentation required")
    template = (observed_target["effective_profile"]["native_template_sha256"] if spec["deterministicFeasibility"]
                else content_hash(observed_target["wire_template"]))
    require(profile.base.template_sha256 == template, "Native request template mismatch")

def _bound(profile_id: str, observed_target: dict, source: Any, profile: Any) -> dict:
    from potbot.models.controlled_selector import ReviewedRewriteSource
    result = qualified_profile(profile_id, observed_target)
    require(type(source) is ReviewedRewriteSource, "Independently reviewed typed rewrite source required")
    # ReviewedRewriteSource checks complete frame/rendering-set commitments.
    # It does not certify the reviewer; only trusted public synthetic inputs
    # with independently established review are eligible for this research path.
    _verify_request_binding(result["profile"], profile, observed_target)
    return result

def prepare_next(profile_id: str, observed_target: dict, source: Any, profile: Any, state: Any):
    """Return the exact upstream next request, without dispatch or admission."""
    from potbot.models.selector_native_grammar import build_grammar_request
    eligibility = _bound(profile_id, observed_target, source, profile)
    return eligibility, build_grammar_request(source, profile, state)

def audit_completed(profile_id: str, observed_target: dict, source: Any, profile: Any, state: Any) -> dict:
    """Replay an upstream receipt-bound group; export no raw text or secrets.

    The host must verify actual owner/socket/token receipts, review provenance,
    and public fixture custody before constructing these objects. This is not
    an adapter for arbitrary text, the historical blinded-review bank, or
    the narrative relation parser. No retry, fallback or semantic approval.
    """
    from potbot.domain.serialization import content_hash
    from potbot.models.selector_native_grammar import evaluate_grammar_group, observed_grammar_choice_counts
    eligibility = _bound(profile_id, observed_target, source, profile)
    group = evaluate_grammar_group(source, profile, state)
    counts = observed_grammar_choice_counts(source, profile, state)
    require(len(group.selections) == len(counts) == 3, "Complete receipt-derived group required")
    return {"schema": "BFL-potbot-controlled-rewrite-group/1", "profileId": profile_id,
            "evidenceSha256": eligibility["profile"]["evidenceSha256"], "sourceSha256": source.source_sha256,
            "renderingsSha256": source.renderings_sha256, "profileSha256": profile.profile_sha256,
            "receiptSha256": [s.receipt_sha256 for s in group.selections],
            "selectedPlanSha256": [content_hash(asdict(s.plan)) for s in group.selections],
            "meanWordEdit": group.mean_word_edit, "stylePasses": group.style_passes, "passed": group.passed,
            "choiceCounts": list(counts), "deterministicFeasibility": eligibility["profile"]["deterministicFeasibility"],
            "humanMemorabilityQualified": False, "arbitraryParaphraseQualified": False,
            "liveAdmissionGranted": False}
