# GlimmerFable story score decomposition — 30 December 2026

## Motivation and source

PR #239 merged at 354aa18520d57fa093a6e635a90a08241257406a. Its native score-stability workflow 52847946350 and the preceding coherence-offset workflow 52847209380 were queued at inspection. No new results from either run are claimed.

The existing native screening artifact 18277840157 was rehashed locally: ZIP SHA-256 7a353e93c4118c20cd1554b04ca5f82faed424fc1c31d9d493755e87acf7e95f and report.json SHA-256 9b02531cfe36c132cbf4c69e9bdc69bc53e66728806e8287a97e05082f02503e. Its four and three assessed seed/genome identities respectively have 32 stories each. We reuse the identical 224 observations, not a new holdout or newly evolved candidates.

The existing story scorer multiplies the average of the learned sentence-head predictions by a common explicit penalty factor. Changes in either term can affect the final score, and averaging final scores alone cannot distinguish them. This is an arithmetic audit of the existing implementation, not a new research algorithm or a causal analysis.

## Exact score decomposition

For head k, let R be the original scorer's mean raw sentence-head prediction, and let F be the original story factor. The factor is (1 − duplicateSentenceFraction)(1 − oneWordFraction)(1 − 0.5 repeatedBigramFraction). The scored head is R F. All three fraction values and the raw and final head values are retained from the unchanged scorer; their products are checked within 1e-12.

For an exactly matched fixture, write r for the random selection and s for the screened selection. The final difference is

R_s F_s − R_r F_r = (R_s − R_r)(F_s + F_r)/2 + (F_s − F_r)(R_s + R_r)/2.

The two terms arise by averaging the two possible orders of changing R and F. They sum to the exact product difference algebraically, and reverse sign when the endpoints are swapped. The first term is a raw-head contribution and the second is a penalty-factor contribution. Neither identifies an independent intervention or human-quality effect. Raw-score differences without the factor are descriptive only, not a new admissible fitness function.

Replay the original model using the original training split and hyperparameters. The existing #239 replay helper gains an optional original-score observer; without it, the replay rows and report are unchanged. Reuse its exact source, lock, fixture and genome commitments, encode/decode recovery, word counts and frozen score comparisons. The new observer consumes the original scorer result directly; no duplicate encoding or altered scorer. The cached screening artifact from run 52840103262 must pass the existing exact manifest and diagnostic verifier before the new analysis. Story text is not emitted.

Retain 224 raw/factor/final observation records, and 128 matched story-level contrasts across two seeds, two goals, two panels, two widths and eight fixtures. Reconcile the means of all sixteen seed/goal/panel/width contrasts against the prior paired ledger. Retain four goal/width summaries with both contributions, total raw and final differences, and raw-to-final sign-change counts (absolute tie tolerance 1e-12). Same-identity cases, if any, are exact zero controls. Report per-width penalty-factor minima, maxima, means, and counts of unpenalized stories, duplicate sentences, one-word fragments and repeated bigrams. Counts of different penalty types can overlap.

These are descriptive quantities from related genomes, reused fixtures and illustrative quality predictions. Do not infer causation, independent observations, human recall, or a new winner; no change to penalty strengths, thresholds, training, codec or model promotion. Three regression tests and dedicated CI, including the previous stability regression suite; new tests and native execution are pending. Figure R115 illustrates the exact algebra, not measured contribution magnitudes.
