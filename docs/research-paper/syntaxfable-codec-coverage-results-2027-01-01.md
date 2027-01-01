# Public codec feature coverage results and fixed-weight contributions — 1 January 2027

## Hosted evidence

PR #282 merged at d42b6a4419fb67a03161f321b05ed4ffc45947da. All five workflows passed: coverage [53089360495](https://github.com/kieransimkin/ByteFables/actions/runs/53089360495), public codec panel 53089360393, charts 53089360424, lexical 53089360366, Tests 53089360460. Downloaded artifact 18381077558 (315,902 bytes), ZIP SHA-256 b228f9554ddbc27b3c723be378bb57de657b898cee34205074d4c74cc0300d65 independently matched GitHub metadata. Coverage JSON ffd7de3ce0e47372d719b649692b66b387e89f90cbb96ebdc933c7ae06dbcd4d (3,187,114 bytes), audit d645492cf0aacf9f2f76962dff0b4e489916de3c1dbc5560a89f32f9dfb4bf66, environment bd9dbeac0fd568dad4394fd4fb93d0d03e0e64a1df15d2d5849b48b8d92082df. Compared to exact original score report from artifact 18379537491: SHA-256 f89f7bca88290214cc2a5332f14eff06607ac0bc36ea9d1dcd1b4c2662f78c35. Separately ran a Python/Fraction calculation of all 14,720 nonconstant row-arm records and all 506 group-arm aggregate records, including namespace totals, occurrence counts, no-known counts, pooled coverage and story-macro averages. Verified row identity and equality of all 15,360 historical score cells (including 640 constant values), maximum deviation exactly zero. This checks emitted count arithmetic and archived score reproduction, not independent feature extraction. The [hosted ledger](syntaxfable-codec-coverage-hosted-v1.json) pins all width-level results, lexical namespace counts, full canonical summary SHA-256 728144f94d00dc215d47538c5dcb2783ae021d2b65146ebc1a0764f3dfdde75d, and ordered row integer projection f4cdaae721ae6370236778a3e76259d24e3cd6f76866dd74637bd28d02355487. The projection contains genomeId, bytes, index, textSha256 and each arm's total, known and byKind counts; canonical JSON sorted compact keys.

| Arm | 256-bit known/total | 264-bit known/total | No-known stories 256/264 |
|---|---:|---:|---:|
| class-plus-skip | 15099/15104 (99.97%) | 15804/15808 (99.97%) | 0/0 |
| class-bigram | 7709/7712 (99.96%) | 8062/8064 (99.98%) | 0/0 |
| class-structure | 22445/22496 (99.77%) | 23514/23552 (99.84%) | 0/0 |
| class-plus-trigram | 15055/15104 (99.68%) | 15772/15808 (99.77%) | 0/0 |
| pos-bigram | 7683/7713 (99.61%) | 8037/8065 (99.65%) | 0/0 |
| coarse-pos | 14892/15106 (98.58%) | 15652/15810 (99.00%) | 0/0 |
| dependency-edges | 7154/7393 (96.77%) | 7563/7745 (97.65%) | 0/0 |
| factor-morph-edge | 6114/6412 (95.35%) | 5864/6079 (96.46%) | 0/0 |
| factor-morph-sequence | 23955/26530 (90.29%) | 23610/26168 (90.22%) | 0/0 |
| pos-dependency | 19688/22499 (87.51%) | 20758/23555 (88.13%) | 0/0 |
| pos-sequence | 12534/15106 (82.97%) | 13195/15810 (83.46%) | 0/0 |
| coarse-morph | 12352/15106 (81.77%) | 13056/15810 (82.58%) | 0/0 |
| combined-factor-sequence | 59612/79236 (75.23%) | 60987/81338 (74.98%) | 0/0 |
| combined-coarse | 38197/52706 (72.47%) | 39973/55170 (72.45%) | 0/0 |
| combined-parser | 42993/60099 (71.54%) | 45079/62915 (71.65%) | 0/0 |
| combined-factor-edge | 41771/59118 (70.66%) | 43241/61249 (70.60%) | 0/0 |
| combined-pos | 35839/52706 (68.00%) | 37516/55170 (68.00%) | 0/0 |
| combined-dependency | 30459/44993 (67.70%) | 31884/47105 (67.69%) | 0/0 |
| combined-coarse-morph | 35657/52706 (67.65%) | 37377/55170 (67.75%) | 0/0 |
| pos-trigram | 4851/7393 (65.62%) | 5158/7745 (66.60%) | 0/0 |
| combined-structure | 23305/37600 (61.98%) | 24321/39360 (61.79%) | 0/0 |
| combined | 8569/22816 (37.56%) | 8869/23872 (37.15%) | 0/0 |
| lexical-bigram | 860/15104 (5.69%) | 807/15808 (5.11%) | 21/29 |

