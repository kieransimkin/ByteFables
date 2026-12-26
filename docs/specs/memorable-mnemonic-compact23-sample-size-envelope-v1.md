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


## Completed available-item envelope (26 December 2026)

The 1,000-replication CI envelope completed successfully in [workflow run 52011684017](https://github.com/kieransimkin/ByteFables/actions/runs/52011684017), from source commit \`5a3363fe2ff8b5189ba634a53ac09d574e14021c\`. The \`compact23-recall-design-envelope\` artifact (17937192208) was downloaded and inspected. The following figures are for 48 content cohorts / 384 planned participants, a 10-point margin and a true -5-point difference.

| Candidate design / missingness | Boundary false non-inferiority | Interior power |
|---|---:|---:|
| 12-story bank, 6 per participant; MCAR | 4.4% (95% MC interval 3.1–5.7%) | 74.4% (71.7–77.1%) |
| 8-story bank, 8 per participant; MCAR | 5.9% (4.4–7.4%) | 80.5% (78.0–83.0%) |
| 8-story bank, 8 per participant; codec-dependent MAR | 4.2% (3.0–5.4%) | 81.9% (79.5–84.3%) |
| 8-story bank, 8 per participant; equal failure-dependent MNAR | 6.7% (5.2–8.2%) | 81.5% (79.1–83.9%) |
| 8-story bank, 8 per participant; differential failure-dependent MNAR | 97.6% (96.7–98.5%) | 100% apparent declaration rate; invalid under severe boundary failure |
| 16-story bank, 8 per participant; MCAR | 4.5% (3.2–5.8%) | 83.9% (81.6–86.2%) |

The grid's first tested point satisfying the *point-estimate* criteria of boundary false-declaration rate at most 5% and interior power at least 80% was 80 cohorts for the 8×8 MCAR case, 48 cohorts for 8×8 codec-dependent MAR, and 48 cohorts for 16×8 MCAR. These are grid observations, not confidence-certified sample-size recommendations. No tested cohort count met both point criteria under equal or differential failure-dependent MNAR.

Most importantly, increasing sample size did not repair differential-MNAR bias. For the 8×8 design at the 10-point boundary, the available-item estimator's false non-inferiority declaration rate rose from 81.0% at 24 cohorts to 89.4% at 32, 97.6% at 48 and 99.9% at 96. The nominally impressive power under this mechanism is meaningless because the estimator is severely miscalibrated. More data made the biased conclusion more certain.

These results are synthetic and conditional on the stated DGP. They do not establish real-world missingness prevalence or justify the margin. The available-item estimator remains a candidate primary estimand only under defensible missing-at-random assumptions; the all-assigned pattern-mixture analysis is a separate sensitivity estimand and is calibrated separately.
