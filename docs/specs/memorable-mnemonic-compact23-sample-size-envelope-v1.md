# Compact23 multi-margin sample-size envelope

**Status:** synthetic design-planning analysis only. The non-inferiority margin and primary estimand remain unresolved. This document does not select a sample size or authorise recruitment.

## Why this analysis exists

The previous design comparison treated a 10-percentage-point margin as a planning scenario and reported about 83.7% available-item power for the 8-story / 8-per-participant design at 48 content cohorts (384 planned participants), under a true -5-point difference. The subsequent missingness-model calibration showed that the all-assigned sensitivity estimator and the eligible available-item candidate are different estimands, and that differential outcome-dependent missingness can defeat a MAR reference.

The new envelope does not choose a margin. It evaluates several plausible margin values independently, with separate boundary simulations for each one, and compares the same candidate designs under distinct missingness mechanisms.

## Estimand and methods

The primary candidate is the eligible available-item participant-paired estimand already described in the expanded-design protocol: each participant contributes a Compact23-minus-Control24 mean exact-word recall contrast if at least one item is observed under each codec; contrasts are averaged within content cohort; content cohort is the independent unit for the one-sided Student-t lower confidence bound.

Complete-case participant pairs and the extreme worst-case missing-data bound are comparators. The all-assigned pattern-mixture estimator remains a separate sensitivity estimand. This envelope does not estimate its sample size and does not conflate its power with primary-estimator power.

## Candidate designs

- 12-story bank, 6 stories per participant (12-minute learning burden).
- 8-story bank, 8 stories per participant (16-minute learning burden).
- 16-story bank, 8 stories per participant (16-minute learning burden).

All designs retain eight participants per content cohort, four exposures per codec for each participant, balanced incomplete-block allocation, and 120 seconds per story.

## Margin and sample-size grid

- Candidate margins: 5, 7.5, 10, 12.5 and 15 percentage points. These are sensitivity values, not recommendations.
- Fixed interior alternative: Compact23 minus Control24 = -5 percentage points. At a 5-point margin this is exactly the null boundary; larger margins place it inside the non-inferiority region.
- For every margin, a separate boundary simulation uses true difference = -margin to estimate false non-inferiority declaration probability.
- Candidate independent content cohorts: 24, 32, 48, 64, 80 and 96 (192–768 planned participants).
- Also simulate a no-loss alternative (true difference = 0) to show how much power depends on the assumed effect.
- One-sided alpha = 0.05; target power for exploratory sizing = 80%; 1,000 replications in the CI run.
- Baseline Control24 recall = 0.60; 15% participant attrition; 2% base item missingness; 120 seconds per item.

## Missingness scenarios

1. **MCAR:** item and participant missingness independent of codec and latent recall outcome.
2. **Codec-dependent MAR:** Compact23 has eight percentage points more item missingness, independent of latent recall outcome.
3. **Equal failure-dependent MNAR:** an incorrect latent response has a 25-point additional chance of being missing under both codecs.
4. **Differential failure-dependent MNAR:** an incorrect Compact23 response has a 35-point additional chance of being missing; an incorrect Control24 response has a 10-point additional chance.

The last two are deliberate stress conditions. The available-item estimator is not protected against selection on unobserved recall success. More participants may narrow a biased confidence interval without repairing the bias; report boundary false-declaration rates alongside power.

## Reported outputs

For every design, missingness mechanism, margin and cohort count, the machine-readable report includes:

- boundary false non-inferiority rate, Monte Carlo standard error and approximate 95% Monte Carlo interval;
- interior power at the fixed -5-point alternative, with Monte Carlo uncertainty;
- power at no recall loss;
- complete-case and worst-case comparator results;
- mean estimated contrast and mean participants contributing per cohort;
- the first tested cohort count whose estimated primary boundary rate is at most 5% and whose estimated interior power is at least 80%, where such a cell exists.

That final quantity is an exploratory grid lookup, not a confidence-certified recommendation. It must not be reported as the required sample size.

## Limitations and decision gates

- The 5–15 point margin grid is not a substitute for a practical justification. A statistician and relevant stakeholders must choose or reject the margin before registration.
- The eligible available-item estimand is still a candidate, not an approved primary estimand.
- Participant attrition is simulated as loss of a participant. Timing-window and protocol-ineligibility mechanisms are not separately represented in this first envelope.
- The all-assigned pattern-mixture sensitivity estimator has only been calibrated at 48 cohorts so far. Its power and boundary calibration across cohort counts must be studied separately before any final sample-size decision.
- The outcome-dependent missingness cases show model stress, not estimates of real-world missingness prevalence.
- These are synthetic outcomes, not human variance estimates. No human observations have been collected.
- Independent statistical review, ethics/governance approval, participant materials, data governance and protocol registration remain outstanding.

## Reproduction

    node --test tests/mnemonic-compact23-recall-design-envelope.test.mjs tests/mnemonic-compact23-recall-expanded.test.mjs
    node experiments/mnemonic/compact23-recall-design-envelope.mjs --replications 1000 --seed 20261231 --out recall-design-envelope.json
