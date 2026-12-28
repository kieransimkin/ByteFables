# Research manuscript

[Living draft: ByteFables — Exact enumeration and evolutionary design of constrained natural-language mnemonic codecs](manuscript.md)

This is an unpublished Markdown manuscript maintained with the implementation and actual experiment evidence. It is not a submitted paper or a security qualification. The project owner should confirm authorship, disclosure, target venue, and citations before publication.

When making a research change, update the result ledger and relevant methods; distinguish planned, failed, and successfully measured experiments. Include exact source/model provenance and keep full-frame bounds, checksum strength, sampled results, human data and proxy scores separate. Do not write human study results until such a study has actually been conducted and independently reviewed. Archive reproducibility artifacts durably before publication.


## Frozen Compact23 qualification evidence (26 December 2026)

The [committed evidence ledger](compact23-evidence-v1.json) pins the original
frozen genome, all 27 machine-readable CI artifact receipts and completed
qualification results. The million-case aggregate reports 1,010,696
canonical round trips, including 284 grammatical ambiguities. All 284
were independently shown to have exactly one valid payload in the tested
fixtures. The bounded payload-unique adapter recovered all 284 and rejected
120,000 deterministic mutations. Independent Python/TypeScript agreement
passed 1,040 vectors; the structured negative suite rejected 832 canonical
negatives. This is not a proof of global injectivity; see the
[payload-uniqueness risk note](../specs/compact23-payload-uniqueness-risk.md).
The adapter also recovered 2,000 samples at each of the four supported payload widths (32, 33, 256 and 264 bytes), without budget exhaustion. The recall study smoke test passed; there are no human observations yet. A separate [recall design sensitivity plan](../specs/memorable-mnemonic-compact23-recall-power-v1.md) now simulates the counterbalanced design under explicit participant/item heterogeneity, attrition and missingness assumptions. Its outputs are planning simulations only, not empirical recall evidence or a final power justification. The 3,000-replication default and extended sensitivity outputs are committed as [machine-readable results](compact23-recall-design-sensitivity-v1.json) and [larger-cohort results](compact23-recall-design-extended-v1.json), with source workflow/artifact digests recorded in each file.

A follow-up evaluates balanced incomplete-block designs with 4, 6 or 8 stories per participant while holding the cohort size at eight volunteers. The primary simulated estimator is participant-paired and uses available story responses from both codecs; content cohort remains the independent inferential unit. At a true -5-point recall difference and 10-point non-inferiority margin, the 8-story/8-per-person design estimated 83.7% power at 48 cohorts (384 planned participants), versus 57.4% for the existing 4×4 design. A six-story session estimated 74.6%. These 1,500-replication results are conditional simulations and the leading eight-story designs take 16 minutes per participant. See the [expanded design protocol](../specs/memorable-mnemonic-compact23-expanded-design-v1.md) and [committed result ledger](compact23-expanded-recall-sensitivity-v1.json).

A separate 1,000-replication missingness stress test found that the available-item estimator can be optimistic when incorrect responses are more likely to be missing: the 8×8 design's false non-inferiority pass rate was 7.2% at the simulated boundary under one such scenario. The extreme worst-case bound was too conservative to establish non-inferiority. A pattern-mixture multiple-imputation tipping-point tool is now implemented to assess how adverse missing Compact23 outcomes would need to be before the lower confidence bound crosses the margin. Its model, shrinkage prior, common/differential risk shifts, Rubin pooling and interpretation are documented in the [tipping-point protocol](../specs/memorable-mnemonic-compact23-missingness-tipping-point-v1.md). The [missingness ledger](compact23-recall-missingness-sensitivity-v1.json) records the earlier simulation results. The new tool is tested on synthetic fixtures only; no human observations have been collected and the model still requires independent statistical review before preregistration. A separate expanded packet generator now supports balanced incomplete-block sessions while preserving the original four-story packet behavior. It creates researcher-only keys and separate participant-facing learning and recall packets that omit explicit codec labels (although story length may still reveal the codec), and its scorer validates expanded assignments before producing the de-identified summary. The generator is tested with synthetic codecs and smoke-tested end-to-end against the frozen public codec fixtures; it does not distribute packets or authorise recruitment.


The [archive workflow](../../.github/workflows/mnemonic-compact23-evidence.yml)
retrieves original ZIP bytes, checks their committed SHA-256 receipts,
cross-checks the reports and vectors, and builds a deterministic nested ZIP.
Download the workflow artifact named `compact23-evidence-v1` after a
successful run and retain the enclosed ZIP in durable storage. The generated
GitHub Actions artifact is also time-limited (90 days); this workflow alone
is not a permanent deposit. The original CI artifacts expire in March 2027.
Keep the committed ledger and source revision with the archive. Verify a
downloaded bundle offline from the repository root:

    python experiments/mnemonic/compact23_evidence.py verify docs/research-paper/compact23-evidence-v1.json compact23-evidence-v1.zip

