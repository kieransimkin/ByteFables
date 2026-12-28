# Compact23 all-assigned partial-identification benchmark

Status: conservative sensitivity benchmark; no human observations or recruitment authorization. The frozen codec, vocabulary and primary-estimator candidate are unchanged.

## Motivation

The completed six-cell precision calibration (run 52189346555) demonstrated that larger samples do not correct bias from differential outcome-dependent missingness. The zero-shift reference declared false non-inferiority in 94.8–100% of boundary trials under that simulated mechanism. Simulator-only oracle shifts substantially reduced false declarations, but cannot be inferred from actual missing outcomes. The measured results and provenance are recorded separately in PR #78.

## Sharp finite-sample bounds

For each participant and codec, let S be the number of observed successes, M the number of missing assigned binary outcomes, and N the number assigned. Full-data recall proportion lies in [S/N, (S+M)/N]. Subtract the control upper endpoint from the Compact23 lower endpoint for the lower contrast, and subtract the control lower endpoint from the Compact23 upper endpoint for the upper contrast.

Average the participant endpoints within each content cohort, then average over cohorts. Both endpoints are attainable completions of the missing binary outcomes and therefore sharp for the realised all-assigned contrast, with no assumptions on their distribution. Unsubmitted and protocol-ineligible outcomes are missing; submitted blank attempts are observed failures. Entirely missing data yield [-1,1] without an imputation anchor.

## Population inference

For independent cohorts, each lower-endpoint cohort contrast lies in [-1,1] and is at most its full-data contrast. Hoeffding's inequality gives a conservative one-sided lower confidence bound:

    max(-1, mean(lower endpoints) - sqrt(2 * log(1/alpha) / C))

where C is the number of independent cohorts. This bounds the mean expected full-data contrast; within-cohort dependence is unrestricted. A non-inferiority declaration requires the confidence bound to be strictly greater than minus the candidate margin.

The finite-sample identification interval is not a confidence interval. Population inference requires independent cohorts, bounded outcomes, and a meaningful target population. This benchmark is expected to be conservative and can be uninformative even with large samples. It does not identify missing outcomes or repair unrepresentative sampling. No margin, sample size or primary estimand is selected.

## Usage

    node experiments/mnemonic/compact23-recall-tipping.mjs KEY.json SUMMARY.json --bounds-only --margin 0.10 --alpha 0.05

The ordinary tipping-point report also includes the benchmark. No raw response text or payload is emitted. Run the regression tests with:

    node --test tests/mnemonic-compact23-recall-tipping.test.mjs

The next step is operating-characteristic calibration under the existing MCAR/MAR/MNAR scenarios, alongside the model-based sensitivity estimator. No new simulation results are claimed here.
