# SyntaxFable grouped discriminative comparison — 30 December 2026

## Verified independent count-model source holdouts

PR #248 merged at 7d5a5ea5badbcc23514c6df4030099e136ff5bc1. SyntaxFable workflows 52854917296 and 52855638374 and newer native/reconciliation checks remained queued at inspection. The existing fixed training-source holdout protocol was independently executed in JavaScript, checking both pinned Python source Git blobs (baseline 4ba136cd459da36188cfb66a7dd3f1bef34bf15e, group runner 692388542b40f6f802da173ec8fc4f38172266ba) and the official CoLA training blob d5722199f4dae228941f31c3bbadc00feb0ede93 at dd095d3646ed05a315280aaa8ed4ec84ba435b3e. SHA-1 checked against the standard abc vector. The independent implementation used the fixed count models, feature mapping, smoothing, vocabulary and 1e-12 pair tie tolerance with compensated summation in place of Python math.fsum. No Python CLI execution or cross-runtime parity is claimed. No development data was retrieved or scored for this task.

All 8,551 training rows appeared exactly once as held-out observations across 17 source groups. Every source contains both labels. Across folds, 26 training-pool row exclusions removed normalized matches to held-out sentences (counted as fold/row exclusions, not necessarily distinct rows). Each arm evaluated 1,687,005 within-source positive-negative pairs. Scores from distinct folds were never compared directly.

| Arm | Source macro AUROC | Within-source pair-weighted AUROC |
|---|---:|---:|
| Lexical unigram | .535305 | .525919 |
| Lexical bigram | .549896 | .537669 |
| Class bigram | .527956 | .528630 |
| Combined | .555916 | .541904 |
| Constant | .500000 | .500000 |

Combined features have the highest observed macro and pair-weighted AUC, but the gain is modest. Lexical bigram AUC is below chance for source rhl07 (.448005); combined is also below chance for rhl07 (.444548) and d_98 (.465675). Lexical bigrams outperform unigrams on 13 of 17 sources; combined outperforms lexical bigrams on 12 of 17. These counts describe correlated training folds, not independent trials or statistical significance. The measured ledger retains all fold denominators, vocabularies, per-source counts and metrics; it contains no raw text or fitted weights. Figure R120 records the measured grouped results. The prior development split outcomes remain unchanged. Training-source robustness is weak, so no model selected.

## Fixed discriminative comparison

The count model estimates class-conditional feature occurrence ratios rather than directly optimizing the sentence labels. Compare that existing model against an exploratory regularized logistic classifier on exactly the same lexical-bigram and combined feature vocabularies, retaining a constant control. The representation is a sparse L2-normalized count vector restricted to the existing train-only minimum-frequency vocabulary; the count arm uses its existing mean log-ratio score. This comparison changes both the training loss and normalization, so it does not isolate their individual contributions.

For each of the same 17 source holdouts, remove normalized matching rows from the other sources before fitting. Compute vocabulary only from remaining training rows. Fit 40 deterministic full-batch gradient steps with learning rate 2.0, L2 penalty .002, equal total mass per binary training class, unpenalized intercept and zero initialization. Minimize weighted binary logistic loss plus half L2 times squared coefficient norm. Record initial and per-step training objectives, reject nonfinite values or objective increases beyond 1e-12. This is a fixed optimization budget, not a convergence certificate or hyperparameter search. Rank held-out examples by the fitted logit, not a calibrated probability. Compare each classifier to its matched count arm, with identical folds, source groups and vocabularies, fixed tie tolerance and pair denominators.

Report every held-out row by hash, group, label and scores; retain source-level AUC, macro and within-source pair-weighted AUC and paired per-source changes, including regressions and ties. Never compare scores between different fits. No held-out label used in training, no dev downloads, no threshold fitting, no claim of pristine confirmation after earlier exploratory work. No model selection, weight publication, integration with GlimmerFable, codec changes or human-memory measurement. Two new regression tests and a dedicated train-only CI workflow; new classifier execution and tests remain pending.

## Dated provenance

Internal extension of the established CoLA protocol [117], not a new literature review or novelty claim. Existing corpus copyright and source registers apply. GitHub connector supplied the exact two pinned Python source files and training file; the independent JavaScript implementation verified their Git blobs and executed all 17 fold fits for the four existing feature arms. No raw corpus text or trained weights committed. The independent grouped ledger records the full source-level results. New logistic experiment and tests committed but not yet run; Figure R120 depicts measured count-model results only, rendering unverified.
