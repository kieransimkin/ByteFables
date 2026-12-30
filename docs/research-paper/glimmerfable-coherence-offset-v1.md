# GlimmerFable coherence offset diagnostic — 30 December 2026

## Verified preceding evidence

PR #237 merged at 7913937ea4f5acd693ad0bf243edcd89c7b5627f. Grouped quality run 52845819592 succeeded; downloaded artifact 18279003716, independently verified archive SHA-256 4f4ce07eda4f8480097ab21a8700c930c09946d5c8be697a46417a09b4df7b26, grouped-quality-diagnostic.json SHA-256 5e9863cb7b5b6270335424d609f205462a4528223a30a5b9c653176f153b8910. All six heads are reported below. Errors are group-macro mean absolute errors on normalized illustrative labels, lower is better.

| Head | Original model | Original median | Cyclic model | Cyclic median | Cyclic within-group order accuracy |
|---|---:|---:|---:|---:|---:|
| Cool | .205413 | .362500 | .220058 | .379808 | .857693 |
| Absurd | .203957 | .300000 | .242167 | .387019 | .706944 |
| Diligent | .122946 | .225000 | .161808 | .235577 | .741667 |
| Vivid | .185328 | .300000 | .190743 | .355769 | .858974 |
| Coherent | .190488 | .250000 | .237826 | .211538 | .869231 |
| Rhythm | .184919 | .312500 | .196754 | .283654 | .867949 |

Coherence is the only head with worse cyclic macro MAE than the median, beating it in only three of thirteen training groups despite strong within-group ranking. The diligence head has comparable pairs in only eight cyclic groups; the absurd head in twelve. Original split and cyclic results use different training sizes and groups. Reused assistant-authored illustrative labels and overlapping fits cannot establish human calibration or population effects.

Word-order probe run 52846467245 succeeded during this task. Downloaded artifact 18280421277, archive SHA-256 07ddcfe7ae59d308c61fbb3fb3db09b167482983e2daea245caa71c1cf52057c; word-order-probe.json SHA-256 fee23201ff6d89c1060e78c2c6c3834d6edf324cb1625ed2f8023b01aad524de. Original holdout: 18 changed reversals of 20 rows, all exact feature collisions and ties for every head. Directional comparator preferred the original in 10, the reverse in 2 and tied in 2 of 14 changed high-coherence examples. Its original-label pair ordering across the original holdout was 0.709402 versus 0.786325 for frozen coherence (117 comparable pairs; cross-group pairs included in this particular summary). Across the thirteen overlapping cyclic folds, 102 changed reversal observations of 104 yielded exact feature collisions; of 82 high-coherence changed observations, 52 preferred original, 10 reverse, 20 tied. These are repeated observations, not 82 independent sentences. Reversals are unlabelled perturbations, not human negatives. These results motivate adding directional evidence rather than substituting its standalone score for coherence. Other companion checks not all complete at inspection.

## Fixed coherence-only correction experiment

Use the original fourteen group splits and unchanged base quality fitting procedure. For each fold use the base coherence score's clipped logit as a fixed offset; fit a separate regularized additive logit term to the same training rows only. This follows the standard fixed-offset idea [116], with normalized ordinal targets treated as soft labels just as in the existing scorer, not event probabilities or a fitted ordinal likelihood. Base training predictions are in-sample; no nested calibration or hyperparameter search. The existing six-head model and absurdity, diligence and other heads are not modified.

Compare four arms: frozen; intercept-only correction; intercept plus reversal-symmetric class-transition features; and intercept plus symmetric and antisymmetric features. Use the same six spelling classes as the preceding probe, including explicit start and end, and normalized frequencies over the fixed 49 possible transitions. Symmetric features average forward and reverse counts; antisymmetric features take half the difference, so they change sign under reversal. This isolates sensitivity to direction from additional invariant transition evidence, although the directional arm also has extra coefficients. Fit three correction arms using 600 batch gradient steps, learning rate 0.5 and L2 0.015 on non-intercept coefficients, same values as the prior scorer; no outcome-dependent tuning. No direction labels are fitted, and reverse sentences are not included in training. Fixed grouping and original holdout exclusion unchanged.

Retain predictions for each held-out original and reverse, labels, hashes, fitted coefficients and train-only median. Measure MAE, signed bias, comparable within-group order accuracy, and original/reverse preferences on changed high-coherence observations. Compare errors and score changes on the predefined subset with both illustrative absurdity and coherence at least 3/4, retaining zero-count groups as null; do not interpret that subset as human evidence. Group means weight groups equally; repeated appearances are averaged, and pair ordering is computed within fits. No population inference, new label, native story validation, frozen model change, selection or promotion. Three regression tests and dedicated CI; new results and rendering remain unverified. Figure R113 shows verified grouped error outcomes, not the new correction's performance.
