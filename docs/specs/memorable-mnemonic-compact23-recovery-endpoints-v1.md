# Compact23 secondary recovery endpoints

Status: draft analysis implementation; no human observations or recruitment authorization. The primary exact ordered-word recall candidate and frozen codec are unchanged.

A successful memory test is not necessarily successful byte recovery. Conversely, normalized or payload-unique decoding may recover an intended payload despite an imperfect surface form. The frozen scorer already records exact ordered words, strict recovery, normalized words-only recovery and whether either decoder accepted a different payload. This report analyzes the four binary outcomes separately.

## Analysis

For each endpoint, the local command validates the original study assignments and scored rows, and rejects missing or non-boolean endpoint fields. Blank submitted responses are observed false outcomes; skipped, unsubmitted and ineligible outcomes are missing. It reports observed item denominators and rates by codec, participant-paired available-item mean contrasts averaged within and across nonempty content cohorts, and the all-assigned sharp identification interval with equal participant and cohort weighting.

For each codec and participant, observed successes S, missing outcomes M and assigned count N imply a proportion in [S/N,(S+M)/N]. The lower contrast subtracts the Control24 upper endpoint from the Compact23 lower endpoint; the upper contrast does the reverse. Averaging gives sharp realized-data bounds, even with no submitted data.

For independent content cohorts, a conservative two-sided population confidence interval expands each endpoint by sqrt(2 log(2/alpha)/C), then clips to [-1,1]. This applies Hoeffding separately with alpha/2 per tail and a union bound. It is pointwise for each endpoint, not a simultaneous confidence statement across the four endpoints. It does not select a non-inferiority margin or test a secondary hypothesis. Available-pair contrasts are descriptive and target a different population.

Joint observed outcomes distinguish both decoder routes recovering, strict only, normalized only and neither; these four categories partition eligible observed items. Additional overlapping counts identify exact words with neither recovery route, nonexact words with correct recovery, wrong-payload acceptance and wrong acceptance alongside correct recovery by another route. Positive wrong-payload contrast is adverse, not a benefit. The output must not be interpreted as a cryptographic false-acceptance rate, entropy-security proof or estimate of actual secret backup reliability.

## Usage

    node experiments/mnemonic/compact23-recall-tipping.mjs KEY.json SUMMARY.json --recovery-endpoints --alpha 0.05 --out recovery-endpoints.json

No participant identifiers, raw responses, payloads, item-level results or exact timestamps are emitted. Keep outputs restricted until disclosure review. No actual human data are created. The report is secondary and exploratory pending approved analysis plan and independent review. Regression fixtures test route disagreement, wrong acceptance overlap, empty data and invalid score rejection.


## Separate payload-unique recovery route

The original normalized words-only endpoint uses the conservative grammar-unique mixed layout for Compact23. The newly qualified payload-unique adapter was not previously exercised by the recall scorer. Real frozen-codec loading now exposes a second, explicitly versioned route using that adapter for Compact23 and the unchanged fixed-layout decoder for Control24. Both receive identical normalized input; the expected payload is never supplied to the decoder. No word substitutions or correction search are performed. The canonical encoder and all historical endpoint fields retain their meaning.

New summaries declare `decoderRoutes: legacy-and-payload-unique-v1` and score `payloadUniqueRecovery`, `payloadUniqueWrongAccepted` and `payloadUniqueStatus` separately. The new route must preserve any accepted legacy result. It fails closed on ambiguous payloads or exhausted parse budgets; decoded candidate bytes are not emitted. Control24 is unchanged and its rejection status is generic, not a grammar diagnosis. Existing summaries without these fields remain readable; the new report never retrospectively imputes the extra scores. Rescore the original restricted input to compare routes.

The secondary report adds independent missing-outcome intervals for these two binary endpoints and counts incremental correct recovery, no-valid-payload, ambiguous, invalid and budget outcomes. Legacy wrong acceptance combines strict and legacy normalized routes; it is not directly comparable to a route-specific wrong acceptance flag and incremental wrong acceptance is not inferred. No margin or new primary endpoint is selected. All comparisons remain synthetic or draft until human data are properly collected and reviewed.
