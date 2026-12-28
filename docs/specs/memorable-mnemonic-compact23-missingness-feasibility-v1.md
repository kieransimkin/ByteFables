# Compact23 missingness feasibility envelope (draft)

The completed 126,000-trial clipped-model calibration showed that reducing missingness is essential for useful all-assigned, arbitrary-missing-outcome inference. This deterministic envelope separates identification loss from sampling uncertainty without running another Monte Carlo matrix.

Let m23 and m24 be missing fractions, and r23 and r24 be success rates among observed outcomes, using the same assigned-item weights as the all-assigned estimator (equal cohorts, equal participants within cohorts, equal items within participant and codec). When each participant has equal numbers of assigned items per codec, constant across participants, these coincide with pooled item rates. The sharp lower endpoint is

    L = (1-m23)*r23 - (1-m24)*r24 - m24.

For equal missing fractions m and observed contrast d=r23-r24, this is L=(1-m)*d-m. No assumptions are made about the missing binary outcomes. This is a hypothetical realized-data calculation, not an expected effect or a missingness mechanism.

For each candidate margin M and cohort count C, compute the threshold T such that a sharp lower endpoint mean must exceed T to declare non-inferiority.

* Hoeffding: T = -M + sqrt(2 log(1/alpha)/C).
* Chernoff KL: transform to [0,1], set q=(1-M)/2 and solve C KL(p||q)=log(1/alpha), p>q, then T=2p-1.
* Fixed affine-bet mixture: with the production fixed fractions f and equal weights, solve mean_f[(1-f+f*p/q)^C]=1/alpha, then T=2p-1. For fixed observed cohort mean p, the arithmetic-geometric mean inequality maximizes each product at constant cohort endpoints; therefore this is the most optimistic threshold. Heterogeneous cohort endpoints can require a higher mean. This is a necessary condition, not sufficient for the actual mixture decision.

If even the complete-data observed contrast d does not exceed T, no symmetric missingness budget is available. Otherwise the strict ceiling is

    m < (d-T)/(1+d).

The denominator is positive whenever d>T is possible. A null ceiling means infeasible even at zero missingness, not a zero-tolerance design recommendation. Equality does not pass. Discrete outcome counts and numerical rounding are not modelled. The Hoeffding and KL thresholds depend only on the mean, whereas the mixture's threshold is a best-case limit, not a power calculation.

## Run

    node experiments/mnemonic/compact23-recall-missingness-feasibility.mjs --cohorts 24,48,64,96 --margins 0.05,0.10,0.15 --out feasibility.json

The grid compares observed half-margin loss, observed equality and observed five-point benefit. These are hypothetical observed contrasts, not true population differences. The audit of missingness can inform prospective protocol design, but these envelopes must not be used to change eligibility, recruitment, stopping or outcomes after inspecting responses. No selected margin, estimator, sample size, acceptable missingness target, human data or authorization. Actual power requires a separate approved design calculation. All existing frozen codec behavior is unchanged.
