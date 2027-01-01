# Matched-payload omission results and signal agreement — 1 January 2027

## Verified hosted results

PR #284 merged at bb7e25b266e79f4bcbb9893c02c6f2a2558fa7cb. All seven head workflows passed: omission 53091224335, namespace contributions 53091224220, coverage 53091224200, panel 53091224218, lexical 53091224225, Tests 53091224285 and charts 53091224217. Downloaded [artifact 18381669532](https://github.com/kieransimkin/ByteFables/actions/runs/53091224335), 42,552 bytes, and independently recomputed ZIP SHA-256 102a36a342e0c14b7bd6ecb872ee0eca728b7fa4946f20157e3447c90a054599. Report (737,836 bytes) 5e4934df469d548a97a027676521b332bc39cfeb084aaad1cd73ef8fd56d530f; audit 2daf236cf660081355220c7986a37eb03b137007538f31a32665233f29467bbf. Original contribution and score report digests match the pinned ledgers. Separate local NumPy/SciPy recomputation checked all 640 source row identities, exact archived support replay scores, 178 namespace-width records, 3,026 matrices, 347,456 pair checks and 1,246 correlations. Independently used rankdata and correlation matrices and integer outcome bincounts; all results matched. The [hosted omission ledger](syntaxfable-codec-omission-hosted-v1.json) pins full report, summary and audit hashes, counts and illustrative values. This is an independent calculation from archived data, not a second feature extractor or model fit.

In the original combined arm, lexical word omission reverses 567/1,440 (39.38%) and 507/1,440 (35.21%) strict matched-payload outcomes across the respective widths, exceeding the word-class omission counts of 243 (16.88%) and 259 (17.99%), despite the latter accounting for approximately 90% of recognised feature occurrences. Word omission reduces full-omitted Spearman to .300703/.416525, compared with .848533/.838601 for class omission. Lexical bigrams reverse 24 pairs at each width. Word-class omission creates 21/29 no-known story fallbacks; word omission creates none. This is different from the previously observed absolute score-change effect: relative rankings can depend strongly on sparse features even when their aggregate absolute omission change is smaller. No causal or accuracy claim.

| Configuration and omitted namespace | 256-bit reversed strict pairs | 264-bit reversed strict pairs |
|---|---:|---:|
| Combined — lexical words | 567 (39.38%) | 507 (35.21%) |
| Combined — word classes | 243 (16.88%) | 259 (17.99%) |
| Combined — lexical bigrams | 24 (1.67%) | 24 (1.67%) |
| Factorized edges — morph trigrams | 246 (17.08%) | 218 (15.14%) |
| Factorized edges — morph bigrams | 105 (7.29%) | 96 (6.67%) |
| Factorized edges — dependency attributes | 104 (7.22%) | 97 (6.74%) |
| Factorized edges — lexical words | 59 (4.10%) | 44 (3.06%) |
| Factorized edges — class trigrams | 60 (4.17%) | 46 (3.19%) |
| Factorized edges — class skip-grams | 35 (2.43%) | 36 (2.50%) |
| Factorized edges — word classes | 25 (1.74%) | 20 (1.39%) |
| Factorized edges — lexical bigrams | 7 (0.49%) | 3 (0.21%) |

Figure R144 illustrates all namespaces of the original combined and combined factorized-edge arms; not a model selection. Across all 89 omission records per width, 128,160 pair comparisons per width include 9,725/8,696 reversals, 6,976/7,025 strict-to-tie transitions and zero tie-to-strict transitions. The totals repeatedly count the same related stimuli and are descriptive accounting, not sample sizes for inference. The complete 178 records, baseline comparisons and all rank correlations remain in the archived report. New figure rendering has not yet been checked.

## Next fixed diagnostic: matched-payload agreement of all signals

Use the exact historical score report only, not the omission scores; no model fit, generation, thresholds, human ratings or new criteria. Retain all 24 frozen arms including constant and the three historical proxies. For each width compare each unordered pair of the 27 signals (351 pairs per width, 702 signal-width comparisons). Preserve a stable roster orientation. Compare pooled Spearman across the 320 stories to exact-midrank Spearman computed independently within each of the 32 payload fixtures (ten genome outputs per fixture). Report each fixture correlation, number defined, and arithmetic mean of defined fixture correlations; undefined constant ranks stay null. Reproduce the 144 original pooled score/proxy associations within 1e-12. Within-fixture and pooled associations answer different descriptive questions and neither is human construct validity.

For every signal pair and width, calculate a 3×3 integer lower/tied/higher matrix for all 1,440 matched pairs (45 genome pairs × 32 fixtures), plus its 512 baseline-versus-finalist subset (16 pairs × 32). Left and right signal matrices use identical roster orientation; baseline is first in the subset. Use the existing 1e-12 sign tolerance for pair classification and exact ties for rank correlations. Report strict agreement conditional on both signals producing strict order, including the strict-pair denominator and counts of disagreement, both tied, left-only and right-only ties. Undefined strict agreement when no jointly strict pair exists. This is not an estimator of statistical reliability: all stimuli and signals are related, and agreement does not establish accuracy. No aggregation of the subset into the overall sample; no hypothesis tests or promotion. Independent standard-library auditor uses frequency-derived ranks and independent direction counting. Expected 1,404 matrices, 1,370,304 pair checks (including the overlapping subset), 23,166 individual pooled/fixture correlation checks, plus 702 macro means. Four regression fixtures include a constructed example in which pooled association is high but within-fixture ranking reverses. New hosted execution pending.

## Dated source register

1 January 2027: original #284 workflow records, exact omission archive and audit, original contribution and score report bytes; existing rank and pair-count arithmetic and fixed proxy definitions. No external research or new scientific method claimed; these are descriptive comparisons on previously evaluated public synthetic stimuli. No human acceptability or memory inference.
