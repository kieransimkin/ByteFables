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


## Additional fixed-sample confidence bounds

The analysis retains Hoeffding as the existing benchmark and reports two alternatives separately. Let X be the cohort lower endpoint transformed from [-1,1] to [0,1], p its sample mean, q a hypothesised upper bound on the arithmetic mean of the expectations. Independent cohorts need not be identically distributed.

- **Chernoff KL inversion:** for p > q, the bounded-variable upper-tail probability is at most exp(-C KL(p || q)). This follows by bounding each exponential moment by the chord joining 0 and 1, then using concavity of the logarithm of the resulting affine moment bound across cohorts. Invert at alpha and transform back to [-1,1].
- **Fixed affine-bet mixture:** use eight predeclared fractions f, each in (0,1), and equally average the products of factors (1-f+f X/q). Under the null, independence and the arithmetic-geometric mean inequality bound the expectation of every product by 1, since the average expected X is at most q. Markov's inequality bounds the mixture rejection probability at alpha; inversion gives a monotone lower confidence limit. This method can exploit low between-cohort variation without fitting a missingness model.

All three limits target the expected lower endpoint, hence conservatively bound the expected full-data contrast. They are individually valid under independent bounded cohorts; selecting the largest observed limit at nominal alpha is not justified without multiplicity control. There is no automatic method selection.

## Paired calibration

The new calibration workflow tests 48 and 96 cohorts, all three candidate margins, five existing missingness scenarios plus low missingness and complete data, at boundary, half-margin interior and zero-loss generating shifts. Each cell uses 1,000 synthetic replications; all three methods use identical trial data. The generator also returns a realized aggregate contrast from already-generated binary outcomes (no RNG changes), which is used only to assert exact containment in the sharp interval. Confidence-limit coverage is separately reported against the nominal generating parameter and finite-cohort expected contrast; clipping can make the former differ from the actual expected contrast. Neither finite-sample expected-contrast coverage nor the nominal boundary is an exact formal calibration target in this simulator.

The report records declaration rates and pointwise Wilson Monte Carlo intervals, mean sharp interval widths, mean confidence penalties and realized truth containment. No numerical results are claimed until CI artifacts are verified; no margin, confidence method, sample size or human-study design is selected.

    node experiments/mnemonic/compact23-recall-bounds-calibration.mjs --cohorts 48 --replications 1000 --out bounds-calibration.json


## Exact population target calibration (separate synthetic DGP)

The historical clipped model is retained as the default, with its original arithmetic and random draws. The additional `exact-additive-v1` model narrows the Control24 probability to 0.4 + 0.2 times the logistic latent baseline. Its treatment heterogeneity consists of three independent, symmetric, mean-zero bounded effects (0.025 times tanh of the standardized normal cohort, participant and item effects). For shifts between -0.30 and +0.30 the treatment probability is inside [0.025, 0.975], so the treatment shift is never clipped.

Because the assignment balances codec counts within each position, and baseline latent effects have the same distribution across assignments, the expected baseline contribution cancels in the arithmetic cohort contrast. The bounded treatment effects each have expectation zero by symmetry. Hence the expected full-data population contrast is exactly the configured shift under this idealized DGP, even when outcomes are subsequently hidden by any of the seven missingness scenarios. Realized outcomes and finite-cohort conditional expectations remain separate diagnostics. As in any Monte Carlo simulation, pseudorandom draws approximate the specified random laws.

The model intentionally has a narrower baseline recall distribution than the original; the `baseRate` input is a logistic location parameter, not the actual marginal baseline recall rate. This exact-target model is a complementary calibration case, not evidence of real-world recall distributions. Boundary declarations now test the exact synthetic population null; coverage of that target is explicitly reported. No margin or confidence method is selected.

The separate workflow runs 500 replications per truth condition at 48 and 96 cohorts, all seven missingness scenarios, and the 10-point candidate margin (21,000 paired trials). This is an exploratory exact-target check; the other margins remain available through the CLI.

    node experiments/mnemonic/compact23-recall-bounds-calibration.mjs --cohorts 48 --margins 0.10 --replications 500 --truth-model exact-additive-v1 --out exact-bounds-calibration.json

Results must be verified before use in the manuscript.


## Research-run orchestration and evidence validation

Routine pull requests and changes on main now run a focused calibration regression workflow. The three full MI precision, clipped bounds and exact bounds workflows remain available through manual dispatch, rather than repeatedly launching expensive research matrices on every related edit. Existing queued or running experiments are unaffected; no run is cancelled by this change. Workflow names, full-run settings and artifact formats are preserved.

The bounds evidence collector triggers on successful full clipped or exact bounds runs and also supports manual dispatch with a completed run ID. It checks source metadata, both expected original ZIPs and their SHA-256 receipts, validates the complete cohort/margin/scenario/truth grid, recomputes pointwise Wilson intervals, checks realized-truth containment and complete-data interval collapse, and distinguishes exact population coverage from nominal clipped-model coverage. It emits a deterministic archive with original ZIPs, full validated JSON and generated Markdown declaration tables. It never executes artifact code. Archive output is time-limited and requires independent durable storage.

For runs completed before the collector reaches main, dispatch it manually with the existing run IDs (clipped: 52196048369 or 52196736364; exact: 52196736418). These are source-run references, not claims that results are complete. No research results or human-study decisions are inferred from partial artifacts.


## Completed clipped-model experiment

See [the measured results and source receipts](../research-paper/compact23-bounds-selected-results-v1.json) and [manuscript](../research-paper/manuscript.md). The 126,000-trial matrix reported complete realized-truth containment and zero nominal-boundary declarations for all three methods. Hoeffding and KL had zero declarations throughout; the mixture was useful only in the low-missingness or complete-data scenarios. The separate exact-population experiment completed successfully; see [its verified selected results](../research-paper/compact23-exact-bounds-results-v1.json). This result is not a selection of the mixture or a registration decision.


### Lightweight frozen-codec integration CI

The historical recall-study workflow previously regenerated all research sensitivity artifacts on pushes, including manuscript edits. Automatic PR and main checks now run only bounded synthetic packet/allocation/scorer integration and focused regression tests. The original full-research settings, workflow name and artifact names are retained in a separate job enabled only by manual dispatch (the `full_research` input defaults to true). No existing run or artifact is cancelled or deleted. A three-cohort real-codec smoke exercises partial, blank, late and absent responses through the scorer, outcome-blind audit, identification bounds, versioned recovery endpoints and minimal MI grid; no raw packets or participant data are uploaded. The focused regression workflow also includes the new missingness feasibility tests. Numerical research outputs remain subject to their separate evidence review.


### Completed exact-population experiment

The exact-additive model reported all 21,000 realized contrasts contained and exact population coverage in all trials for each method, with no declarations in the 7,000 boundary trials per method. The mixture declared in 90.8% of zero-loss low-missingness trials and 47.4% of complete-data half-margin-loss trials at 96 cohorts. Other methods made no declarations. These are conditional synthetic results; zero observed false declarations does not prove zero error probability. No design is selected.
