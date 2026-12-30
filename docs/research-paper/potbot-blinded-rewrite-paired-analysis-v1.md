# Paired blind rating analysis — 30 December 2026

Engineering continuation of the [model-blind whole-pool protocol](potbot-blinded-rewrite-rating-pilot-v1.md). No actual reviewer observations, model executions, population inference, or changes to study approval.

## Agreement

The complete-item contingency table is reported for each criterion, with all category marginals recoverable and the counts of items missing from either/both panels. Naturalness and clarity retain ordinal categories 1–5, exact agreement, agreement within one category, and linearly weighted Cohen kappa. Semantics retains equivalent, different and uncertain as unordered categories and uses nominal (unweighted) kappa. No missing response is recoded as disagreement. Kappa is null when expected disagreement is zero; coverage and exact agreement remain visible. The definition follows Cohen [94] and de Raadt et al. [95, equations 1–3]; weighting choices are substantive assumptions, not universal reliability thresholds. These are descriptive complete-item diagnostics, not corrections for nonrandom missingness. No confidence intervals or claims of independent item sampling.

## Matched contrasts

Compare all six unordered pairs of the four selectors, with direction always second minus first. Each planned eligible family stays in the denominator. Both arms must have a valid three-plan selection to calculate that family's contrast; no rating or hypothetical output is invented for an absent selection. Record matched and missing-arm counts, number of shared outputs (0–3), same-position count and Jaccard overlap. Report the distribution of overlap across matched families.

For each matched family and criterion, the mean contrast gives equal weight to the two reviewers and three selected plans per arm (denominator six). This numerical ordinal-score contrast assumes unit-spaced scale coding, and does not identify an interval-valued psychological trait. Semantic scores represent recorded equivalent endorsement: equivalent=1, different or uncertain=0; uncertain is not a negative proof about actual meaning, and remains a distinct category in the original ratings and agreement table. A missing judgment may range over the entire scale. The semantic score is not a measure of latent semantic truth.

Each common plan uses exactly the same reviewer-item value in both arms and therefore cancels, even if missing. Only exclusive plan/reviewer cells contribute uncertainty: for a missing score in the first arm subtract the maximum for the lower endpoint and the minimum for the upper; reverse this for missing in the second arm. Sum terms and divide by six. These are sharp finite-pool missing-rating bounds for each pair, conditional on its two observed selections and unconstrained missing cell values. They are not simultaneous across all six pairs or confidence intervals. A family with all shared outputs is an exact tie in these contrasts even if all ratings are missing; this does not establish high quality.

For each pair report the mean of family lower endpoints and upper endpoints across matched selections, exact identified contrast mean and denominator, and counts of guaranteed first wins, second wins, exact ties and unresolved directions. The exact-identified subset may be unrepresentative. No comparison with a missing selection is represented as a tie; the matched-only bounds must not be interpreted as an all-planned estimand. Do not treat reused ratings, repeated items, or two reviewers' assessments as independent subjects. No p-values, superiority claims, memorability claims, or decisions based on arbitrary agreement thresholds.

## Implementation and validation

The trusted comparison function automatically adds pairedAnalysis after existing panel custody checks and selected-plan validation. Individual plan/rater records and keys are not exported. Six new synthetic tests cover perfect, reverse and degenerate agreement, missingness, common-output cancellation, exhaustive completion verification of bounds, semantic endorsement, and missing-arm denominators; the existing comparison integration test now checks all six pairs. Figure R91 illustrates the cancellation calculation on fabricated values. Previous PR #215's five workflow checks completed successfully, including the pinned-renderer run 52687371226. New CI and figure rendering are pending at authoring.

The [source register](potbot-blinded-rewrite-analysis-sources-2026-12-30.md) records scoping sources and limitations. No new empirical results.