The verifier checks integrity against the committed ledger, not cryptographic
authorship or external security certification. No human recall or private
backup suitability is established.


## Human-study preregistration readiness

The next research milestone is a **draft-only** human-study preregistration dossier for the Compact23 vs Control24 delayed-recall comparison. It includes the candidate 8×8 protocol, participant information sheet, consent-form draft, data-management plan and machine-readable readiness manifest. The dossier is explicitly blocked: the 10-point margin is not justified, the primary and all-assigned sensitivity estimands need statistical review, and no ethics/governance approval or data-controller decision is recorded. It does not authorise recruitment.

A local-only allocation utility is available at experiments/mnemonic/compact23-recall-allocate.mjs. Given the frozen codec input and an expanded 8×8 study key, it creates random 128-bit participant codes, uses a cryptographic Fisher–Yates shuffle to map codes to balanced slots, and writes separate participant folders plus a researcher-only allocation manifest. The output directory must be new; the manifest is integrity-digested and must be kept out of source control and CI artifacts. This utility does not recruit, consent, distribute, or contact participants.

See the [preregistration draft](../specs/memorable-mnemonic-compact23-preregistration-draft-v1.md), [participant information draft](../specs/memorable-mnemonic-compact23-participant-information-draft-v1.md), [consent draft](../specs/memorable-mnemonic-compact23-consent-draft-v1.md), [data-management draft](../specs/memorable-mnemonic-compact23-data-management-draft-v1.md), and [machine-readable readiness gates](../specs/memorable-mnemonic-compact23-preregistration-readiness-v1.json).


## Missingness-model operating-characteristic calibration

A synthetic calibration harness calls the production pattern-mixture imputation implementation directly. It covers MCAR, codec-dependent MAR, outcome-dependent MNAR, differential MNAR and low-ability attrition. At the non-inferiority boundary it estimates false non-inferiority declaration rates; at an interior alternative it estimates one-sided lower-bound coverage and power. MNAR conditions are tested both at the zero-shift reference and with simulator-known oracle shifts. Oracle shifts are a diagnostic only: they cannot be estimated from real missing outcomes.

