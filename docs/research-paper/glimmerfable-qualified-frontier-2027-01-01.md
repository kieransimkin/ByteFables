# Qualified GlimmerFable candidate frontiers — 1 January 2027

> **Frontier update (2 January 2027):** This document preserves the original small-panel comparison. The updated [v2 frontier report](glimmerfable-heldout-erasure-results-2027-01-02.md) incorporates the completed 2,048-trial held-out panel, retains this baseline, and recomputes recovery, checksum-aware and lexical-quality non-dominated views. Its inputs are archived under `data/research` and digest-pinned in the aggregator.

## Streamed recovery evidence

Merged [#358](https://github.com/kieransimkin/ByteFables/pull/358), main 77d4386a9f0b1b05711d5b56a6acdf30f2d44433. All four [PR streamed-erasure jobs](https://github.com/kieransimkin/ByteFables/actions/runs/53155884529) passed (8: 164605263792, 16: 164605263624, 24: 164605263789, 32: 164605263370). Inspected all job summaries. General Tests passed. Main rerun not verified complete.

| Checksum bits | Extended correct (of 16) | Streamed correct (of 16) | Streamed ambiguous | Canonical candidate comparisons |
|---:|---:|---:|---:|---:|
| 8 | 3 | 4 | 12 | 521898 |
| 16 | 7 | 15 | 1 | 323630 |
| 24 | 8 | 16 | 0 | 343427 |
| 32 | 6 | 16 | 0 | 314969 |
| Total | 24 | 51 | 13 | 1503924 |

All 64 unknown-position tail erasures fit the explicit 100,000 candidate ceiling. No incorrect recovery reported. This finite synthetic panel does not establish universal correction safety. #359 merged at 6b4a127a9fa4292d2296ee2dae5d3b600ea17358, with surplus-word qualification run 53156482618 queued at inspection. It is not included in this comparison until qualified.

## Consolidation protocol

Download twenty archived reports by pinned workflow run and checksum width: #352 syllable-qualified grammar (53150102812), #353 lexical recovery (53151131868), #355 hints (53153447157), #356 extended erasure (53153967674), #358 streamed erasure (53155884529). Record SHA-256 of each report and its source run. Require known schema, checksum width, non-final status, all four arms, exact qualification and construction certificates, and all-length unambiguous segmentation. Join by policy/mode within each width, verify immutable genome ID, exact schedule, matching grammar report digest, agreement of genome digests across recovery artifacts and original witness digest for every selected row. Require exact fixture-index and category coverage, reject duplicates, and verify the matched unknown-position erasures agree on input digest, census and prior extended outcome. The reports are hosted audit evidence rather than new independent canonical decoding. No real secrets are used.

For each 32/33-byte payload size and each of sixteen arms, retain word count, checksum width, syllable cap and mean, minimum/mean tail frequency, actual/guaranteed grounding fraction, observed role and setting coverage. Record each outcome separately for the grammar-pruned lexical panel (112 cases), known-position extended tail erasure (2), unknown-position streamed tail erasure (2), and correct two-initial hints with known position (8). The hint condition is reported separately rather than conflated with no-hint recovery. All denominators refer to deterministic synthetic cases, not independent population samples. The two-case erasure panels are particularly small and cannot estimate real-world success rates.

## Non-dominated comparison

No universal weighted score. Compare candidates of the same payload size only. A candidate dominates another in a declared view if it is no worse on every objective and strictly better on at least one; retain exact ties as distinct evidence rows. Three views:

* Recovery: minimise word count and wrong outcomes, maximise correct lexical, known-position and unknown-position recoveries independently.
* Checksum-aware recovery: same, also maximise checksum width as a separate detection-strength parameter. Checksum width is not authentication.
* Lexical quality proxy: minimise word count and syllable cap, maximise tail frequency floor and guaranteed grounding fraction.

Report all 32 arm/size rows and the non-dominated sets, exact objectives, source provenance and no selected model. This is a descriptive screening tool, not a replacement for larger held-out qualification, actual human recall or full Bass Ben & Friends canon coverage. The hosted aggregate has not yet executed; tests cover dominance, ties, missing objectives and correct/ambiguous/wrong outcome accounting. No model promotion, ID or default changes.

## Dated source register

2027-01-01. Internal: #352, #353, #355, #356, #358 pinned reports and #359 merge status; prior finite-state and lexical-proxy research [149,154,157–163]. This is an integration of existing evidence and elementary non-dominance, not a new research novelty claim. No new external sources consulted.
