# Compact23 missing-response audit (draft)

The completed MI calibration found that differential outcome-dependent missingness can produce a misleading non-inferiority declaration even at large sample sizes. Improving observation completeness is therefore a design priority, not merely an analysis-model choice.

The local outcome-blind audit uses the validated study key and de-identified scored summary. It partitions every assigned item into observed (including blank attempts), unsubmitted participant, protocol-ineligible participant, or skipped item from an eligible participant. These categories are mutually exclusive. It reports aggregate participant flow, available-pair and complete-pair counts, missingness by codec and presentation position, and documented ineligibility reasons (early, late, nonadherence, multiple, unspecified). Reasons are descriptive: both timing and adherence metadata must be available to classify them; absent metadata remain unspecified.

The audit also decomposes the sharp all-assigned interval width into contributions from the three missingness categories and two codecs. For a participant with N items assigned to a codec, each missing binary outcome contributes 1/(8 C N), where C is the number of eight-person cohorts. Contributions sum to the sharp interval width under the same equal-cohort and equal-participant weights as the bounds analysis. This quantifies the information loss without assigning values to missing outcomes. Equal missingness rates do not imply missingness at random; the decomposition is not an estimator of selection bias.

## Local use

    node experiments/mnemonic/compact23-recall-tipping.mjs KEY.json SUMMARY.json --missingness-audit --out missingness-audit.json

The audit works even if no participant submitted an outcome. It emits no item-level scores, participant identifiers, exact timestamps, raw responses, payloads or individual cohort records. Input digests identify the input versions. Do not commit real study keys, summaries or audit outputs to Git or upload them to public CI. Aggregate small-cell data can still be identifying and must remain restricted until disclosure review.

Use the diagnostics to review prospective measures such as clear blank-versus-skip instructions, accessible time-window reminders and a reliable submission process, subject to approved consent and protocol. Never retrospectively change the recall window, convert skipped answers into failures, contact participants or alter eligibility based on the audit alone. Monitoring must not expose recall outcomes or be used for outcome-driven stopping. The audit is not a missingness correction, study-design approval, or recruitment authorization. No human observations are claimed.

Regression tests use synthetic fixtures and verify exact count reconciliation, agreement with sharp interval width, outcome blindness, missing metadata and complete non-submission.
