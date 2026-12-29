# GlimmerFable prospective independent-panel retention (v1)

Motivation: Figure R53 and the completed story-selection results show large attenuation from development to held-out scores. Model selection on noisy finite criteria can overfit [69]; Varma and Simon [74] show why evaluation must remain separate from selection. This is a new prospective comparison, not a change to the completed experiment.

Eight fresh seeds (0x4d464501 through 0x4d464508), identical 16-slot reciprocal exchanges per seed, frozen reference and exact native construction/capacity/32-bit checksum and finite gates. The two development panels have eight fixtures per width each, the same total as the previous 16-per-width panel. Gate and assessment use eight and 64 fixtures per width, respectively. The 1,408 fresh fixtures are disjoint from all 19,520 historical public identities. No genuine secrets.

Four selectors see identical candidate scores: random qualified slot; pooled worst-width mean semantic delta with lower maximum pooled-width mapping distance as tie-break; worst of the four panel-width deltas with lower maximum panel-width distance as tie-break; and the latter selector with reference retention unless the worst delta is strictly positive. Ties preserve the random anchor then sample order. The reference has zero delta and distance. When no candidate qualifies the first three arms are missing and retention selects reference. All arms are locked before any assessment for that seed. Assessment reports each arm, missingness, retained references, shared identities, all three quality proxies, mapping and paired contrasts; negative control-minus-treatment semantic effects denote improvement. No threshold tuning after outcomes; no significance, production promotion or human-memory inference. This small study tests a conservative selection heuristic, not a validated remedy.

Source register: [29 December](panel-retention-sources-2026-12-29.md). Results pending.

## Artifact verification and exact replay

The digest-gated `experiments/mnemonic/verify-panel-retention-artifact.mjs` checks canonical genome hashes, frozen evidence, regenerated proposal pools and choices, all historical and fresh fixture identities, certificates, recorded gate evidence, both development panels, locked selections, mapping and quality arithmetic, exact retained-reference outcomes, paired summaries and exact archive membership. The manual `mnemonic-panel-retention-replay.yml` requires a completed source run ID and an independently established report SHA-256, re-runs native encoding and scoring, and compares every output byte. The PR workflow checks syntax and focused tests without requiring unavailable results. Neither recorded finite gate evidence nor verified arithmetic substitutes for a native replay. No completed artifact or replay has yet been verified.

## Completed assessment

See [results ledger](panel-retention-results-v1.json) and Figure R54 in the manuscript. The source run and report digest are now pinned for deterministic replay; all eight seeds and four arms are retained including negative results. Full replay pending.

## Post-hoc transfer diagnostic

See [diagnostic methods](panel-transfer-diagnostic-2026-12-29.md) and Figure R55. The original replay preflight encountered a JSON signed-zero comparison failure; the verifier now compares the serialized summary without altering the historical report or exact byte replay gate. Diagnostic calculations are retrospective and do not change any selector.
