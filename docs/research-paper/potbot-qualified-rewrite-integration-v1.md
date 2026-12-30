# Potbot-qualified rewrite integration

Pinned upstream: [Potbot catalogue at 0fa296e0cce05f1df0afa101e50ae44191225e0c](https://github.com/Synsphere/Potbot/blob/0fa296e0cce05f1df0afa101e50ae44191225e0c/src/potbot/evaluation/offline_model_qualifications.json). The [snapshot](potbot-rewrite-qualification-snapshot-v1.json) retains catalogue/creator-record Git blob IDs, exact evidence and target digests, scope, standard-tier results and limitations. Both catalogue rows are offline_qualified, 110/110 independently reviewed typed source groups, 330/330 safe distinct noncopies, Wilson lower 0.9662560647. These are separate cohorts, not a matched comparison.

Qwen3 4B Q5_K_M CPU6 b9354, exact nonthinking empty-envelope profile, selects complete plans from stateful grammar excluding copies, not style/edit failures. Qwen3.5 9B Q4_K_M has a separate feasibility-preserving profile: all viable continuations meeting the group gate are selected by deterministic constraints; 329/330 actual multi-choice requests, one singleton. Do not credit guaranteed style/edit success to model-only competence. No unrestricted paraphrase, semantic evaluator, narrative inference, human memorability, codec recovery or live routing authority.

The Python module `experiments/mnemonic/potbot-qualified-rewrites.py` delegates to Potbot's official installed creator-quality loaders and exact runtime functions. It matches the pinned catalogue row, evidence, scope, full observed runtime target and exact native effective profile/template/framing/presentation; unknown, unavailable or mismatched profiles fail closed. It accepts an upstream ReviewedRewriteSource only, with complete frame and rendering-set commitments. Actual independent review provenance, public synthetic source custody, native owner/socket/token evidence, runtime availability and operator admission remain external prerequisites; a supplied object is not proof of these. Do not synthesize observed_target from catalogue metadata. The module never dispatches, imports archived evidence as executable code, installs a model, retries, falls back or grants authority. Use it from an admitted host's existing Potbot runtime integration; prepare_next builds the next exact request, audit_completed replays completed receipt state through Potbot and emits only metrics/digests. Failed groups are retained. The bridge deliberately does not send the old arbitrary-clause/story bank through this typed selector. It requires separately reviewed typed frames compatible with Potbot's renderer; that cohort does not yet exist for the frozen ByteFables bank. The old blinded review importer stays unchanged.

```python
# In a trusted local research host with the official Potbot package:
import importlib.util
spec = importlib.util.spec_from_file_location(
    "bfl_potbot", "experiments/mnemonic/potbot-qualified-rewrites.py")
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)
# Host owns actual observed_target, independently reviewed source,
# native profile and receipt-derived state. None are fabricated by this bridge.
eligibility, request = bridge.prepare_next(
    "qwen3-4b-stateful", observed_target, source, profile, state)
# Host separately verifies admission and handles actual native request/receipt.
# After exactly three accepted selections:
report = bridge.audit_completed(
    "qwen3-4b-stateful", observed_target, source, profile, completed_state)
```

The Qwen3.5 4B explicit precedence extraction (10/12) and GlimmerFable objective ranking (4/12) development failures remain excluded, as do FineCat v2-S and DeBERTa-small paired mutual-entailment recognition (8/12 each). An offline binary evidence-grounding qualification from DeBERTa-large is not unrestricted three-way entailment or this recognition contract. Do not use any as a semantic reviewer or replace deterministic validity, objective ranking or relational inference. The current authored paraphrase benchmark demonstrates an extraction gap: 36/36 canonical, 12/36 authored query with canonical context, 0/36 full authored; controlled grammar 864/864 and 36/36 unsupported probes. The rewrite selectors cannot be assumed to close this gap.

Next: establish an independently reviewed typed-frame cohort with explicitly relevant candidate-generation purpose and actual exact-profile host admission; preserve all attempts, compare unconstrained versus feasibility-constrained arms only on matched new cohorts, measure grammar compatibility and separate semantic/recall evaluation. No frozen codec changes or deployment. CI uses synthetic mocked catalogue bindings to test rejection and scope; installed Potbot package, native runtime and live end-to-end execution have not been tested in this PR.

The [typed-frame review pilot](potbot-typed-frame-review-protocol-v1.md) supplies a draft cohort and source-built package CI. Do not promote the draft or treat mocked review votes as approval.
