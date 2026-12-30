# SyntaxFable discriminative outcomes and optimizer diagnostic — 30 December 2026

## Measured matched comparison

PR #249 merged at d3d2e31ed782b6416e6785c1ac75d00b031bcaa0. Its Python discriminative workflow 52856669937, prior SyntaxFable workflows 52854917296 and 52855638374, and newer native/reconciliation checks were queued at inspection. Independently executed the fixed matched count/logistic design in JavaScript. Verified the pinned Python baseline and discriminative source Git blobs, previous source-holdout ledger blob a3af9cfdf656e3d33d8d487dc185780f3075fe54 and official training file blob d5722199f4dae228941f31c3bbadc00feb0ede93 at upstream commit dd095d3646ed05a315280aaa8ed4ec84ba435b3e. SHA-1 checked against the standard abc vector. Exact Python source was inspected; this is independent implementation evidence rather than execution of the Python CLI. Count-score compensated summation approximates Python math.fsum; logistic dot products and training objective use ordinary floating-point accumulation. No development material retrieved.

Evaluated every one of 8,551 rows once across 17 source holdouts, with the same 26 normalized matching fold/row exclusions, and 1,687,005 within-source positive-negative pairs per arm. Verified each matched count vocabulary size and all count-arm concordant, discordant and tied counts against the previous independent ledger, for both feature arms in all 17 groups. The 34 fixed logistic fits each produced a finite, nonincreasing 41-point training objective trace (initial plus 40 steps).

| Arm | Source macro AUROC | Within-source pair-weighted AUROC |
|---|---:|---:|
| Count lexical bigram | .549896 | .537669 |
| Logistic lexical bigram | .520322 | .530271 |
| Count combined | .555916 | .541904 |
| Logistic combined | .523210 | .524556 |
| Constant | .500000 | .500000 |

The lexical-bigram logistic arm improves 6 sources and worsens 11, with macro difference -.029574. Combined improves 4 and worsens 13, difference -.032706. Count models outperform the fixed logistic alternatives on both aggregate metrics. The two feature arms change training loss and normalization jointly relative to counts, so the evidence does not isolate loss, normalization, regularization or insufficient optimization. Initial training loss is approximately .693147 for all fits; final lexical-bigram loss ranges .688217–.689255 and combined .688077–.689306. These small reductions alone cannot establish convergence or undertraining. All source-level outcomes, pair counts, objective traces and matched deltas are in the independent summary ledger. No trained weights or text emitted; no Python parity claim, human-memory result, new confirmation set or model selection. Figure R121 shows measured comparison results.

## Training-only optimizer diagnostic

Investigate whether the existing fixed 40-step budget leaves substantial progress on the same class-balanced logistic objective. Use only the full official training partition and each of the same two vocabularies. Fit exactly 40 and 200 steps with the existing learning rate 2.0, L2 .002, sparse L2-normalized features, zero initialization and unpenalized intercept. Require the short training trace to equal the prefix of the long trace exactly, preserving the original fit implementation. Report the initial and both checkpoint objectives, full longer trace, full gradient Euclidean norm (including unpenalized intercept), maximum absolute gradient component, norm relative to initialization and Euclidean parameter displacement between checkpoints. No fitted coefficients, dev or holdout scores, thresholds or selected winner emitted. The gradient measures stationarity only on this training objective; this is not a convergence certificate or evidence that a longer fit improves generalization. The full training partition is not any individual previous fold. No hyperparameter search. One regression test and existing CI extension are added; the new optimizer diagnostic and Python confirmation remain pending.

## Dated provenance

Internal extension of fixed CoLA research protocol [117], no new literature claim or source. Existing corpus rights and source registers apply. The connector supplied exact pinned source, training corpus and previous ledger; verified byte-level Git blob commitments before independent execution. All 34 objective traces and group comparisons are in syntaxfable-discriminative-independent-summary-v1.json. Figure R121 is measured independent implementation evidence, not hosted Python output. Rendering and new regression execution pending. No codec, frozen scorer or evolutionary fitness changes, deployment or promotion.
