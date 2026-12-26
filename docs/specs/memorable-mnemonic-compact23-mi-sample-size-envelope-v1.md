# Compact23 all-assigned MI sample-size envelope

**Status:** synthetic exploratory calibration only. No human observations have been collected. This analysis does not select a margin, primary estimand or sample size, and does not authorise recruitment.

## Purpose

The earlier 2,000-replication calibration assessed the production pattern-mixture multiple-imputation estimator at 48 content cohorts (384 planned participants). The multi-margin available-item envelope added several margins and cohort counts, but it did not calibrate the all-assigned MI sensitivity estimator across those sample sizes.

This analysis fills that gap. It calls the production \`analyzeRecallTippingPointCell\` implementation directly, preserving its leave-one-participant-out cohort-rate Beta posterior, participant/cohort shrinkage, Bernoulli imputations, Rubin pooling, degrees-of-freedom cap and one-sided Student-t lower bound.

## Design

- Balanced incomplete-block 8-story bank; each participant studies eight stories, four under each codec.
- Eight participants per independent content cohort; each story appears four times per codec per cohort.
- Candidate cohort counts: 24, 32, 48, 64, 80 and 96 (192–768 planned participants).
- Candidate margins: 5, 10 and 15 percentage points. These are sensitivity values, not recommendations.
- For each margin, boundary truth is \`-margin\`; the interior alternative is \`-margin/2\`.
- One-sided alpha = 0.05; baseline Control24 exact-recall probability = 0.60.
- CI envelope: 100 replications and 20 imputations per cell, with fixed seeds. This is a reproducibility and coarse operating-characteristic screen, not a precision calibration.

## Missingness conditions

The same five synthetic conditions from the production calibration are retained:

1. MCAR item missingness and random participant attrition.
2. Codec-dependent MAR item missingness.
3. Equal outcome-dependent MNAR missingness.
4. Differential outcome-dependent MNAR missingness.
5. Low-ability attrition MNAR.

At every boundary and interior point, the report includes the zero-shift reference. For MAR this is the correctly specified reference condition. For MNAR it is an intentionally misspecified stress test. MNAR also receives a simulator-only oracle-shift analysis using the known latent difference between missing and observed outcomes; this is a diagnostic of the imputation model, not an estimable input in a real study.

## Outputs

For each cohort count, margin, mechanism and truth condition, the JSON reports:

- false non-inferiority declaration rate at the boundary;
- non-inferiority declaration rate (power) at the interior alternative;
- Monte Carlo standard errors and approximate 95% intervals for declaration and lower-bound coverage rates;
- lower-bound coverage against both the generating parameter and finite-cohort expected contrast;
- mean estimate, bias, standard error and lower bound;
- oracle shifts and missing fractions, clearly marked as simulator-only diagnostics.

The full output is uploaded by CI as \`compact23-recall-mi-sample-size-envelope\`.

## Interpretation safeguards

- The all-assigned MI estimator is a sensitivity estimand, not the eligible available-item primary-estimator candidate.
- A zero-shift MNAR result is deliberately misspecified and must not be treated as nominal type-I calibration.
- Oracle-shift results are unavailable in real data; they do not establish identifiability of missing outcomes.
- The 100-replication CI envelope is noisy. It can identify gross instability, but small differences between cells need a larger run.
- The 5-, 10- and 15-point margins are not clinically or practically justified. No margin is selected.
- No sample-size recommendation follows from these simulations. Independent statistical review, ethics/governance approval and preregistration remain outstanding.

## Reproduction

    node --test tests/mnemonic-compact23-recall-mi-sample-size-envelope.test.mjs
    node experiments/mnemonic/compact23-recall-mi-sample-size-envelope.mjs --replications 100 --imputations 20 --seed 20261231 --out recall-mi-sample-size-envelope.json
