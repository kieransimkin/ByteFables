# SyntaxFable soft interpolation — 1 January 2027

## Fixed matched design

PR #257 merged at 71864cced3c5b31df5ee311b73ecd609cbca2d1c. All twelve PR-head workflows for #255, #256 and #257 passed, including dedicated strict independent-ledger checks (runs 52876765042, 52877385790 and 52878892819). This is workflow status verification, not a new independent artifact audit.

Fixed soft interpolation before scoring at 9a16c1aee617192c333cb4afc6b6f4f92332014c. Reuse the known hard-backoff slot alignment, training vocabulary, count scores, zero slots and denominator. For a slot with both lexical score L and class score C, output alpha L + (1-alpha) C; use alpha = 1/2 (equal), n/(n+2) (occurrence), or s/(s+1) (source), where n counts training occurrences of that lexical feature and s counts distinct training sources. Only one available score receives full weight; neither receives zero. These are fixed heuristics, not fitted interpolation weights or normalized probabilities. Comparing against known hard backoff isolates the introduction of soft mixing at otherwise identical slots. Comparing against combined count additionally changes unigrams and normalization. No parameters tuned on held data.

Independent JavaScript execution verified the Git blobs of the soft design f596ad002902af741df6954ba07aae14cc56dccc, hard implementation a96f0d170e1be96113d947ed1832dead156f3a2e, baseline 4ba136cd459da36188cfb66a7dd3f1bef34bf15e, prior ledger a5487d85c74056e5c875e5eb566476c2da7a8865 and training corpus d5722199f4dae228941f31c3bbadc00feb0ede93. SHA-1 self-test abc passed. All 102 hard/control fold records reproduce exact integer pair counts and vocabulary and hard-tier counts. Same 17 source folds, 8,551 rows, 26 overlap exclusions and 1,687,005 within-source pairs per arm. Compensated sums in JavaScript; native Python execution pending.

## Results

| Arm | Source-macro AUROC | Within-source pair-weighted AUROC |
|---|---:|---:|
| lexical-bigram | 0.549896 | 0.537669 |
| class-bigram | 0.527956 | 0.528630 |
| combined | 0.555916 | 0.541904 |
| backoff-known | 0.554530 | 0.540103 |
| backoff-shared | 0.545284 | 0.537048 |
| constant | 0.500000 | 0.500000 |
| soft-equal | 0.553004 | 0.540985 |
| soft-occurrence | 0.550489 | 0.542194 |
| soft-source | 0.552498 | 0.541603 |

Each soft arm covers 74,257 slots: 32,476 both-known, zero lexical-only, 40,285 class-only, 1,496 missing. Lexical coefficient mass: equal 16,238; occurrence 26,822.748473; source 25,336.705852. The soft weights differ only for both-known slots. Relative to known hard backoff, equal improves 8/17 sources, occurrence 8/17 and source 10/17, but macro deltas are -0.001526, -0.004041 and -0.002032. Relative to combined count, all three macro deltas are negative (-0.002912, -0.005427, -0.003419); occurrence-weighting has the highest pair-weighted AUROC among these nine arms, by only 0.000290 over combined count. This is a descriptive weighting trade-off, not an independently confirmed improvement. Repeated exploratory use of the same training-source folds limits inference. Retain all arms, per-source contrasts and tier counts.

## Reproducibility and provenance

Three regression tests and a dedicated native CI workflow compare the full shared independent ledger (exact counts, metric tolerance 1e-12, lexical weight mass tolerance 1e-9 due to its magnitude); execution and figure rendering pending. Figure R127 is generated from the independent ledger.

Literature scoping, web search 1 January 2027: queries "Chen Goodman empirical study smoothing techniques language modeling interpolation ACL 1996" and "Jelinek Mercer interpolated estimation Markov source parameters sparse data language modeling interpolation". Consulted Chen & Goodman (1996), ACL 310–318, https://aclanthology.org/P96-1041/ and https://arxiv.org/abs/cmp-lg/9606011 (metadata/abstract; existing [96]); Chen & Goodman (1999), Computer Speech & Language 13(4), 359–394, https://doi.org/10.1006/csla.1999.0128 (publisher abstract; existing [101]). Their comparisons motivate considering interpolation and data sparsity, not the present fixed acceptability ranking coefficients or a predicted advantage. Duplicate author/institutional mirrors and indexed PDF snippets were scoping leads, not separately relied upon; Harvard technical report https://dash.harvard.edu/entities/publication/73120378-fb0f-6bd4-e053-0100007fdf3b, Microsoft research record, Cornell/Penn mirrors, Chen thesis cmp-lg/9606014 and indexed Jelinek/Mercer scan https://rdhawkins.com/wp-content/uploads/2023/07/4404_recap_document.pdf not independently reviewed in full. Other lead: UvA indexed smoothing appendix https://pure.uva.nl/ws/files/4314650/57556_21.pdf not used. No exhaustive review or novelty claim. Existing CoLA [117] training-only data and original copyright/source register apply; exact primary partition https://github.com/nyu-mll/CoLA-baselines/blob/dd095d3646ed05a315280aaa8ed4ec84ba435b3e/acceptability_corpus/cola_public/raw/in_domain_train.tsv, full training text accessed. No development access, human memory inference, model promotion, deployment, frozen scorer or codec change.
