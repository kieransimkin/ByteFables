# Parser ablation reconciliation and fixed POS granularity experiment — 1 January 2027

PR #262 merged at 5343706ccc9604e448d543797580d6cca8b579ce; all four workflows passed. Dedicated [run 53076148197](https://github.com/kieransimkin/ByteFables/actions/runs/53076148197), artifact 18375598774, head c849780fec724139268084e46aa5d5e7eab9187b. Downloaded ZIP matches publisher SHA-256 0ce97b84702e9cf31281e021e896e97aa0fd24e72b1e0ec5c5d1f55fe8376ec2. Report SHA-256 43dbaddf5e25c5e1a083f3d5150e5281a28a7d766a0541e1486f423ea6fb254e; environment bd9dbeac0fd568dad4394fd4fb93d0d03e0e64a1df15d2d5849b48b8d92082df; exact previous parser feature hash dfc23f28f635c79ac8548952f4c91c2e00ce55d2dcc65e65af020b3af0d4c719. Ordered 16-arm fold integer projection SHA-256 0ea0b005a16da169fcd6a061e2401b65de0a581a878b42096d077652f927e526 (source order, sorted JSON keys, compact separators).

Independent NumPy score-difference arithmetic checked 8,551 row indices/groups/labels, score vector keys, finite scores and all 272 fold/arm records, comprising 26,992,080 within-source comparisons. Concordant, discordant, tied and per-fold AUROC matched; all aggregate integer counts, macro means and paired contrasts reconciled. This audits hosted scores, not independently generated parser predictions. The historical parser feature and fold digest guards passed in hosted CI.

| Arm | Source-macro AUROC | Within-source pair-weighted AUROC |
|---|---:|---:|
| class-bigram | 0.527956 | 0.528630 |
| class-plus-skip | 0.547354 | 0.537894 |
| class-plus-trigram | 0.539436 | 0.528350 |
| class-structure | 0.546877 | 0.532787 |
| combined | 0.555916 | 0.541904 |
| combined-dependency | 0.563555 | 0.542349 |
| combined-parser | 0.575935 | 0.550147 |
| combined-pos | 0.576291 | 0.551931 |
| combined-structure | 0.562875 | 0.542465 |
| constant | 0.500000 | 0.500000 |
| dependency-edges | 0.526519 | 0.514688 |
| lexical-bigram | 0.549896 | 0.537669 |
| pos-bigram | 0.567776 | 0.550528 |
| pos-dependency | 0.568718 | 0.545991 |
| pos-sequence | 0.571010 | 0.549159 |
| pos-trigram | 0.560014 | 0.539051 |

The combined POS model improves over combined structure in 12 sources, worsens five, macro delta +0.013415971; adding dependencies alone improves eight and worsens nine, macro delta +0.000679913. Combined POS exceeds combined parser by only +0.000356240 macro (nine improve, eight worsen); neither statistical superiority nor model selection is established. POS bigrams have stronger pair-weighted AUROC than the combined POS-sequence-only arm, while the sequence union has stronger macro AUROC. No general conclusion about dependency syntax follows from the weak results of these specific count features. The comparison changes feature counts and normalization, so is not causal attribution.

## Fixed follow-up

Design commit a358044959975f4bb2b53fb59b8990da82197b43 precedes measurement. Compare four new arms: coarse POS bigrams and trigrams (u/v); coarse POS concatenated with a canonical sorted morphological feature bundle, including explicit empty marker (m/n); combined structural features plus coarse POS; combined structural features plus coarse POS and morphology. The last arm uses the morphology-augmented sequence in place of the coarse-only sequence, not both concatenated. Same frozen model, CPU pipeline, token filtering, boundaries, training vocabulary threshold and scoring. Attribute ruler supplies coarse POS and morphology, not gold annotations. Retain 16 previous arms and require exact prior feature and fold integer digests before evaluating the additional arms. Four synthetic tests and pinned hosted workflow; new evaluation, tests and rendering pending.

## Source register

Internal: original hosted ZIP, report and environment (full bytes and hashes above), existing parser protocol and prior source register, and original 17-source training-only partition. External web scoping, 1 January 2027: queries "site:spacy.io usage linguistic features coarse grained POS tags fine grained morphological features attribute ruler", "site:universaldependencies.org u pos universal part of speech tags morphology", "site:aclanthology.org universal part-of-speech tagset Petrov Das McDonald 2012". Publisher documentation [124] explains English attribute-ruler mappings and morphological features; UD [125,126] documents universal coarse tags, language-specific tags and features; historical Petrov et al. [127] primary abstract/metadata describes universal tag mapping, not the exact current UD scheme or the proposed acceptability experiment. Other retrieved UD treebank descriptions and duplicate spaCy documentation URLs are background only. No exhaustive literature search or novelty claim. External pretraining overlap unknown; repeatedly reused exploratory folds, no development reads, human-memory evidence, production scorer or frozen codec changes.

Figure R131 is the measured ablation result, not a prediction of the follow-up.
