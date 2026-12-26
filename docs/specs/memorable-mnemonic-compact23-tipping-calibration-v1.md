# Compact23 missingness-model operating-characteristic calibration

**Status:** synthetic calibration protocol and exploratory simulation only. No human observations have been collected. The output is not independent statistical review and does not authorise recruitment or preregistration.

## Purpose

The pattern-mixture tipping-point model is an all-assigned sensitivity analysis. It imputes skipped items, protocol-ineligible participants and participants with no submitted recall packet. This experiment checks the operating characteristics of the production implementation under known synthetic data-generating mechanisms.

It does not establish that the assumed missingness shifts are identifiable from real data. In particular, the oracle-shift conditions below are only available because the simulator knows the latent outcomes for every assigned item.

## Production implementation under test

The simulation calls analyzeRecallTippingPointCell from compact23-recall-tipping.mjs. This shares the production input validation, cohort/participant empirical-Bayes posterior draws, Bernoulli imputations, Rubin variance pooling, degrees-of-freedom cap and one-sided Student-t lower bound with the full tipping-point grid. The single-cell entry point avoids recalculating unused grid cells during Monte Carlo calibration.

## Synthetic design

- 8 stories per cohort; 8 participants per cohort; 8 stories per participant.
- Each participant receives 4 Compact23 and 4 Control24 items.
- Each story appears four times under each codec within a cohort.
- Candidate scale: 48 independent content cohorts / 384 participants.
- Baseline Control24 exact-recall probability: 0.60.
- Candidate non-inferiority margin: 0.10 (still unselected and unjustified).
- One-sided alpha: 0.05.
- Participant, story, cohort and treatment heterogeneity follow the distributions implemented in the simulator.
- Random attrition and timing/protocol ineligibility are represented as all-assigned missing outcomes.

## Missingness mechanisms

1. **MCAR:** item missingness independent of outcome and codec, plus random participant attrition.
2. **Codec-dependent MAR:** higher Compact23 item non-response, independent of latent recall outcome conditional on codec.
3. **Outcome-dependent MNAR:** failed recalls are more likely to be missing in both codecs.
4. **Differential outcome-dependent MNAR:** failed Compact23 recalls are more likely to be missing than failed Control24 recalls.
5. **Low-ability attrition MNAR:** participants with lower latent recall ability have a higher probability of not submitting.

For MAR, the zero-shift reference is the correctly specified sensitivity cell. For MNAR, zero-shift is a deliberately misspecified stress condition. The oracle-shift condition supplies the model with the simulator-known marginal difference between missing and observed outcome probabilities, decomposed into common and differential shifts. This is a diagnostic of the shift parameterisation, not a real-world estimator.

## Calibration targets and reported quantities

At the non-inferiority boundary (true difference = -M), the rate of declaring non-inferiority is the false non-inferiority rate. Under a correctly specified model it should be compatible with the one-sided 5% type-I error target.

At an interior alternative (true difference = -M/2), report one-sided lower-bound coverage against both the generating parameter and the finite-cohort expected contrast, plus non-inferiority declaration rate (power). Coverage should be compatible with 95%.

Every rate includes a Monte Carlo standard error and an approximate 95% Monte Carlo interval. Also report bias, average standard error, average lower bound and the simulator-known oracle shifts. These Monte Carlo intervals quantify simulation error only; they are not study confidence intervals.

## Interpretation safeguards

- A zero-shift MNAR result is intentionally misspecified and must not be used to judge the model's nominal type-I error.
- An oracle-shift result is not evidence that the shift can be estimated from observed participant data.
- If oracle-shift calibration fails, the additive shift model or its inferential pooling needs revision.
- If MAR calibration fails, do not use the current model as a calibrated sensitivity procedure.
- Finite-cohort coverage and generating-parameter coverage answer related but distinct questions; report both.
- A 2,000-replication CI run is still simulation evidence rather than independent statistical validation. Increase replications substantially and obtain independent statistical review before relying on calibration claims.
- Do not use the simulation to select or justify the 10-point margin. Do not conflate the all-assigned sensitivity estimand with the unresolved eligible-population primary estimand.

## Reproduction

    node --test tests/mnemonic-compact23-recall-tipping-calibration.test.mjs
    node experiments/mnemonic/compact23-recall-tipping-calibration.mjs --replications 250 --imputations 30 --cohorts 48 --seed 20261231 --out recall-tipping-calibration.json


## Full-grid differential-MNAR demonstration

The report also includes one fixed-seed full sensitivity-grid demonstration under differential outcome-dependent missingness. It contrasts the zero-shift MAR reference with the nearest oracle-shift cell and reports the tipping intervals and the number of non-positive-shift cells that fail non-inferiority. This checks that the ordinary user-facing grid can expose the failure mode that the zero-shift estimate conceals. The oracle cell remains a simulator-only diagnostic.