The completed 2,000-replication / 30-imputation run found 3.70% false non-inferiority under MCAR and 3.15% under codec-dependent MAR (both mildly conservative), but 96.8% under differential outcome-dependent MNAR when the MAR zero-shift reference was used. Simulator-known oracle shifts restored coverage but are unavailable in real studies. The full-grid diagnostic exposes the failure: the MAR reference passed while 15 of 24 non-positive-shift cells failed. The aggregate result and source provenance are committed in [the calibration ledger](compact23-recall-tipping-calibration-v1.json); the run is [52005055625](https://github.com/kieransimkin/ByteFables/actions/runs/52005055625). The all-assigned estimator's interior declaration rate was 74.8% under MCAR and 70.2% under codec-dependent MAR at 384 participants; this is not the same estimand as the earlier 83.7% available-item primary-estimator calculation. The result remains exploratory, does not justify the 10-point margin, and does not resolve the primary estimand. See the [calibration protocol](../specs/memorable-mnemonic-compact23-tipping-calibration-v1.md).


## Multi-margin sample-size envelope

A multi-margin sample-size envelope now compares the 12×6, 8×8 and 16×8 balanced designs across 5–15 percentage-point margin scenarios and MCAR, codec-dependent MAR, equal MNAR and differential MNAR. Every margin has its own boundary simulation; power is evaluated at a fixed -5-point alternative and at no loss. Codec-specific failure-dependent missingness is represented explicitly. This remains an exploratory simulation of the eligible available-item candidate; the all-assigned sensitivity estimand requires its own sample-size calibration across cohort counts. The margin and primary estimand remain unresolved. See the [sample-size envelope protocol](../specs/memorable-mnemonic-compact23-sample-size-envelope-v1.md) and the generated CI artifact.


## All-assigned MI sample-size calibration

A separate multi-margin, multi-cohort envelope now exercises the production all-assigned pattern-mixture estimator at boundary and interior alternatives. It covers 5-, 10- and 15-point margins, the same 24–96 cohort grid as the available-item design envelope, and all five MCAR/MAR/MNAR conditions. The report separates correctly specified MAR reference results, deliberately misspecified zero-shift MNAR stress results and simulator-only oracle-shift diagnostics. The CI run is a 100-replication / 20-imputation exploratory screen; it reports Monte Carlo uncertainty and is not a final power justification. The all-assigned estimator remains a sensitivity estimand, distinct from the eligible available-item primary-estimator candidate. See the [MI sample-size envelope protocol](../specs/memorable-mnemonic-compact23-mi-sample-size-envelope-v1.md) and the CI artifact.


The completed 1,000-replication available-item envelope (run [52011684017](https://github.com/kieransimkin/ByteFables/actions/runs/52011684017), artifact 17937192208) found 80.5% interior declaration at 48 cohorts for the 8×8 MCAR design, but 97.6% false non-inferiority at the boundary under differential failure-dependent MNAR. In that MNAR condition, the false declaration rate rose to 99.9% by 96 cohorts: increasing sample size did not repair bias. See the [recorded envelope results](../specs/memorable-mnemonic-compact23-sample-size-envelope-v1.md). These are synthetic assumptions, not human observations or a final design recommendation.


## Precision evidence collection

The six-cell precision matrix introduced in PR #75 has a separate [evidence collector](../../.github/workflows/mnemonic-compact23-mi-precision-evidence.yml). After a successful precision run it checks all six expected artifact names, source run identity, ZIP sizes and GitHub-reported SHA-256 receipts, validates the exact simulation settings and scenarios, and cross-checks declaration/coverage rates and Wilson intervals. It produces a compact machine-readable summary and a deterministic ZIP containing original report archives and source metadata. Missing, duplicate, altered or incompatible reports fail closed; no results are inferred from partial runs.

For the first precision run ([52189346555](https://github.com/kieransimkin/ByteFables/actions/runs/52189346555)), use the manual workflow dispatch with that run ID if it completes before the collector is on main. The collector does not execute artifact code. Its output remains time-limited; retain the evidence ZIP outside Actions and commit the verified summary before citing numerical results in the manuscript.

All results remain synthetic, and interval classifications are pointwise diagnostics, not simultaneous hypothesis tests. The all-assigned sensitivity estimand is distinct from the eligible available-item candidate. No margin, sample size, or authorization to recruit is selected by this collector.


The precision collector also provides a standalone offline verifier. It re-reads each nested original ZIP, recomputes the summary and rejects changed statistics, missing/extra archive entries, duplicate paths and bad digests. Use a digest from independent trusted storage to bind the archive to its original bytes:

    python experiments/mnemonic/compact23_mi_precision_evidence.py verify compact23-mi-precision-evidence.zip --expected-run-id 52189346555 --expected-head-sha 4c686efc390154252b58d2209c618d05e214ac2a --markdown precision-results.md

Add `--expected-sha256 sha256:...` when a trusted external receipt is available. Without that anchor, verification establishes internal consistency only, not authorship. The Markdown report separates MAR reference calibration, misspecified MNAR zero-shift stress tests and simulator-only oracle diagnostics; all rates include pointwise Wilson intervals. It is generated only from verified complete evidence and does not change the frozen codec or make a human-study design decision.


### Completed high-precision all-assigned MI calibration

All six cells completed in [run 52189346555](https://github.com/kieransimkin/ByteFables/actions/runs/52189346555) at commit `4c686efc390154252b58d2209c618d05e214ac2a`. The [collector run 52190103886](https://github.com/kieransimkin/ByteFables/actions/runs/52190103886) verified all six original ZIPs and regenerated the summary. The compact [result ledger](compact23-mi-precision-results-v1.json) records selected event counts and original receipts. Each rate has denominator 1,000; there are 60,000 generated datasets across six cells, five missingness mechanisms and two truth conditions. Oracle and zero-shift estimates share datasets.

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


The completed 126,000-trial clipped-model bounds calibration is documented in [the selected-results ledger](compact23-bounds-selected-results-v1.json) and the manuscript. Both original ZIP receipts and the complete reported event-rate/interval grid were independently checked. The affine-bet mixture was more informative than the two other conservative methods in low-missingness and complete-data scenarios; substantial missingness made all three uninformative for non-inferiority. No method or margin has been selected. The separate exact-target experiment is now documented in [the exact-population results ledger](compact23-exact-bounds-results-v1.json). Its 21,000 trials corroborate the low-missingness findings; independent statistical review remains outstanding.


Research provenance is mandatory under [AGENTS.md](../../AGENTS.md). The [28 December prior-art search register](literature-review-2026-12-28.md) records the new related-work references, access limitations, excluded leads and proposed study improvements. The manuscript contains inline citations and corresponding numbered references.


### Expanded prior-art search

See [expanded literature review](literature-review-expanded-2026-12-28.md) and [machine-readable source register](literature-sources-expanded-2026-12-28.json). The new citations [27]–[58] cover direct historic patent and formal coding precedents, 2026 language encoders, negative recall findings, and study design. Native database exports were inaccessible; complete screening and formal patent clearance remain outstanding. Use the search completion protocol rather than declaring novelty or exhaustive coverage.


## Scientific figures

The [recovery section](manuscript.md#bounded-lexical-and-word-order-repair) embeds editable, self-contained SVG diagrams and a measured comparison. Sources live in [figures/](figures/). Figure R1 contains illustrative fragments, R2 describes the algorithm, and R3 uses the [verified order-recovery evidence ledger](compact23-order-results-v1.json). The agent rules require clear, accessible figures for concepts or results that benefit from visual explanation, with explicit source and status.
