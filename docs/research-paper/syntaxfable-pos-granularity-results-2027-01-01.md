# POS granularity reconciliation and source influence — 1 January 2027

Merged #263 at 196042be1eb32371c3f28c4861470264949546bc. Dedicated [run 53078783844](https://github.com/kieransimkin/ByteFables/actions/runs/53078783844) succeeded, as did chart and lexical workflows; general Tests still running at last inspection. Artifact 18377083067, source dbfdb94eb62b3f01bed3ab1c3706c007c80a6ce3. ZIP SHA-256 93185ab4be4d52f0cf5c98a948b850271f8eff61cfe44215b5ebe2bc614eb3c5 matches GitHub metadata. Report 69cf506582b86e456de54f421db4c0b961f66e8850063093450c6d9281709e1a, environment bd9dbeac0fd568dad4394fd4fb93d0d03e0e64a1df15d2d5849b48b8d92082df, original parser features dfc23f28f635c79ac8548952f4c91c2e00ce55d2dcc65e65af020b3af0d4c719, new coarse feature hash 04593cba1922c348dc1866a4eddf167b1006d3028a2dd69eb85963f389193aea. Ordered 20-arm integer projection SHA-256 e23e586c45c465639c343d35134a38c81ceef64e06e0b293cd56b35f22bdd983; restricted 16-arm digest 0ea0b005a16da169fcd6a061e2401b65de0a581a878b42096d077652f927e526 equals the prior ledger. Same frozen parser, no new data read beyond existing training partition.

Independent NumPy arithmetic from the downloaded row scores checked 340 fold/arm pair-count records (33,740,100 comparisons), all 8,551 row indices/groups, binary labels, finite complete score vectors, constant zero, aggregate integer counts, macro/weighted means and paired contrasts. Every checked count and metric matched. This checks hosted arithmetic, not independent parser predictions or unseen-data generalization.

| Arm | Source-macro AUROC | Within-source pair-weighted AUROC |
|---|---:|---:|
| class-bigram | 0.527956 | 0.528630 |
| class-plus-skip | 0.547354 | 0.537894 |
| class-plus-trigram | 0.539436 | 0.528350 |
| class-structure | 0.546877 | 0.532787 |
| coarse-morph | 0.557129 | 0.552738 |
| coarse-pos | 0.552810 | 0.532455 |
| combined | 0.555916 | 0.541904 |
| combined-coarse | 0.570685 | 0.545140 |
| combined-coarse-morph | 0.569679 | 0.552640 |
| combined-dependency | 0.563555 | 0.542349 |
| combined-parser | 0.575935 | 0.550147 |
| combined-pos | 0.576291 | 0.551931 |
| combined-structure | 0.562875 | 0.542465 |
| constant | 0.500000 | 0.500000 |
| dependency-edges | 0.526519 | 0.514688 |
| lexical-bigram | 0.549896 | 0.537669 |
| pos-bigram | 0.567776 | 0.550528 |
| pos-dependency | 0.568718 | 0.545991 |
| pos-sequence | 0.571010 | 0.549159 |
| pos-trigram | 0.560014 | 0.539051 |

Fine POS combined remains highest in source-macro AUROC (.576291). Coarse POS and morphology alone reaches .552738 pair-weighted, marginally above combined coarse morphology .552640 and fine POS combined .551931, but its macro AUROC .557129 is lower. Coarse POS alone has .552810 macro and .532455 weighted. Both new combined representations improve macro over the structural model (12/17 and 11/17 sources) but worsen relative to fine POS combined in 14/17 and 13/17 sources. Coarse bigrams/trigrams retain 75,231/75,305 and 65,449/66,754 occurrences; morphology-bundle bigrams/trigrams retain 73,414/75,305 and 54,987/66,754. Coverage is not a count of independent samples or a performance guarantee.

## Descriptive source omission

For each of the 17 held source groups, omit that group's already-scored observations from the aggregation only. Do not retrain any fold; these are not independent resamples, standard errors, confidence intervals or hypothesis tests. Macro is the unweighted mean of remaining source AUROCs, and pair weighted recomputes counts from remaining groups. The three largest sources by comparable pairs (ks08 624,726, l-93 359,073 and r-67 198,100) account for 1,181,899 of 1,687,005 (70.06%). The difference in aggregation emphasis is material.

| Contrast | Full macro delta | Minimum omission delta | Maximum omission delta | Positive/negative/tied omissions |
|---|---:|---:|---:|---:|
| combined-pos − combined-parser | 0.000356 | -0.000918 | 0.001420 | 14/3/0 |
| combined-pos − combined-structure | 0.013416 | 0.009701 | 0.016482 | 17/0/0 |
| combined-parser − combined-structure | 0.013060 | 0.009386 | 0.017400 | 17/0/0 |
| combined-coarse − combined-pos | -0.005606 | -0.008495 | -0.003940 | 0/17/0 |
| combined-coarse-morph − combined-pos | -0.006611 | -0.008725 | -0.005347 | 0/17/0 |

Fine POS combined is top macro in 14 omissions, full parser in three. For pair weighting, coarse morphology alone is top in 11, combined coarse morphology in four, fine POS combined in one, POS bigrams in one. These rankings summarize observed sensitivity, not selection. Figure R132 focuses on the two previously leading representations, structural baseline and two new combined alternatives; full output includes all 190 unordered contrasts and all per-source rankings, retaining unfavorable results. No fresh scientific algorithm or novel benchmark proposed; this is aggregation arithmetic on the already fixed experiment.

New reusable audit verifies row-level counts and arithmetic, exact historical count and feature digests, aggregate ledger, selected omission ranges and winner counts. Four regression tests and a CI artifact with all omission records added; new execution and figure rendering pending. Versioned result ledger pins the independently checked numbers. Repeated exploratory use of source folds, unknown pretrained parser overlap, no statistical superiority claim, human-memory evidence, model selection, production scorer or codec change.

## Source register

1 January 2027: internal original hosted artifact, report and environment (full bytes verified, hashes above), prior ablation artifact 18375598774 (rechecked its 26,992,080 pair comparisons), prior parser and granularity protocols and existing manuscript references [117,120–127]. No external literature search performed for this reconciliation and descriptive aggregation calculation; no new scientific claim or methodology beyond the existing source-macro/pair-weighted definitions.
