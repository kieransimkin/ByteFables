# Compact23 delayed-recall study: design sensitivity analysis

**Status:** planning simulation only. There are no human observations and no final sample-size decision.

## Why this exists

The feasibility pilot has four independent content cohorts. Each cohort contains four public synthetic payloads and eight counterbalanced participant slots. A participant studies four stories (two per codec); across the eight slots, every payload appears once in every presentation position under each codec. The four-cohort pilot therefore plans 32 participants and 128 story exposures.

A confirmatory study must distinguish a genuinely acceptable reduction in recall from an inconclusive small pilot. Because the practical goal is fewer words without an unacceptable loss of delayed recall, a non-inferiority design is more appropriate than testing whether Compact23 is simply superior. The non-inferiority margin must be justified and fixed before recruitment; the 5, 10 and 15 percentage-point margins in this simulation are sensitivity scenarios, not recommendations.

## Design unit and estimand

A content cohort is one independently generated set of four synthetic stories and its eight counterbalanced forms. The cohort is the independent unit for the planning interval because participants in that cohort share the same story set. Each participant is a paired block: two stories are assigned to Compact23 and two to the 24-word control. Every participant is assigned four distinct payloads and never sees both encodings of the same payload.

For each participant with an eligible 22–26-hour delay and all four responses attempted, calculate:

    participant_delta = mean(exact ordered-word recall for Compact23)
                     - mean(exact ordered-word recall for control24)

Average participant deltas within each content cohort. Across independent cohorts, calculate a one-sided 95% Student-t lower confidence bound for the mean difference. For a predeclared margin M, declare non-inferiority only if:

    lower confidence bound > -M

An empty response is an attempted failure. A null response is missing. The simulated primary analysis is complete-pair: an absent/ineligible participant or any skipped item excludes that participant from the primary paired estimate, but missingness and attempted denominators must remain visible. The live scorer continues to report all-submitted and eligible item-level outcomes separately.

## Simulation model

Run from the repository root:

    node experiments/mnemonic/compact23-recall-design.mjs --replications 3000 --seed 20261226 --out recall-design-sensitivity.json

The script uses the exact eight-form counterbalancing function from the packet generator. It simulates binary exact-word recall outcomes; it does not simulate human stories, memory, language quality or cryptographic security.

Default sensitivity grid:

- Baseline control recall probability: 0.40, 0.60 and 0.80.
- True Compact23 risk differences: -0.15, -0.10, -0.05 and 0.00.
- Candidate margins: 0.05, 0.10 and 0.15.
- Independent content cohorts: 4, 8, 12, 16, 24 and 32 (32–256 planned participants).
- 8 participants, 4 distinct stories and 32 story exposures per cohort.
- Participant and item baseline random intercepts: standard deviations 0.7 and 0.5 on the logit scale.
- Participant-specific treatment heterogeneity: standard deviation 0.04 probability points.
- Story-specific codec-by-item treatment heterogeneity: standard deviation 0.04 probability points.
- Content-cohort treatment heterogeneity: standard deviation 0.02 probability points.
- Participant-level attrition/ineligibility: 15%; per-item missing response: 2%.
- 3,000 Monte Carlo replications; one-sided alpha 0.05.

For each participant and story, the control recall probability is generated from the baseline logit plus participant and item effects. The Compact23 probability adds the specified risk difference, cohort treatment shift, participant treatment shift and story-specific treatment shift, then is bounded away from zero and one. Responses are Bernoulli draws. A participant contributes to the primary paired estimate only if all four items are observed. The simulation aggregates paired participant differences within content cohorts, then evaluates the non-inferiority lower bound across cohorts.

The reported Monte Carlo standard error quantifies simulation noise only. It is not a standard error from human data. The risk-difference model, variance components, missingness assumptions and baseline rates are deliberately visible so they can be challenged rather than mistaken for measured facts.

## How to interpret the grid

