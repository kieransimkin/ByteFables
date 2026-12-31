# SyntaxFable held feature support — 31 December 2026

## Protocol and provenance

Follow merged PR #255 at da6eda5b6f617d9cd5d6e49ad7948398f79c1701; its four PR-head workflows remained queued at inspection. Internal diagnostic of existing CoLA protocol [117], not a new classifier, external scientific claim or model-selection procedure. Consulted the existing baseline implementation, source-balanced ledger, transfer reconciliation and pinned official CoLA training partition at https://github.com/nyu-mll/CoLA-baselines/blob/dd095d3646ed05a315280aaa8ed4ec84ba435b3e/acceptability_corpus/cola_public/raw/in_domain_train.tsv. Full text accessed; original source register and copyright notice apply. No new literature search; no novelty claim.

Fixed Python diagnostic design committed before independent measurement at fd81dade7646893a06ef439579c93ef9736eafb6. Independently computed results in JavaScript after checking Git blob SHA-1 identities for both Python design sources (coverage 32649c2adfce7ff71667778bcc64f3ee47365b70; baseline 4ba136cd459da36188cfb66a7dd3f1bef34bf15e), prior ledger a17a6de6f14ba001efeeb3618b3076f2d3eff6be and official training blob d5722199f4dae228941f31c3bbadc00feb0ede93. SHA-1 implementation checked against abc. All 34 pooled-count fold/arm vocabulary sizes and six integer AUC fields match the prior ledger. JavaScript compensated score sums, not native Python math.fsum; native parity pending. Independent results committed before adding the strict comparison to CI.

Same 17 whole-source folds, 8,551 held rows, 26 normalized matching training-pool row exclusions. Count each held feature occurrence by training-only support: unseen, one occurrence (excluded from baseline vocabulary), two or more occurrences in exactly one source, or support in at least two training sources. No fitted-model change, no label-conditioned support threshold, and no development access.

## Measured support

| Type | Occurrences | Unseen | Seen once | Known one source | Known multiple sources |
|---|---:|---:|---:|---:|---:|
| Word unigrams | 65706 | 7603 (11.57%) | 2085 (3.17%) | 2243 (3.41%) | 53775 (81.84%) |
| Lexical bigrams | 74257 | 36567 (49.24%) | 5214 (7.02%) | 3981 (5.36%) | 28495 (38.37%) |
| Class bigrams | 74257 | 900 (1.21%) | 596 (0.80%) | 413 (0.56%) | 72348 (97.43%) |

The lexical occurrence counts are identical in both arms; the combined arm additionally contains class bigrams. Counts are not unique feature types or independent observations. Class features are highly covered, while lexical bigrams are sparse.

## Fixed descriptive bands

Within each source and arm, stratify rows by fraction of all feature occurrences supported in two or more training sources: zero total features, below one half, at least one half but below all, or all. Compare unchanged baseline scores only within a source and band; undefined single-label AUROCs remain null. No cross-source or cross-band ranking.

| Arm / band | Rows | Defined sources | Within-band pairs | Macro AUROC | Pair-weighted AUROC |
|---|---:|---:|---:|---:|---:|---:|
| lexical-bigram / noFeatures | 0 | 0 | 0 | undefined | undefined |
| lexical-bigram / belowHalf | 2700 | 17 | 211683 | 0.523164 | 0.530009 |
| lexical-bigram / halfToBelowAll | 5783 | 17 | 787943 | 0.552396 | 0.540398 |
| lexical-bigram / all | 68 | 7 | 46 | 0.456710 | 0.434783 |
| combined / noFeatures | 0 | 0 | 0 | undefined | undefined |
| combined / belowHalf | 231 | 7 | 3091 | 0.457177 | 0.556131 |
| combined / halfToBelowAll | 8252 | 17 | 1570148 | 0.557748 | 0.540550 |
| combined / all | 68 | 7 | 46 | 0.480519 | 0.456522 |

Lexical-bigram lower-coverage and intermediate-coverage macro AUCs are .523164 and .552396, each over 17 sources. Combined lower-coverage macro AUC .457177 is defined for only seven sources, and its pair-weighted value .556131 differs materially. Fully supported rows number only 68 per arm, with 46 within-band pairs, and should not be treated as reliable evidence. Coverage banding omits 687,333 lexical and 113,720 combined cross-band within-source pairs out of 1,687,005 each. These strata are overlapping research populations across arms, not matched randomized groups. Coverage may covary with source, length, class and construction; neither differences nor high coverage prove causality or reliable grammar scoring. The full independent ledger retains all source/label/category masses and pair records, no raw sentences or model weights.

## Implementation and verification

Added three unit tests, pinned training-only CI and strict native-to-independent aggregate parity check. Tests, native coverage execution and figure rendering remain pending. Figure R125 is generated from the measured independent ledger. No model selection, new fitted model, deployment, codec or scorer change, human-memory inference, or new development partition read.
