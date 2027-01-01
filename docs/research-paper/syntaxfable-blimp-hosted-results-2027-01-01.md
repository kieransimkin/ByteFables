# External BLiMP transfer: hosted results and cross-benchmark reconciliation — 1 January 2027

## Execution and provenance

PR #268 merged at 098e2f8065b0ca06084f5cbe843625c62ea8a547. All four PR-head workflows passed: charts 53081519144, lexical research 53081519135, tests 53081519178 and external transfer [53081519167](https://github.com/kieransimkin/ByteFables/actions/runs/53081519167). The original ZIP artifact 18377493411 was retrieved (31,717,800 bytes) and its SHA-256 independently matched GitHub metadata: 7a767f7e1725a163dd153bce64e31cfb79e6aca2c442e43c7166336fd9870bd1. Member hashes: full report 9a1b60d17b309340e790d735eda3b0059d66d1407088341fc8304e073c77cadf; source audit fc88a6e6f4a7932d9d6f4fc7850ba2de4fe8ef121e3abb53af7acc8f77e840d3; paired report cf1ae330f581bf1c4c1f62580c96f7ee3e0a8e02421dde62cf1e83e22d39af5d; environment bd9dbeac0fd568dad4394fd4fb93d0d03e0e64a1df15d2d5849b48b8d92082df. The [summary ledger](syntaxfable-blimp-hosted-summary-v1.json) preserves the original hashes, source identity, 20 arms and exact counts. Historical metadata and parser feature guards passed. Pinned BLiMP commit 3e56b06fcabca9b30822fc66435fca6b1aa40bb1, CoLA training blob d5722199f4dae228941f31c3bbadc00feb0ede93, 8,551 training observations; no CoLA development partition read. Frozen spaCy 3.8.7/en_core_web_sm 3.8.0 environment, original checksum-verified model and feature definitions retained.

## Independent arithmetic verification

The downloaded report was audited separately with NumPy from the actual good/bad score vectors, including finite scores, row IDs, constant control, identical-input score equality, exclusion flags and complete arm sets. Recomputed all 1,340,000 pair-arm decisions, every paradigm-level count for both subsets, 25,460 paradigm paired matrices, 11,400 aggregate matrices, and 1,200 aggregate arm records (overall, 12 paper categories, 13 raw categories and four fields; both subsets). Every checked matrix, margin, count and strict/half-credit aggregate matched; paired macro differences and paradigm signs matched for all aggregate matrices. All 67,000 pairs remain eligible: zero exact normalized training matches; seven raw-identical and seven normalized-identical pairs, all scored as ties. The source receipt independently checks original source identities, metadata and overlaps in hosted execution. The separate NumPy audit checks arithmetic on hosted scores; it does not regenerate models, parse the original challenge independently or rule out external pretraining overlap. Compact sorted-key integer projection (per-paradigm source metadata, hashes, outcome counts and ordered paired matrices in both subsets) SHA-256 d99a282e6e56c7a56f5388822f8ef85c322b04efa62bb49a0b62927545b50758 is retained for future exact count replay. Three new synthetic tests and hosted replay verification added, pending execution.

## Fixed primary results

All 67 paradigms have 1,000 eligible pairs, so equal-paradigm macro strict accuracy equals micro strict accuracy. Strict ties count as not correct, half-credit ties are a separate diagnostic. Each row totals 67,000.

