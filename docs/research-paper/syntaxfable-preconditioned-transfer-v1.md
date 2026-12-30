# SyntaxFable safeguarded optimizer results and matched transfer protocol — 30 December 2026

## Measured training-only optimization

PR #251 merged at 6ff081694961ec5eaba6af93460153f8d8fd576b. All five #244 workflows are now successful, including both native diagnostics and general tests. #251 safeguarded optimizer workflow 52858445347 and earlier SyntaxFable Python workflows were queued at inspection.

An independent JavaScript implementation of the pinned Python safeguarded solver executed the full 8,551-row CoLA training partition only. Verified the three Python source Git blobs, the previous fixed-step optimizer ledger blob, and the training corpus Git blob d5722199f4dae228941f31c3bbadc00feb0ede93 at upstream commit dd095d3646ed05a315280aaa8ed4ec84ba435b3e. SHA-1 verified against the standard abc vector. Vocabulary sizes, initial objectives and gradient norms match the previous fixed-step ledger within 1e-12. The independent implementation follows the pinned objective, diagonal coordinate scaling, Armijo backtracking and stopping rule. Compensated sums approximate Python math.fsum. This is not execution of the Python CLI.

| Feature set | Fixed 200-step objective | Safeguarded final objective | Accepted steps | Final gradient norm | Gradient calls | Objective calls | Backtracks |
|---|---:|---:|---:|---:|---:|---:|---:|
| Lexical bigram | .683071949 | .681301675 | 32 | .000008256793 | 33 | 92 | 27 |
| Combined | .683682882 | .682180396 | 101 | .000009558649 | 102 | 341 | 138 |

Both reached the fixed gradient tolerance 1e-5, with finite nonincreasing accepted objectives. Lexical-bigram accepted scales were 1 and .5; combined also used .25. The combined 40-step checkpoint objective was .682183171, gradient norm .000710843. Relative to the previous 200-step gradient norms .002834651 and .002627838, the final safeguarded norms are approximately .291% and .364%. Work counters count combined evaluations once in each applicable counter; no timing or runtime superiority claim. The fixed-step optimizer uses a different objective summation order, but the initial objective and gradient agree within tolerance. These are measured stationarity diagnostics, not a mathematical certificate of exact optimum or evidence of improved generalization. The independent ledger retains the complete accepted traces; Figure R123 shows observed final norms and fixed threshold.

## Matched held-source transfer experiment

Compare count, fixed 40-step logistic and safeguarded logistic for each of the same lexical-bigram and combined feature sets, plus the constant control. Use the same 17 whole-source folds of the official training corpus and exclude all normalized matches to held-out text from the remaining training pool. Fit all methods afresh with the same training-only vocabularies; verify identical vocabulary mappings and initial logistic objectives within 1e-12. The fixed and safeguarded logistic arms retain identical sparse L2-normalized counts, class-balanced logistic objective, coefficient L2 .002, zero initialization and unpenalized intercept. They differ in solver and accepted-step budgets, not in regularization or features. The count arm retains its established different loss and normalization.

Use the safeguarded solver unchanged, stopping at gradient tolerance or budget exhaustion, never choosing a checkpoint on held-out labels. Report every held-out row by index, source, label, text hash and scores; retain all solver statuses, training traces and work counters, vocabulary sizes, pair counts and macro/pair-weighted within-source AUC. Compare the safeguarded arm against both matched controls per source; keep negative, zero and positive contrasts. No cross-fit pooled ranking. All 8,551 observations must appear once across folds. Repeated exploratory evaluation of the same groups is not pristine confirmation. Neither CoLA development partition is retrieved or scored. No hyperparameter search, model selection, deployment, published fitted weights, human-memory inference, or modification of GlimmerFable/NubFable or their codecs. The new transfer script, regression test and separate workflow are committed but not executed. No claim that the optimized solver improves transfer.

## Dated provenance

Internal extension of established CoLA protocol [117]; no new literature claim or external corpus source. Existing rights and source registers apply. Exact pinned Python source, prior ledger and training corpus retrieved via GitHub; checked byte-level Git blob commitments before independent execution. No corpus text or fitted weights committed. The new measured ledger is independent implementation evidence; Python parity, transfer results, regression execution and figure rendering remain pending.
