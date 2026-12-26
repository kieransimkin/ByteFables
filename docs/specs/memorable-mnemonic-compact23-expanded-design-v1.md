# Compact23 expanded delayed-recall design and repeated-measures analysis

**Status:** design and simulation research only. No human observations have been collected. The existing four-story protocol remains frozen as the feasibility baseline; this document does not replace or silently amend its participant packets.

## Objective

Test whether a balanced incomplete-block design can improve the precision of the Compact23-versus-Control24 delayed-recall comparison without increasing the number of participants per independent content cohort. The design varies both the number of distinct synthetic stories in a cohort and the number each participant studies.

The current design has eight participants and four stories per cohort. Every participant studies all four stories, two under each codec, for eight minutes at 120 seconds per story. The expanded candidates keep eight participants per cohort but use a larger story bank and/or more stories per participant.

## Balanced incomplete-block construction

For a candidate design let:

- K be the number of distinct synthetic stories in a content cohort.
- S be the number of stories each participant studies.
- There be eight participants per cohort, arranged as four pairs.
- K be divisible by four, S be even and no larger than K, and q = 4S/K be a positive integer.

The four blocks start at cyclic offsets 0, K/4, K/2 and 3K/4. Each block is assigned to two participants. The paired participants receive the same story at each position but opposite codec assignments. Within each participant, codec assignment alternates by position, giving exactly S/2 stories per codec.

This construction guarantees:

1. Every participant studies S distinct stories, with equal allocation to Compact23 and Control24.
2. Every story appears exactly q times under each codec within its cohort.
3. Every story-position cell is assigned once to each codec.
4. Every presentation position has four Compact23 and four Control24 exposures.
5. There are eight participants per cohort regardless of K and S.

Candidate configurations:

| Design | Story bank K | Stories per participant S | Appearances per story per codec q | Learning time per participant |
|---|---:|---:|---:|---:|
| Current baseline | 4 | 4 | 4 | 8 min |
| Larger bank, same burden | 8 | 4 | 2 | 8 min |
| Six-story session | 12 | 6 | 2 | 12 min |
| Eight-story session | 8 | 8 | 4 | 16 min |
| Larger bank, eight-story session | 16 | 8 | 2 | 16 min |

The design generator validates the balance conditions rather than assuming them.

## Primary repeated-measures estimator

The primary simulated estimator is a participant-paired available-item contrast:

1. For each participant, calculate mean exact-word recall for the observed Compact23 items and mean exact-word recall for the observed Control24 items.
2. Subtract the Control24 mean from the Compact23 mean.
3. Retain the participant if at least one item was observed in each codec. A skipped item is missing, not an incorrect response; an explicitly blank submitted response remains an attempted failure.
4. Average participant contrasts within each content cohort.
5. Treat the content cohort, not each story response, as the independent unit for inference. Across cohorts, calculate a one-sided 95% Student-t lower confidence bound. Non-inferiority at margin M is concluded only when that bound is greater than -M.

This preserves the within-participant pairing and avoids pseudoreplication from treating repeated story responses as independent volunteers. The balanced story/codec/position schedule cancels story and position main effects in the complete data. The paired estimator uses available responses under the simulation's missing-completely-at-random assumption. It is not robust to missingness that depends on recall success or codec; that needs a separate sensitivity analysis before preregistration.

A complete-case participant-paired estimator, which excludes a participant if any of their S items is missing, is simulated as a comparator. It is not the preferred analysis because the probability of a fully observed session decreases as S increases.

A second sensitivity estimator computes a conservative worst-case bound: missing Compact23 items are scored as failures, missing Control24 items as successes, and a participant lost to attrition is assigned the same adverse bound. This is not the expected outcome or preferred primary estimator; it shows how much evidence remains if no assumption about missing outcomes can be trusted. The available-item estimator must not be used as confirmatory evidence unless the missingness assumptions are defensible.

## Simulation assumptions

The simulation uses binary exact-word recall outcomes and makes all assumptions explicit:

- Baseline Control24 recall probability: 0.60.
- True Compact23 risk differences: 0 and -0.05.
- Non-inferiority margin: 0.10; one-sided alpha: 0.05.
- Independent content cohorts: 4, 8, 12, 16, 24, 32 and 48 (32–384 planned participants).
- Participant baseline logit SD: 0.7; story baseline logit SD: 0.5.
- Participant-specific codec effect SD: 0.04 probability points.
- Story-specific codec effect SD: 0.04 probability points.
- Cohort-specific codec effect SD: 0.02 probability points.
- Participant attrition/ineligibility: 15%; item-level missingness: 2%, independent of outcome and codec.
- Position-related baseline decline: 0.01 probability points per additional story position; participant-specific fatigue-slope SD: 0.005.
- Study time: 120 seconds per story.
- 1,500 Monte Carlo replications per design/scenario.

The fatigue terms are deliberately synthetic sensitivity assumptions. The position schedule balances codecs at every position, so a common order effect does not systematically favour either codec. The participant-specific fatigue slope can still contribute variance.

## Interpretation and safeguards

- Compare designs at the same number of participants per cohort and the same number of independent cohorts.
- Report both planned participant count and story exposure count. More stories per participant increase burden even when volunteer count is unchanged.
- Report the complete-case and available-item estimators side by side. A power gain caused only by a different missing-data assumption is not evidence of a better design.
- Do not treat story exposures as independent participants.
- Keep exact ordered-word recall as the primary outcome for this comparison. Strict byte recovery and checksum acceptance remain separate secondary outcomes; successful recall is not a cryptographic security proof.
- The 10-point margin is a planning scenario inherited from the earlier sensitivity work, not a justified or selected clinical/practical margin.
- Do not recruit participants or issue the expanded packets until the design, margin, missing-data assumptions, participant burden, consent and data-retention arrangements have been reviewed and approved.

## Reproduction

    node --test tests/mnemonic-compact23-recall-expanded.test.mjs
    node experiments/mnemonic/compact23-recall-expanded.mjs --replications 1500 --seed 20261228 --out recall-expanded-sensitivity.json

The output is synthetic design-planning evidence only, not a human result or final sample-size justification. To stress-test missingness, run `node experiments/mnemonic/compact23-recall-expanded.mjs --missingness --replications 1000 --seed 20261229 --out recall-missingness-sensitivity.json`. This compares MCAR, failure-dependent missingness and Compact23-dependent missingness at the non-inferiority boundary and under no recall loss, reporting the complete-case, available-item and worst-case estimators.