| Arm | Correct | Tied | Incorrect | Strict accuracy (%) | Half-credit accuracy (%) |
|---|---:|---:|---:|---:|---:|
| combined-coarse-morph | 36771 | 2067 | 28162 | 54.8821 | 56.4246 |
| combined-parser | 36013 | 1806 | 29181 | 53.7507 | 55.0985 |
| combined-pos | 35725 | 2086 | 29189 | 53.3209 | 54.8776 |
| combined-dependency | 34668 | 1812 | 30520 | 51.7433 | 53.0955 |
| combined-coarse | 34226 | 2872 | 29902 | 51.0836 | 53.2269 |
| combined | 34127 | 3928 | 28945 | 50.9358 | 53.8672 |
| coarse-morph | 33196 | 11958 | 21846 | 49.5463 | 58.4701 |
| combined-structure | 33170 | 3642 | 30188 | 49.5075 | 52.2254 |
| lexical-bigram | 30374 | 10106 | 26520 | 45.3343 | 52.8761 |
| pos-dependency | 26444 | 20841 | 19715 | 39.4687 | 55.0216 |
| class-bigram | 25654 | 18240 | 23106 | 38.2896 | 51.9015 |
| pos-sequence | 24945 | 23434 | 18621 | 37.2313 | 54.7194 |
| pos-trigram | 24804 | 23479 | 18717 | 37.0209 | 54.5425 |
| class-plus-trigram | 24736 | 17058 | 25206 | 36.9194 | 49.6493 |
| class-plus-skip | 24637 | 17056 | 25307 | 36.7716 | 49.5000 |
| class-structure | 24444 | 17056 | 25500 | 36.4836 | 49.2119 |
| pos-bigram | 23493 | 23611 | 19896 | 35.0642 | 52.6843 |
| dependency-edges | 23243 | 22072 | 21685 | 34.6910 | 51.1627 |
| coarse-pos | 18371 | 34502 | 14127 | 27.4194 | 53.1672 |
| constant | 0 | 67000 | 0 | 0.0000 | 50.0000 |

Combined coarse morphology has the largest observed primary strict accuracy, 54.8821%, versus combined fine POS 53.3209% and structural combined 49.5075%. Relative to fine POS, the former uniquely gets 4,884 correct, loses 3,838, both correct 31,887 and neither correct 26,391; 37 paradigms improve, 29 worsen, one ties. Relative to combined structure, 7,571 versus 3,970 unique successes, 47 better/19 worse/1 tied paradigms, +5.3746 percentage points strict. Full parser also exceeds fine POS by 288 strict successes (+0.4299 pp), with 36/30/1 paradigm signs. Morphology alone has the highest half-credit accuracy (58.4701%) but only 49.5463% strict due to 11,958 ties; this secondary metric does not replace the fixed primary. POS sequences alone likewise tie 23,434 pairs. The constant control has zero strict accuracy and exactly 50% half-credit, not random guessing.

Performance differs by phenomenon. For example, morphology alone reaches 73.875% strict on quantifiers and 60.0625% on determiner-noun agreement; dependency edges reach 71.65% on ellipsis; combined fine POS reaches 65.0% on subject-verb agreement but only 42.95% on anaphor agreement. These are descriptive examples, not new selected specialist models; all category/field results and paired matrices remain in the original artifact. The modest overall performance does not establish suitability as a standalone acceptability evaluator.

## Cross-benchmark ranking diagnostic

Compare all 19 nonconstant arms on four previously specified metrics, excluding only the fixed constant (strict zero and half-tie chance). All values within each ranking are distinct. Descending ordinal ranks, Spearman rank correlation 1 − 6 Σ(d²)/(n(n² − 1)), n=19. CoLA macro versus BLiMP strict: 0.635088; CoLA macro versus BLiMP half-credit: 0.729825; CoLA pair-weighted versus BLiMP strict: 0.628070; CoLA pair-weighted versus BLiMP half-credit: 0.777193. Combined morphology moves from CoLA macro rank 5 to BLiMP strict rank 1, fine POS from 1 to 3, POS bigrams from 7 to 17. Morphology alone is first on both pair-weighted CoLA and half-credit BLiMP, but seventh on BLiMP strict. The related arms are not independent samples; these are descriptive associations, no p-values, confidence intervals, superiority or model selection. The two tasks use different observations, metrics and training regimes (source-fold fit versus full training fit), so accuracy and AUROC must not be subtracted as if equivalent. Any design informed by these results is exploratory on BLiMP and requires fresh external validation.

## Source and scope register

1 January 2027: inspected full original hosted artifact and GitHub run/artifact metadata above, the previous [CoLA granularity ledger](syntaxfable-pos-granularity-hosted-summary-v1.json), prior fixed [BLiMP protocol](syntaxfable-blimp-transfer-2027-01-01.md), and existing [128] Warstadt et al. reference for challenge provenance (not for model performance). No additional external research claims or new scientific method; this is reconciliation and descriptive rank arithmetic on fixed results. Figure R135 constructed from committed integer counts for every arm, rendering not yet visually verified. No human memorability evidence, model promotion, frozen codec or production scorer change.
