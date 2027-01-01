# Factorized morphology results and fixed SAD protocol — 1 January 2027

## Hosted evidence

PR #270 merged at c3e797a56ddcdc9d4fe1b42afa638766735aae69. All four workflows passed: factorized morphology [53083189820](https://github.com/kieransimkin/ByteFables/actions/runs/53083189820), charts 53083189697, lexical 53083189696, tests 53083189698. Artifact 18378637208 (2,744,266 bytes), exact ZIP SHA-256 658ad9e792892b9b1ddc6a287bc1bb61ada0d74bf0d55d3c9a8733c77a2bf4a5, independently matched publisher metadata. Report SHA-256 b37b6e9287f7e52e8dd0a6e56c0242dbf4427e08c5d699a23b020562d30f546f; source-influence audit aad7e7f0d59dcb9d99fa17b9879b1367682d27a8a794294bbe87263652df3473; environment bd9dbeac0fd568dad4394fd4fb93d0d03e0e64a1df15d2d5849b48b8d92082df; prior and new feature hashes and exact ordered fold count digest c367375dabcadd9adf5058368362dcf0f488121456d916dbc26600b8f2720fec recorded in the [ledger](syntaxfable-factorized-morphology-hosted-summary-v1.json).

A separate NumPy broadcast score-difference calculation matched all 408 fold/arm integer pair records and 40,488,120 comparisons, all aggregate counts, source-macro and pair-weighted means and 56 paired contrast summaries. Verified row index/group/label vectors, fold-held group exclusion, complete finite score vectors, and per-fold AUROC. This is independent arithmetic, not independent parser reproduction. Hosted source-influence receipt identifies combined-factor-sequence as the top pair-weighted configuration under every one-source omission (17/17); this receipt was read but not independently recomputed in this turn. All twenty historical controls reproduced.

| Arm | Source-macro AUROC | Pair-weighted AUROC |
|---|---:|---:|
| combined-pos | 0.576291 | 0.551931 |
| combined-parser | 0.575935 | 0.550147 |
| pos-sequence | 0.571010 | 0.549159 |
| combined-coarse | 0.570685 | 0.545140 |
| combined-factor-sequence | 0.570392 | 0.557696 |
| combined-coarse-morph | 0.569679 | 0.552640 |
| pos-dependency | 0.568718 | 0.545991 |
| pos-bigram | 0.567776 | 0.550528 |
| combined-factor-edge | 0.564361 | 0.550886 |
| combined-dependency | 0.563555 | 0.542349 |
| combined-structure | 0.562875 | 0.542465 |
| factor-morph-sequence | 0.562236 | 0.550219 |
| pos-trigram | 0.560014 | 0.539051 |
| coarse-morph | 0.557129 | 0.552738 |
| combined | 0.555916 | 0.541904 |
| coarse-pos | 0.552810 | 0.532455 |
| lexical-bigram | 0.549896 | 0.537669 |
| class-plus-skip | 0.547354 | 0.537894 |
| class-structure | 0.546877 | 0.532787 |
| class-plus-trigram | 0.539436 | 0.528350 |
| factor-morph-edge | 0.530744 | 0.517571 |
| class-bigram | 0.527956 | 0.528630 |
| dependency-edges | 0.526519 | 0.514688 |
| constant | 0.500000 | 0.500000 |

Combined factorized sequences improve the combined morphology baseline by +.000712 macro (11 sources improve, six worsen) and +.005056 pair-weighted. Fine POS combined still leads macro (.576291). Factorized sequences alone exceed coarse morphology alone by .005107 macro, but are weaker weighted. Edge additions reduce macro relative to combined morphology by .005318, although ten sources improve and seven worsen; edges alone reach only .530744 macro. Retained occurrences: x 177,574/178,324; y 214,242/225,053; z 151,125/154,155. Occurrence coverage does not establish discriminative value. Source omissions are aggregation sensitivity, not refitting or confidence intervals. Figure R137 includes all 24 arms. Rendering not visually verified. No model selection, scorer or codec change.

