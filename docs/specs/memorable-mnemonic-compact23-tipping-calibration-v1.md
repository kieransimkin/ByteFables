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


## Completed 2,000-replication calibration (26 December 2026)

The frozen CI run used 2,000 replications, 30 imputations, 48 cohorts / 384 planned participants, seed 20261231, baseline 0.60, prior strength 2 and margin scenario 0.10. It completed successfully in [workflow run 52005055625](https://github.com/kieransimkin/ByteFables/actions/runs/52005055625); artifact 17934038136 is retained by Actions for 90 days. The committed aggregate summary is compact23-recall-tipping-calibration-v1.json.

| Scenario / condition | False non-inferiority at boundary | Lower-bound coverage |
|---|---:|---:|
| MCAR, zero shift | 3.70% | 96.30% |
| Codec-dependent MAR, zero shift | 3.15% | 96.85% |
| Equal outcome-dependent MNAR, zero shift | 4.20% | 95.80% |
| Equal outcome-dependent MNAR, oracle shift | 3.05% | 96.95% |
| Differential MNAR, zero shift | 96.80% | 3.20% |
| Differential MNAR, oracle shift | 2.00% | 98.00% |
| Low-ability attrition MNAR, zero shift | 3.25% | 96.75% |
| Low-ability attrition MNAR, oracle shift | 3.40% | 96.60% |

The MAR boundary rates are mildly conservative in these simulated conditions. The differential-MNAR zero-shift failure is severe: the model can declare non-inferiority when the true difference is at the margin. The oracle shift restores calibration because it supplies the latent missing-outcome contrast; it is not available to researchers analysing actual missing data.

At the interior -5-point alternative, the all-assigned estimator's non-inferiority declaration rates were 74.8% (MCAR), 70.2% (codec-dependent MAR), 72.5% (equal MNAR zero shift), 70.15% (equal MNAR oracle shift), 100% (differential MNAR zero shift, invalid due severe bias), 61.95% (differential MNAR oracle shift), and 78.8% / 79.95% (low-ability attrition zero/oracle). The 384-participant design is not thereby justified: the margin is not justified, and these power-like rates belong to the all-assigned sensitivity estimator, not the unresolved eligible available-item primary analysis.

The fixed-seed full-grid demonstration had a MAR-reference estimate of +0.57 points with a lower bound of -3.37 points (apparent non-inferiority), while the nearest oracle-shift cell (-0.20 common, -0.20 differential) estimated -7.53 points with a lower bound of -11.39 points (non-inferiority not established). Fifteen of 24 cells with non-positive shifts failed. This demonstrates why the full grid and tipping intervals are mandatory; a MAR-reference pass alone must not be reported as robust.
