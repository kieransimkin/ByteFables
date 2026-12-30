# SyntaxFable independent baseline execution and source-group holdouts — 30 December 2026

## Measured initial baseline

PR #247 merged at 13306bdd04e5320fb8760e211f1a4cf264517196. Its original Python benchmark run 52854917296 and companion checks, #246 reconciliation run 52854212223, and newer native runs remained queued at initial inspection. Execute an independent JavaScript implementation of the exact fixed Python count-model design, verifying the pinned Python source Git blob 4ba136cd459da36188cfb66a7dd3f1bef34bf15e and all three corpus Git blobs. SHA-1 implementation checked against the standard abc vector before byte commitments. Tokenization, class mapping, boundary pairs, training vocabulary minimum count, add-one smoothing, normalized log-ratio prediction, source partitions and predeclared 1e-12 ties follow the existing protocol. JavaScript compensated summation approximates Python math.fsum; these are independent implementation results, not execution of the original Python script or proof of exact cross-runtime parity.

All 8,551 official training rows were used in four fixed fits; no development rows were used for fitting or vocabulary. Vocabulary sizes are 3,555, 14,237, 1,183 and 15,420 for lexical-unigram, lexical-bigram, class-bigram and combined arms. Verified source and label counts match the protocol. Seven in-domain and twelve out-of-domain development rows have exact normalized training-text matches. Exclude these separately (520 and 504 retained rows); this does not exclude paraphrases or all possible leakage.

| Arm | In-domain pooled AUC | Out-of-domain pooled AUC | In-domain overlap-excluded AUC | Out-of-domain overlap-excluded AUC |
|---|---:|---:|---:|---:|
| Lexical unigram | .588847 | .532189 | .588116 | .527443 |
| Lexical bigram | .627042 | .570186 | .625608 | .562881 |
| Class bigram | .561754 | .509224 | .563030 | .503776 |
| Combined | .624979 | .557186 | .623906 | .549563 |
| Constant | .500000 | .500000 | .500000 | .500000 |

Complete source-macro AUROC (in/out): unigram .612033/.525043; bigram .630483/.567231; class .592136/.512128; combined .641048/.550467; constant .5/.5. Overlap-excluded macro AUROC: unigram .617910/.524060; bigram .617847/.564707; class .584030/.510455; combined .614159/.547779; constant .5/.5. Lexical bigrams yield the largest pooled AUC on both splits, including overlap-excluded rows; combined features have the largest complete in-domain source macro AUC. No one arm is selected. The earlier frozen coherence head has pooled AUC .552199/.501918 on the complete development partitions, but that scorer has a different training objective and training material. This is a descriptive comparison, not a controlled isolation of model architecture or a measure of recall. All development splits have been examined before; no confirmation on pristine held-back data. Figure R119 reports measured pooled results from the independent implementation.

The machine-readable independent summary retains all pooled and source-level counts, metrics, pinned commitments and vocabulary sizes. It contains no raw sentences, trained word weights or per-row outputs. The standard Python benchmark has not yet produced verified results at inspection; do not claim Python reproduction. No promotion, frozen codec or scorer change.

## Next fixed training-only source-group experiment

Use the original official training file alone. For every one of its 17 source codes, hold out the entire source and fit the four existing feature models on the other sources; remove all rows in the training pool whose normalized text matches any held-out sentence, without using the held-out labels. Retain each fold's source, training sources/count, removed overlaps, vocabulary sizes, held row indices/hashes/labels/scores and per-arm exact pair counts using the already fixed 1e-12 tie tolerance. Retain single-label groups with undefined AUC. Report equally weighted defined-source AUC and pair-weighted within-source AUC; do not pool scores from different fits for cross-source ranking. All 8,551 rows must be evaluated exactly once as held-out observations. Fits overlap and the source groups are not independent participants. This is a robustness check, not a model-selection procedure, a human quality test or a new independent confirmation.

This design probes whether the apparent lexical bigram gain generalizes across source groups rather than simply reflecting recurrent constructions in the same source. It does not re-read development files. One focused regression test covers duplicate removal, single-label groups, held-source exclusion and pair coverage. Existing CI now runs both diagnostics and retains their outputs separately. New grouped execution and tests remain pending. No new training data source, publication of corpus text, changed fitness or deployment.

## Dated provenance

Internal replication and robustness follow-up of the existing SyntaxFable protocol [117], not a new literature claim. Exact baseline source and three official corpus files inspected at upstream dd095d3646ed05a315280aaa8ed4ec84ba435b3e through GitHub; independently verified byte-level Git blob SHA-1 values. Existing rights notice and original source register remain applicable. Independent JavaScript implementation executed all four fits and both dev evaluations; compensated summation and source-level metrics recorded, Python parity not yet verified. The new source-group script and regression test are committed but not yet executed. Figure R119 is based on measured independent results; rendering not independently checked.