## Frozen external SAD validation (preflight only)

Use the already reserved journal-sourced subset of the Syntactic Acceptability Dataset [131,132]. The paper documents 500 journal sequences and 500 textbook sequences sampled from CoLA, with literature grammaticality labels and mean human acceptability ratings on a 1–7 scale (plus normalized and binary forms). Textbook entries cannot provide independent transfer from CoLA. Pin SAD commit c153b6ac7bf6917183dd7d36ed7622ebc6e7fd66 and blob b38fb571223438f07ff1006cc808422f44ccf20f. The attempted header-only connector fetch returned one data record because the file is headerless; the same example is published in Table 1. It exposed one judgment and text before the protocol freeze, not a score or model outcome; no further SAD rows inspected. The candidate is public and not wholly unseen. Do not redistribute original source sentences; publisher CC0 covers ratings and selection/arrangement, not original quoted text.

The [protocol](syntaxfable-sad-protocol-v1.json) was committed at e59be1d52a56a840a183c563fe9083af90231fc1 before any further data retrieval. Freeze the 24 existing configurations (23 train-only count models and constant control). For a future evaluation fit only on the full pinned CoLA training partition, verify feature identities and never fit or select based on SAD or BLiMP. Primary endpoint: Spearman association between model scores and the published mean human ratings among journal records without exact normalized overlap with CoLA training or either side of any BLiMP pair. Exact numeric ties use average ranks, constant correlations undefined rather than assigned zero. Report literature grammaticality AUROC separately, normalized rating correlation and binary human-rating AUROC using paper section 3.2's threshold (exact 0.5 uses the literature label). The binary measure is secondary and partly inherits the literature label at the midpoint. Retain eligible duplicated normalized rows in primary analysis, report a smallest-ID-per-normalized-text sensitivity. Exact overlap screening is not semantic deduplication or proof of pretraining independence. Do not equate graded acceptability with human memory or compare different-task AUROC/accuracy/rank metrics as if identical.

Current implementation is deliberately metadata-only: require exact SAD and training blob hashes, pinned clean historical BLiMP revision, 1,000 expected SAD records including 500 journal rows, seven fields and valid rating domains. Validate unique IDs and count source labels, missing optional binary fields, exact overlap union and eligible duplicates without emitting raw sentences, scores or rating distributions. Four fixture tests and separate CI preflight emit a compact receipt only. Actual source schema/coverage checks and new tests pending; no SAD model scoring implemented or executed yet. Fail closed on unexpected schema, preserve primary endpoint and record any schema-only fixes.

## Dated source register

1 January 2027: queries "Juzek Syntactic Acceptability Dataset preview column linguistic_journal rating TSV 2024" and "Juzek syntactic acceptability dataset preview seven columns mean standard error journal textbook grammaticality 2024". Consulted primary paper [131] https://aclanthology.org/2024.lrec-main.1401.pdf, Table 1 and sections 3–3.2 (text extracted; section 3.2 page image verified, Table 1 screenshot unavailable). Supports source split, graded and binary labels, and threshold convention. Primary abstract https://aclanthology.org/2024.lrec-main.1401/ and arXiv https://arxiv.org/abs/2506.18120 (metadata/abstract; duplicates); publisher repository [132], exact pinned file via connector first line, Git blob verified; previously inspected README and license remain applicable. Other search results (OpenReview duplicate PDF, author profile and secondary summaries) not relied on. Häussler and Juzek 2020 chapter DOI 10.1093/oso/9780198840558.003.0013 and data-convergence article DOI 10.1515/zfs-2020-2008 indexed abstracts are contextual leads only. No new inferential method, exhaustive literature review or independent performance claim. Original hosted ZIP and its complete member bytes directly audited as above. No SAD model outcome inspected.
