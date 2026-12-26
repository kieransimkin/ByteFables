# Compact23 delayed-recall missing-data tipping-point analysis

**Status:** analysis tooling and synthetic-fixture tests only. No human observations have been collected. This protocol does not change the frozen four-story participant packets or the codec.

## Purpose

The available-item paired estimator can be biased if the chance of a missing response depends on the unobserved recall outcome. This analysis asks how adverse the missing Compact23 outcomes would need to be, relative to missing Control24 outcomes, before a non-inferiority conclusion no longer holds.

It is a sensitivity analysis, not a method for discovering the true missing outcomes. The complete sensitivity grid must be reported; a favourable MAR reference cell is not sufficient evidence.

## Input and privacy boundary

The command reads:

1. The researcher-only study-key.json, to recover the planned cohort, participant slot, item, position and codec assignments.
2. The de-identified recall-summary.json produced by the existing scoring command.

It does not read participant free-text responses, payloads or story text into the report. The study key is required to identify assignments for unsubmitted participants; its contents are not copied to output. SHA-256 digests of both input files are recorded for reproducibility.

Only participants marked eligible under the existing protocol contribute observed outcomes. A skipped item (response: null), an ineligible participant, or a participant who did not submit a recall packet is treated as missing. An explicitly submitted blank response is an observed failure, not missing data.

## Pattern-mixture model

The outcome is binary exact-word recall for each assigned story. The contrast is Compact23 minus Control24, expressed as a risk difference.

For each cohort and codec, estimate the observed recall rate. For each participant and codec, shrink that participant's observed rate toward the cohort-specific observed rate using two prior pseudo-items by default:

\[
\hat p_{ic} = \frac{s_{ic}+\kappa\hat p_{cohort,c}}{n_{ic}+\kappa}
\]

where s is the participant's observed successes, n is their observed item count, and κ is the prior strength (default 2). In each imputation, the cohort rate is itself drawn from a leave-one-participant-out Beta posterior with a uniform Beta(1,1) prior and the other participants' observed successes and failures. If no other participant in that cohort has observed data for that codec, the posterior uses observations from the other cohorts; if none exist, it remains Beta(1,1). This avoids treating an estimated cohort rate as known and avoids using a participant's own observations twice. A participant with no observed items for a codec therefore falls back to the drawn cohort rate. At least one eligible observed response per codec is required to anchor the overall model.

For each missing item, the imputation probability is:

\[
p_{miss,23}=\operatorname{clip}(\hat p_{i,23}+\delta_{common}+\delta_{diff}/2,0,1)
\]

\[
p_{miss,24}=\operatorname{clip}(\hat p_{i,24}+\delta_{common}-\delta_{diff}/2,0,1)
\]

- Common shift moves the predicted missing-response recall probability equally for both codecs.
- Differential shift is the additional Compact23-minus-Control24 risk difference among missing outcomes. A negative value is adverse to Compact23.
- The zero/zero cell is the missing-at-random reference conditional on this cohort/participant shrinkage model.

The default grid uses common shifts of -30, -20, -10 and 0 percentage points and differential shifts from -50 to +50 points in 10-point steps. The report also summarises whether any cell with non-positive common and differential shifts fails the non-inferiority criterion, and identifies the lowest lower bound among those cells. This diagnostic is deliberately separate from the MAR reference cell: a passing zero-shift result must not be presented as robust when adverse cells fail. Users may provide a wider or finer grid. Probabilities are clipped to [0,1], so the effective shift can be smaller near the boundaries.

## Multiple imputation and inference

For each grid cell, the tool creates 100 Bernoulli-imputed complete datasets by default. Each imputation draws the leave-one-participant-out cohort-rate posterior as well as the missing binary outcomes, propagating uncertainty in both the imputation probabilities and the missing outcomes. The same random-number stream is reused across grid cells (common random numbers) to make comparisons less noisy. The participant's imputed codec score is the number of observed plus imputed successes divided by their planned assignments for that codec.

For each imputation:

1. Calculate each participant's Compact23-minus-Control24 score difference.
2. Average the eight participant differences within each content cohort.
3. Calculate the overall mean cohort difference and its within-imputation variance (the sample variance of cohort estimates divided by the number of cohorts).

Rubin's rules combine the within- and between-imputation variance. A one-sided 95% Student-t lower bound is calculated; its degrees of freedom are capped at the number of independent content cohorts minus one. Non-inferiority at margin M is supported in a grid cell only when the lower bound is greater than -M.

The available-item paired estimate is also reported as a comparator, using only eligible participants with at least one observed item under each codec. It is not the tipping-point result.

## Tipping-point definition

For each common shift, start at differential shift zero. Move through increasingly adverse negative differential shifts. The tipping point is the interval between:

- the last tested differential shift where the lower confidence bound remains above -M; and
- the first more-adverse tested shift where it is at or below -M.

A linear interpolation between those two bounds is reported as an approximate crossing, not as a precisely identified behavioural threshold. If non-inferiority is already unsupported at zero shift, the result is not_established_at_reference. If the bound never crosses within the tested range, the result is not_tipped_within_tested_range. Always inspect the full grid and the sensitivityDiagnostics summary. A MAR reference pass is not a robustness claim.

## Reproduction

    node --test tests/mnemonic-compact23-recall-tipping.test.mjs
    node experiments/mnemonic/compact23-recall-tipping.mjs PATH/TO/researcher-only/study-key.json PATH/TO/recall-summary.json --out recall-tipping-point.json --margin 0.10 --imputations 100 --seed 20261230

Optional sensitivity controls are --prior-strength, --common-shifts and --differential-shifts; comma-separated numbers are interpreted as risk differences, not percentages (for example -0.20 means -20 percentage points). The default common-shift grid is -0.30,-0.20,-0.10,0 and the default differential-shift grid is -0.50 through +0.50 in 0.10 steps. The differential grid must include zero and at least one negative value; the common grid must include zero.

## Limitations and safeguards

- The 10-point non-inferiority margin remains a planning assumption, not a justified final margin.
- The two-pseudo-item shrinkage model is intentionally simple. It does not model participant covariates, story difficulty beyond the cohort mean, or informative reasons for non-response.
- The pattern-mixture shifts are assumptions, not estimates learned from the missing responses.
- Bernoulli multiple imputation and Rubin pooling quantify imputation uncertainty under the specified model; they do not make an MNAR model identifiable from observed data.
- Report the complete grid, the available-item comparator, observed/missing counts by codec, and the input digests.
- Do not claim cryptographic security, mnemonic superiority or generalisation from this analysis.
- No recruitment or expanded participant packets are authorised by this tool. The original feasibility protocol remains frozen pending separate design review and approval.