Lexical-only coverage is 860/15,104 (5.69%) and 807/15,808 (5.11%). Word occurrences alone: 1,619/15,136 (10.70%); lexical bigram occurrences: 48/15,776 (0.30%). Fifty of 640 stories (21 at 256 bits and 29 at 264 bits) have no retained lexical features and therefore receive the zero fallback. Other nonconstant arms have no zero-known cases. Factorized morphology sequence coverage is 90.29%/90.22%; dependency-attribute edges 95.35%/96.46%; class bigrams 99.96%/99.98%. High coverage does not establish good discrimination; the earlier class-only and dependency results already illustrate this. Coverage measures occurrences, not distinct vocabulary types or parser correctness. Figure R142 covers all 23 arms; visual rendering not yet verified. No human ratings, model selection or frozen codec modification.

## Next fixed diagnostic: score decomposition and hypothetical omission

The original known-feature score is the sum of retained occurrence weights divided by retained occurrence count. For namespace k, let n_k be its known occurrence count, W_k its sum of weights, N the total known count, and S the original score. For N>0, define signed contribution C_k=W_k/N and known share n_k/N. The sum of C_k equals S (within numerical tolerance). If N=0, preserve the historical zero fallback, all contributions zero and known shares undefined. The mean known weight W_k/n_k is undefined when n_k=0; this is distinct from a real learned zero. Compute a descriptive fixed-weight omission score S_{-k} using all retained occurrences outside k, with original zero fallback if none remain, and delta S_{-k}-S. This removes a group from the existing arithmetic only, without retraining, recalibration, changing the parser, or claiming causal feature importance. It can reveal whether a frequent feature family dominates by count, by signed weights, or neither. Mean contributions can cancel, so report mean absolute contribution and omission delta magnitudes too.

Use all 640 archived public stories, all 23 nonconstant arms, and the same pinned CoLA-only fit, model versions, feature hashes and vocabulary sizes. Require exact equality of all historical scores and both prior coverage digests before emitting output. Summarize each width and each genome plus all stories at that width, counting generated and known namespaces and pooled known shares. Compute means over all stories in the group, treating absent namespaces as zero contributions and zero omission deltas; count newly created zero-known fallbacks only where the full score originally had known features. No threshold, optimization, model selection or human-review changes. Independent NumPy auditor checks source/score identity, historical integer projection, all signed arithmetic, omission scores, group counts and averages. It does not independently regenerate the feature weights. Four fixtures and dedicated CI added. New contribution measures, tests and rendering pending.

## Dated source register

1 January 2027: original #282 workflows, downloaded coverage artifact and original score report; existing pinned feature implementation, occurrence support diagnostic, and prior CoLA/SAD/codec-panel ledgers. The new diagnostic is an algebraic decomposition of the already implemented arithmetic mean, not a new statistical estimator or external scientific claim. No additional literature consulted. No model promotion, production scoring change, human-memory inference or new human judgments.
