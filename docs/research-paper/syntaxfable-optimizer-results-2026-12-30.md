# SyntaxFable optimizer results and safeguarded preconditioning — 30 December 2026

## Measured training-only diagnostic

PR #250 merged at 4b7289ce6789d51783e2e5180c2e72bc186a6b26. The #244 native stability and decomposition workflows 52852081171 and 52852081115 completed successfully; their lexical and chart checks also passed and general tests were in progress at inspection. The #250 optimizer workflow 52857656893 and earlier SyntaxFable Python runs were queued.

Executed an independent JavaScript implementation of the fixed full-training optimizer diagnostic, verifying the exact three Python source Git blobs and the official CoLA training file blob d5722199f4dae228941f31c3bbadc00feb0ede93 at upstream commit dd095d3646ed05a315280aaa8ed4ec84ba435b3e. SHA-1 checked with the standard abc test vector. All 8,551 training examples, 6,023 positive and 2,528 negative, and both fixed feature sets were used. Neither development split was retrieved or scored. Exact 40-step trace prefixes matched independently repeated 200-step fits; all objective traces were finite and nonincreasing. The independent summary ledger retains source and corpus commitments, all 201 loss values per feature set, initial/checkpoint gradient diagnostics and parameter displacement. Compensated summation approximates Python math.fsum; Python CLI parity remains unverified.

| Feature set | Vocabulary | Initial objective | Step 40 objective | Step 200 objective | Gradient relative to initial at 40 / 200 | Parameter displacement 40 to 200 |
|---|---:|---:|---:|---:|---:|---:|
| Lexical bigram | 14,237 | .693147181 | .689208789 | .683071949 | .786783 / .358999 | 1.365936 |
| Combined | 15,420 | .693147181 | .689243744 | .683682882 | .760764 / .328772 | 1.293228 |

Initial gradient norms .007895979 and .007992879; at step 40 .006212425 and .006080697; at step 200 .002834651 and .002627838. The existing optimizer continues to reduce the same training objective, with appreciable gradient remaining after 200 steps. This is evidence of incomplete stationarity on the full training partition, not a proof that optimization explains the earlier held-source AUC regressions or that longer training generalizes. No convergence certificate or held-out selection. Figure R122 shows the measured objective traces.

## Safeguarded diagonal-preconditioned comparator

Keep the same fixed vocabulary, normalized sparse count vectors, balanced binary logistic objective, L2 .002 for coefficients only, zero initialization and unpenalized intercept. The new research-only solver computes each coefficient's diagonal upper curvature bound L2 + 0.25 times the class-balanced weighted sum of squared feature values; intercept bound .25. These are coordinate bounds, not a global matrix bound. Use the negative gradient divided by those positive coordinate scales as a descent direction. Starting at step scale 1, halve until the Armijo sufficient decrease inequality holds (constant 1e-4, maximum 30 halvings). Fail closed for invalid descent direction, nonfinite quantities or exhausted line search. Stop at full gradient norm <=1e-5 or 200 accepted steps. Recompute the accepted objective and gradient; retain trace with accepted scales, backtracks, gradient calls and objective calls. A combined objective/gradient evaluation counts once in each applicable counter. These counts are not timing or speed measurements.

The comparison is confined to the full official training partition, without held-out or development scoring. Objective and stationarity diagnostics can be compared descriptively against the previous fixed gradient steps; no new feature fitting on evaluation data, model selection, deployment, weight publication, evolutionary fitness integration or changed codec. Three regression tests cover finite-difference gradients, deterministic safeguarded descent/work accounting and initial stationarity. The new solver and tests are committed, but have not been executed; existing CI is extended to run the training-only diagnostic.

## Dated provenance

Internal extension of the established CoLA protocol [117], no new literature claim or corpus source. Official corpus rights and existing source registers apply. Retrieved exact source and pinned training file via GitHub; independently verified Git blob commitments and executed the fixed 40/200-step comparison. No corpus text or trained parameters committed. The measured independent ledger and Figure R122 describe the original optimizer, not unmeasured new solver outcomes. Python confirmation, new regression execution and figure rendering remain pending. No model promotion.
