# SyntaxFable matched optimizer transfer and source-balanced counts — 30 December 2026

## Measured matched transfer

PR #252 merged at aa4b3147d0f998c31a44ee59633671571602e5f8. The #252 transfer run 52859595507 and earlier SyntaxFable Python workflows remained queued at initial inspection. An independent JavaScript implementation evaluated the pinned matched transfer design on the official 8,551-row training partition only. Verified the four Python source Git blobs, previous discriminative ledger blob and training corpus blob d5722199f4dae228941f31c3bbadc00feb0ede93 at upstream commit dd095d3646ed05a315280aaa8ed4ec84ba435b3e. SHA-1 implementation was checked against the standard abc vector. Reproduced all matched count and fixed40 concordant/discordant/tied counts, vocabulary sizes and fold denominators; fixed training traces agreed within 1e-12. No Python CLI execution or parity claim.

All 8,551 rows appeared exactly once across 17 whole-source folds with the same 26 normalized matching training-pool row exclusions. Each of seven arms contributes 1,687,005 within-source positive-negative comparisons. All 34 safeguarded logistic fits reached gradient tolerance and lower final training objective than their matched fixed40 controls, in 25–42 accepted steps for lexical bigrams and 97–115 for combined features. Complete objective traces and work counters retained, no runtime claim.

| Arm | Source macro AUROC | Within-source pair-weighted AUROC |
|---|---:|---:|
| Count lexical bigram | .549896 | .537669 |
| Fixed40 lexical bigram | .520322 | .530271 |
| Safeguarded lexical bigram | .531812 | .538079 |
| Count combined | .555916 | .541904 |
| Fixed40 combined | .523210 | .524556 |
| Safeguarded combined | .534849 | .529543 |
| Constant | .500000 | .500000 |

Safeguarded improves over fixed40 in 11/17 lexical-bigram sources (macro delta +.011489) and 13/17 combined sources (+.011638), but beats count in only 6/17 and 5/17 respectively (macro deltas -.018084 and -.021068). The optimized lexical-bigram arm has a slightly higher pair-weighted AUC than its count control, but not macro AUC. Improved optimization therefore helps these tested logistic arms without resolving their weaker source-averaged transfer. This is repeated exploratory evaluation on related source folds, not independent confirmation or evidence of human mnemonic quality. The transfer ledger retains complete fold-level metrics, optimization traces, commitments and contrasts; no raw text, per-row outputs or trained weights.

## Matched source balancing

The prior count arms remain the best observed source-macro comparators. Test the fixed hypothesis that disproportionately large sources influence class-conditional feature frequencies: preserve the existing training-only vocabulary, count features, add-one smoothing and mean log-ratio score, but weight retained feature occurrences within each class so each represented training source with positive retained mass contributes equal total mass. For each label, the target source mass is the original total divided by the number of active sources; scale each source's counts by target divided by original source mass. Preserve original aggregate class feature mass and therefore the smoothed class denominator. Record original and target masses and zero-mass sources. This balances feature mass, not individual sentences, authors or independent participants. No held label is used for weighting.

The source-balanced Python runner, three regression tests and CI workflow were committed before scoring. Independently executed the design using the verified newly committed source blob and pinned baseline and corpus. Reproduced both pooled count controls exactly on all folds, checked conservation of class feature mass, and retained all per-source mass receipts and pair counts. The independent ledger identifies exact source blobs and base commit. The same 8,551 held observations, 17 sources and 1,687,005 within-source pairs per arm are retained; no development data retrieved.

| Arm | Source macro AUROC | Within-source pair-weighted AUROC |
|---|---:|---:|
| Pooled count lexical bigram | .549896 | .537669 |
| Source-balanced lexical bigram | .539469 | .532097 |
| Pooled count combined | .555916 | .541904 |
| Source-balanced combined | .538756 | .536173 |
| Constant | .500000 | .500000 |

Balancing improves 6/17 sources for each feature set, and worsens 11/17. Macro differences are -.010427 and -.017160. The tested equal-feature-mass weighting does not improve aggregate transfer. This does not exclude other forms of source robustness or establish a causal author effect. No hyperparameter search, development access, model selection or deployment. Figure R124 shows source-macro AUC for all four matched methods and both feature sets. No model promotion or change to GlimmerFable, NubFable, codec identity or evolutionary fitness.

## Dated provenance

Internal continuation of the established CoLA protocol [117]; no new corpus or literature claim. Existing source register and original copyright notice remain applicable. Exact Python designs, prior independent ledgers and official corpus bytes retrieved through GitHub and verified against Git blob commitments. Both new independent implementations use compensated summation for relevant norms/count scores instead of Python math.fsum. Hosted Python confirmation, new tests and figure rendering remain pending. No raw corpus sentences or trained weights committed.
