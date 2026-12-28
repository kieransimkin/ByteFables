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

## Precision follow-up (report schema v2)

The completed v1 exploratory artifact is retained as historical evidence: main commit `b99539c4ece7664fbc783014cb7c93980edaa4b3`, [workflow run 52044843491](https://github.com/kieransimkin/ByteFables/actions/runs/52044843491), [artifact 17950421624](https://github.com/kieransimkin/ByteFables/actions/runs/52044843491/artifacts/17950421624), archive digest `sha256:a93f9057d713adcc9721f78fc9b9487eb98f477b1224089a4c6e80a353e3e61b` (GitHub-reported, not independently recomputed here).

Schema v2 replaces clipped Wald intervals with pointwise 95% Wilson score intervals, including the compatibility flag. At 0/100 declarations the upper limit is about 3.7%, not zero. The plug-in Monte Carlo standard error remains descriptive and may be zero at an endpoint. These are not simultaneous intervals or study confidence bounds.

The default v2 seed schedule assigns disjoint nonzero 32-bit seeds to each replication's data and imputation streams within a grid; fixed matrix-job offsets keep the six precision jobs disjoint. Zero- and oracle-shift estimates intentionally use paired simulations and imputation seeds. The legacy seed schedule is available through `--seed-strategy legacy-v1` for historical comparison; the report format and intervals still use v2.

The separate precision workflow evaluates 48 and 96 content cohorts and all three candidate margins, using 1,000 replications and 30 imputations per condition, with all five missingness scenarios. Each of the six cells runs independently and uploads a complete JSON report. It is a targeted precision check, not the full six-cohort grid or proof of calibration. At a true 5% declaration rate the nominal Monte Carlo standard error at 1,000 replications is about 0.69 percentage points. No margin, sample size or estimand is selected; no recruitment is authorized.


### Completed high-precision all-assigned MI calibration

All six cells completed in [run 52189346555](https://github.com/kieransimkin/ByteFables/actions/runs/52189346555) at commit `4c686efc390154252b58d2209c618d05e214ac2a`. The [collector run 52190103886](https://github.com/kieransimkin/ByteFables/actions/runs/52190103886) verified all six original ZIPs and regenerated the summary. The compact [result ledger](../research-paper/compact23-mi-precision-results-v1.json) records selected event counts and original receipts. Each rate has denominator 1,000; there are 60,000 generated datasets across six cells, five missingness mechanisms and two truth conditions. Oracle and zero-shift estimates share datasets.

| Cohorts | Margin (pp) | MCAR boundary false NI | Codec-MAR boundary false NI | MCAR interior declaration | Codec-MAR interior declaration | Differential MNAR boundary zero-shift | Differential MNAR boundary oracle |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 48 | 5 | 2.9% | 2.5% | 27.2% | 23.7% | 94.8% | 1.4% |
| 48 | 10 | 3.7% | 3.2% | 74% | 70.9% | 96.7% | 2.2% |
| 48 | 15 | 3.8% | 3.4% | 97.4% | 97.7% | 97.9% | 3% |
| 96 | 5 | 2.4% | 2.3% | 49.4% | 45.2% | 100% | 1.3% |
| 96 | 10 | 3.5% | 3.3% | 96.4% | 95.1% | 100% | 1.3% |
| 96 | 15 | 4.6% | 3% | 99.9% | 100% | 99.8% | 2.9% |

The zero-shift differential-MNAR model produces 94.8–100% false non-inferiority at the boundary, worsening with cohort count in every tested margin. Its oracle diagnostic reduces false declarations to 1.3–3.0%, but requires latent simulator information, not a real-world correction. Equal failure-dependent MNAR at 96 cohorts and a 15-point margin has 7.2% boundary false declarations (pointwise Wilson interval excludes 5%), so even equal selection warrants scrutiny. MCAR and codec-dependent MAR show conservative point estimates in all cells (2.3–4.6% combined). At 10 points, the all-assigned interior declaration rises from 74.0% to 96.4% under MCAR and 70.9% to 95.1% under codec-MAR as planned participants rise from 384 to 768. Interior truth varies by margin, so comparisons across margins are not fixed-alternative power comparisons.

These results support evaluating predeclared missing-outcome sensitivity regions and assumption-free worst-case bounds rather than simply adding participants. Do not call the misspecified MNAR interior declaration rate valid power. No empirical recall claim, selected margin, sample-size recommendation, or recruitment authorization follows. Preserve the original archive durably; the collector artifact is time-limited.