- When the true difference equals the negative margin, the non-inferiority pass rate estimates the one-sided false-positive rate under that scenario; it should be near 5%, subject to Monte Carlo error and model assumptions.
- When the true difference is above the boundary, the pass rate is the scenario's estimated power.
- The -5 percentage-point scenario is intentionally close to the boundary for a 10-point margin.
- More cohorts add independent story sets; adding participants to the same four-story cohort does not provide the same protection against content-specific effects.
- The original four-cohort feasibility pilot is not expected to establish non-inferiority. It is intended to test packet usability, adherence, recruitment and variance assumptions.

## First reproducible sensitivity results

The default 3,000-replication grid completed in [workflow run 51993066822](https://github.com/kieransimkin/ByteFables/actions/runs/51993066822). Its compact committed results are in [compact23-recall-design-sensitivity-v1.json](../research-paper/compact23-recall-design-sensitivity-v1.json); the original workflow artifact ZIP SHA-256 is `3f670017be88a1a44f8692a96fa4aeb8e449eb134898c09e9e8ab4857493bbb0`.

A focused extension used 3,000 replications at a 10-point margin, baseline control recall 0.60 and candidate true differences of 0 and -0.05. It extended the grid to 128 cohorts; see [the extended committed results](../research-paper/compact23-recall-design-extended-v1.json) and the original artifact digest `4abff756fbcc0c13ad7ea90f0f05baef01eda7f1d5e1bbbac0adaf07084d4399`.

Under these assumptions:

| True Compact23 difference | Cohorts | Planned participants | Estimated non-inferiority power |
|---:|---:|---:|---:|
| 0 percentage points | 24 | 192 | 79.1% |
| 0 percentage points | 32 | 256 | 89.1% |
| -5 percentage points | 32 | 256 | 42.4% |
| -5 percentage points | 64 | 512 | 65.8% |
| -5 percentage points | 96 | 768 | 82.4% |
| -5 percentage points | 128 | 1,024 | 90.4% |

At the 10-point non-inferiority boundary (true difference -10 percentage points), the simulated pass rate remained close to the nominal 5% one-sided level. The model therefore behaves plausibly at the decision boundary. Monte Carlo standard errors for the displayed power estimates are approximately 0.005–0.009.

The practical implication is important: with this four-story-per-person design, a 10-point margin needs about 32 cohorts if the true recall difference is zero, but about 96 cohorts if Compact23 is actually five points worse. A five-point margin is substantially harder to establish. These are conditional simulation outputs, not participant findings or a final recruitment target. The 15-point margin can produce higher power, but must not be adopted merely to make the sample size manageable.

## Decisions required before a confirmatory study

1. Select and justify one non-inferiority margin using the practical value of a shorter mnemonic and the consequences of recall loss. Do not choose the margin after seeing treatment results.
2. Review whether the primary outcome should remain exact ordered-word recall or whether another endpoint is more appropriate. Keep byte recovery and checksum acceptance as separate secondary outcomes; do not conflate successful recall with cryptographic security.
3. Decide whether to retain the complete-pair cohort analysis or preregister a mixed-effects model using every eligible attempted item, with participant and item/content-cohort effects. Do not switch after inspecting outcomes.
4. Use pilot data only to estimate blinded nuisance parameters and packet feasibility; do not use an unblinded treatment effect to tune the confirmatory design.
5. Obtain appropriate ethics approval, informed consent and a data-retention plan before recruiting volunteers. Use only public synthetic payloads. Never ask participants to submit actual secrets or wallet backup phrases.

## Limitations

This simulation is not a formal power justification, a clinical claim, a security proof, or evidence that Compact23 is memorable. The assumed random effects and missingness are not estimated from participants. The simple risk-difference generator and cohort-level t interval may not capture all dependence or non-normality in a real study. A statistician should review the confirmatory estimand, margin, model and sample-size plan before preregistration. Human participation and independent analysis remain outstanding.

## Verification

    node --test tests/mnemonic-compact23-recall.test.mjs tests/mnemonic-compact23-recall-design.test.mjs
