# SAD external graded acceptability results — 1 January 2027

## Hosted evidence and independent arithmetic audit

PR #272 merged at e1478798a289020b4cb6e1b2258a20fca1365ef8. Dedicated [run 53084359772](https://github.com/kieransimkin/ByteFables/actions/runs/53084359772) passed; chart validation passed, general tests and lexical research status at final inspection: Mnemonic lexical research success, Tests success. Artifact 18379186907 (183,025 bytes) retrieved; ZIP SHA-256 65442a0c0bed9750e7d244748c011977e3c8b14ea56574500635c8fd9d135f4d independently matched publisher metadata. Report SHA-256 7913d2303e15205103c5761851c765aed4696c387b170536142070964277a242, source audit 06fdc1a353545617e9a2477c8e2057def4c54133a4d1826ac310ab0fe848cba5, environment bd9dbeac0fd568dad4394fd4fb93d0d03e0e64a1df15d2d5849b48b8d92082df. All three historical training feature digests, exact preflight receipt and frozen protocol passed. The original source-identity checks ran in hosted CI. Separately checked the downloaded report's 500 unique sorted row IDs, all 12,000 finite score entries, constant zero, eligibility flags and eligible/unique subset equality. Recomputed all 72 arm/subset records, 144 Spearman rank correlations using SciPy rankdata and Pearson correlation, and 7,601,328 binary pair comparisons using NumPy score differences. All checked metrics and integer counts matched. This independently checks arithmetic on stored scores, not model fitting, parser predictions or a separate reparse of source datasets.

The [hosted ledger](syntaxfable-sad-hosted-summary-v1.json) preserves all 24 arms in all three subsets, artifact hashes, exact integer projection digest a01f3d7e325e336a17c099b18fa18b40b436fcaa3ab699f7f31dc2763c8d3302 (row identity/labels/eligibility plus per-arm distinct-score and outcome counts; sorted compact JSON), and binary diagnostics. Three replay fixtures and exact CI guards added. New replay execution and visual rendering pending.

## Primary and secondary outcomes

The fixed primary sample has 498 journal rows, 335 positive literature grammaticality labels and 163 negative; binary human-rating rule yields 355 positive and 143 negative. All-journal sample is 500 rows (337/163 literature; 357/143 human-rule); normalized duplicate sensitivity is identical to primary. Each eligible arm has 54,605 grammaticality and 50,765 binary human-rating pair comparisons. Two rating midpoints and one missing published binary field; zero published-vs-rule disagreements where a published binary label is available. Mean and normalized rating ranks are identical for this sample, so the correlations coincide. Constant score correlation is undefined; binary AUROC 0.5. No change to primary metric.

| Arm | Primary Spearman rho | Literature grammaticality AUROC | Human-rule binary AUROC | Distinct scores |
|---|---:|---:|---:|---:|
| factor-morph-edge | 0.206273 | 0.598581 | 0.609544 | 464 |
| combined-factor-edge | 0.205344 | 0.625391 | 0.611514 | 494 |
| combined-factor-sequence | 0.182282 | 0.586970 | 0.615394 | 494 |
| coarse-morph | 0.178252 | 0.599121 | 0.595223 | 464 |
| combined-coarse-morph | 0.172104 | 0.622571 | 0.595420 | 494 |
| coarse-pos | 0.171574 | 0.548430 | 0.607594 | 430 |
| combined-coarse | 0.170659 | 0.615630 | 0.602196 | 494 |
| factor-morph-sequence | 0.155334 | 0.532369 | 0.604846 | 462 |
| combined-dependency | 0.131408 | 0.611858 | 0.576608 | 494 |
| combined-parser | 0.128526 | 0.616290 | 0.580666 | 494 |
| lexical-bigram | 0.128429 | 0.600385 | 0.582419 | 492 |
| combined-pos | 0.122549 | 0.613433 | 0.578538 | 494 |
| combined-structure | 0.121284 | 0.605137 | 0.568788 | 494 |
| combined | 0.113532 | 0.597683 | 0.576411 | 494 |
| class-plus-skip | 0.098488 | 0.564289 | 0.554368 | 461 |
| class-structure | 0.090698 | 0.572420 | 0.547493 | 461 |
| pos-bigram | 0.090615 | 0.570021 | 0.559854 | 446 |
| pos-dependency | 0.087644 | 0.579196 | 0.557520 | 454 |
| pos-sequence | 0.078059 | 0.570589 | 0.556840 | 446 |
| dependency-edges | 0.067159 | 0.556423 | 0.538915 | 451 |
| class-plus-trigram | 0.055418 | 0.566651 | 0.531656 | 461 |
| pos-trigram | 0.052256 | 0.561194 | 0.544332 | 444 |
| class-bigram | 0.035331 | 0.540885 | 0.537683 | 458 |
| constant | undefined | 0.500000 | 0.500000 | 1 |

The largest observed primary rho is .206273 for factor-morph-edge, followed by combined-factor-edge .205344, a difference of only .000929. Combined-factor-sequence .182282, coarse-morph .178252, combined-coarse-morph .172104 and combined-pos .122549 follow. Combined-factor-edge has the largest observed literature grammaticality AUROC (.625391); combined-factor-sequence the largest observed human-rule binary AUROC (.615394). These are descriptive, weak-to-modest associations, not evidence of superiority, calibrated probabilities or suitability as a standalone evaluator. The new factorized-edge representations were fixed before SAD scoring; SAD findings may motivate future designs but cannot be reused as independent confirmation of SAD-informed changes. No human-memory measure.

## Cross-benchmark diagnostic

Use descending ordinal ranks on shared nonconstant arms (all values distinct within each compared metric; no invented value for constant). CoLA source-macro AUROC vs SAD primary rho: .271739 (23 arms); CoLA pair-weighted AUROC vs SAD rho: .443676 (23 arms). BLiMP strict vs SAD rho: .533333 (19 shared arms); BLiMP half-credit vs SAD rho: .475439 (19 shared arms). The four new factorized arms were not evaluated on BLiMP, and are not imputed there. These associations describe related configurations, not independent samples, and neither different metric scales nor different training/evaluation regimes are treated as directly interchangeable. No p-values or selection. The weak cross-task consistency reinforces keeping all axes separate in subsequent ByteFables research. Figure R139 reports every primary result, including the constant undefined value.

## Source register and next research direction

1 January 2027: downloaded hosted original artifact and exact CI metadata above; prior [SAD protocol](syntaxfable-sad-protocol-v1.json), [CoLA ledger](syntaxfable-factorized-morphology-hosted-summary-v1.json), [BLiMP ledger](syntaxfable-blimp-hosted-summary-v1.json) and source references [131,132]. No new external literature claim or novel inferential method; this is outcome reconciliation and descriptive rank arithmetic. Original data not republished. Public benchmark, one previously exposed example, exact overlap screen only, unknown parser pretraining overlap. Next work should evaluate relevance to ByteFables' actual generated sentences under a separately frozen, blinded human-review protocol, including intelligible but unconventional sentences. No model promotion, production scorer changes or frozen codec modifications.
