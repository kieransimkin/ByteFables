# Reviewed paraphrase import and analysis

The previously qualified public fixture bank (run 52210374377, artifact 18016805077, ZIP digest in the [selected results ledger](../research-paper/semantic-distinctiveness-selected-results-v1.json)) contains 32 matched groups and 128 source texts. All sampled Control24 clauses have two words; Compact23 has 28 two-word and four three-word samples. These finite stimuli are not an independent natural-language sample.

Use Potbot's existing blinded-review preparation with matched original `potbot-bytefables-diversity-v1` runs, then supply the packet, private index and at least two genuinely independent reviews. This first import supports the three-strategy diversity suite, not stochastic repeats or arbitrary external banks. No inference required:

```sh
node experiments/mnemonic/audit-reviewed-paraphrases.mjs frozen-input paraphrase-bank.json clause blind.json private.json review-a.json review-b.json > audit.json
```

Use `story` for full-story runs. Only the exact verified bank JSON is accepted; regenerate it from the frozen artifact and verify its groups and genome file hashes. Verify Potbot packet/item digests and bind every expected case ID and source digest to that bank. Require all planned attempt records (including unscored ones), reject duplicate reviewers/cases and declared generator/reviewer identity matches. Independently review all non-copy valid generations. Reviewer calibration controls are reported, not treated as certification; coordinator must prevent shared-model/self-review bias and ensure genuine independence. The private mapping is trusted local evidence, not an authenticated transcript; do not treat a digest as proof of actual inference or reviewer identity. Never supply participant data or real entropy.

For accepted equivalent/fluent rewrites, classify unchanged token order, one replacement in the same clause grammar, one replacement outside the grammar, and other rewrites. Grammar matching requires the original and substituted clause to be accepted by the same graph; this is not a claim about rank-image or whole-story reachability. Preserve punctuation/number/Unicode distinctions conservatively rather than stripping arbitrary characters. Report all assigned outcomes, paired group counts and unresolved-outcome bounds by codec and run. No raw generated text in the output. No training or automatic model promotion. Unanimous independent review is still a judgement, not a human memory result. First compare screening groups, freeze any subsequent analysis settings, then evaluate held-out groups; do not tune on the latter.

The [selected founder results](../research-paper/semantic-distinctiveness-selected-results-v1.json) are verified finite baseline measurements, not causal evidence that optimizing this score helps recall. Next work after Potbot qualification: compare separately calibrated model reviewers and human judgements; relate accepted context-specific substitutions to the lexical proxy with paired source groups; test rank-image reachability independently; then consider a separately validated directional confusability objective. Narrative reconstruction and cross-story interference remain planned. Missing-word work remains deferred.

## Separate typed rewrite path

The new [Potbot qualification bridge](../research-paper/potbot-qualified-rewrite-integration-v1.md) supports only exact reviewed typed source groups and native receipt-derived whole-plan selection. Its qualifications do not transfer to this original diversity-suite importer or semantic review. No changes to review acceptance or grammar feasibility criteria.
