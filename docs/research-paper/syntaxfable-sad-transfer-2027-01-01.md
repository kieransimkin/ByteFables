# SAD transfer implementation and preflight reconciliation — 1 January 2027

PR #271 merged at e1ced8ab63cb70b5fc8c198717423c1ebbbece7b. [Metadata-only run 53083853864](https://github.com/kieransimkin/ByteFables/actions/runs/53083853864) passed all four fixture tests and full preflight. Charts passed; general tests and lexical workflow were still running at the initial inspection. Downloaded artifact 18378308605, 697 bytes, independently verified SHA-256 dda3a6b80bc0d8c6e69a654ce852bc6147d86da08fc6d1940a16baaebd3b7d1e against publisher metadata. Receipt SHA-256 5c0b684380eb64b6526cf19bb65d9af9bb2848be5d604fc4bba58cdaf0a029ea; exact full receipt preserved in the [hosted ledger](syntaxfable-sad-preflight-hosted-v1.json). This independently verifies receipt integrity, not a separate source-dataset reparse in this session.

| Preflight count | Value |
|---|---:|
| Total SAD rows | 1,000 |
| Journal candidates | 500 |
| Textbook/CoLA subset excluded | 500 |
| Journal normalized CoLA training overlaps | 2 |
| Journal normalized BLiMP overlaps | 0 |
| Eligible journal rows | 498 |
| Eligible unique normalized sentences | 498 |
| Missing optional published binary labels (all SAD rows) | 1 |

Pinned SAD SHA-256 efedcdf8cadfda0cf0e55a02ddab324d6270dcbb9017feb40b553b53541f7dea; Git blob b38fb571223438f07ff1006cc808422f44ccf20f. Protocol SHA-256 e5735866ea5bfa5c05b9bbb7ece03df02c7bd23932c862985b4abeecaef32b43. CoLA training normalization yielded 8,510 distinct texts; BLiMP normalization yielded 133,945 distinct strings across both pair sides. Receipt contains no model scores or judgments.

## Fixed implementation

Implement the already-frozen [protocol](syntaxfable-sad-protocol-v1.json), without changes to its eligibility, endpoints or comparator roster. Fit all 23 count-feature configurations once on the full pinned CoLA training partition; preserve constant control. Same historical feature definitions, threshold of two occurrences, add-one class-conditional weights, known-feature mean and zero fallback. Require all three historical parser feature digests (fine, coarse, factorized), exact model wheel/library versions and full preflight receipt before scoring. Models are fitted and frozen before reading SAD bytes. The parser sees journal sentence strings and dummy labels only; no SAD labels used in fitting. BLiMP strings read solely for exact normalized overlap screening, not for training or evaluation. Score all 500 journal rows once; report all 500, 498 eligible and smallest-ID normalized-duplicate sensitivity separately.

Primary Spearman correlation with published mean human rating uses exact score and Decimal judgment equality for midranks, Pearson correlation of those ranks, undefined if either rank vector is constant. Secondary normalized-rating Spearman and two binary AUROCs use the previously specified midpoint rule and the historical 1e-12 score difference tolerance (half-credit ties); report positive/negative counts, concordant/discordant/tied counts, denominator and undefined one-class outcomes. Report published binary-rule disagreement and midpoint/missing counts per subset. Do not infer equivalence of the human acceptability ratings and binary literature grammaticality; do not change primary endpoint. No inferential intervals, p-values, ranking-based model selection or calibration.

Independent auditor separately reads original pinned source bytes, recomputes both overlap flags and smallest-ID duplicate handling, verifies row hashes and labels, 12,000 finite score cells, constant zero, all 72 arm/subset summaries, 144 rank correlations via NumPy unique inverse indices and cumulative midranks, and binary pair counts via broadcast differences. The audit checks identity and arithmetic, not independent model regeneration. Six fixture tests cover exact midranks, constants, tolerance, binary midpoint, frozen roster and label-isolated scoring/duplicate sensitivity. Dedicated CI retains report, receipt and parser environment. Reports contain hashes, IDs, scores and judgments but not original sentence text; CC0 for ratings/selection only, not original quoted sentences. New tests, hosted evaluation and audit pending. No model scores have yet been observed.

Figure R138 is a measured preflight population diagram only; not a model result. The previous factorized figure rendering has not been independently verified. Dataset public, one published example previously exposed, unknown parser pretraining overlap and exact-text screen only. Human acceptability is not human memorability. No selection, production scorer or frozen codec modification.

## Source register

1 January 2027: exact original run and artifact above, full downloaded receipt, previous pinned protocol and source register, historical factorized and BLiMP implementations and ledger. Existing [131,132] document the SAD data and rating rules; no new scientific method or literature claim, no additional source inspection needed for implementation of the frozen protocol. No independent source-data identity claim beyond the hosted preflight receipt and its verified checksum in this turn.
