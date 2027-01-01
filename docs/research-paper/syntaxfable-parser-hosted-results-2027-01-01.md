# Frozen parser results and family ablation — 1 January 2027

PR #261 merged at 000200b95b28138975867a2d5d45797f99420bcf. All four workflows passed. Dedicated run [53073676863](https://github.com/kieransimkin/ByteFables/actions/runs/53073676863), artifact 18373728982, head 0ff66341b4fb2a87930a8745613036389729306a. Downloaded ZIP SHA-256 matches GitHub metadata: f6ea6cedb1f466695f2074f55cdf8d2220c54e6daada0778accc7ec951638c00. Report SHA-256 8a59738a8248e4b016d89be26ca61e1114c1dfbbca30867392237111bc8476c0; audit c24e1a8f6d69a3491c1fbf8b6199c8143493bfe5892403ad72ee0fc6a088a874; environment bd9dbeac0fd568dad4394fd4fb93d0d03e0e64a1df15d2d5849b48b8d92082df; parser feature hash dfc23f28f635c79ac8548952f4c91c2e00ce55d2dcc65e65af020b3af0d4c719. Hosted audit prior-ledger SHA-256 5116d2399e43abec702fd8d34740c901dbc9b063c6c891808201ab93b01c64d9. CPU spaCy 3.8.7, en_core_web_sm 3.8.0, tok2vec/tagger/parser/attribute_ruler, batch 64, one process; Click 8.1.8 and Typer/typer-slim 0.15.4 verified in environment receipt. No parser prediction reproduction outside hosted runtime yet.

Independent NumPy direct score-difference calculation checked all 8,551 row indices/groups/labels/score vector keys, 204 fold/arm integer pair records (20,244,060 comparisons), every summary and paired contrast count and macro delta. All matched. Pinned ordered source/fold integer projection SHA-256 d8def7be1c1da53e0764e763b43ad0af00bd382877b0143468743efc36281688; JSON sorted keys and compact separators. Hosted coverage consistency passed. Arithmetic agreement does not establish correctness of predicted syntax or absence of pretraining overlap.

| Arm | Source-macro AUROC | Within-source pair-weighted AUROC |
|---|---:|---:|
| class-bigram | 0.527956 | 0.528630 |
| class-plus-skip | 0.547354 | 0.537894 |
| class-plus-trigram | 0.539436 | 0.528350 |
| class-structure | 0.546877 | 0.532787 |
| combined | 0.555916 | 0.541904 |
| combined-parser | 0.575935 | 0.550147 |
| combined-structure | 0.562875 | 0.542465 |
| constant | 0.500000 | 0.500000 |
| dependency-edges | 0.526519 | 0.514688 |
| lexical-bigram | 0.549896 | 0.537669 |
| pos-dependency | 0.568718 | 0.545991 |
| pos-sequence | 0.571010 | 0.549159 |

Combined parser improves over combined structure in 12 sources, worsens four, ties one; macro delta +.013059731, pair-weighted delta +.007681661. POS sequences alone exceed combined structure on macro and pair-weighted AUROC, while dependencies alone underperform it. POS plus dependencies is weaker than POS alone; the comparison changes feature mass and normalization. Known feature occurrences: POS bigrams 74,815/75,305; POS trigrams 61,524/66,754; edges 56,551/58,183; roots 8,567/8,571. Zero-known rows: zero for each parser arm. High occurrence coverage does not imply good discrimination. The comparison is exploratory on repeatedly reused source folds, not independent confirmation; pretraining overlap unknown, no selection.

## Fixed follow-up

Four new arms committed at 03688bfcedce12c1b33a862eab7f6cd857795799 before measurement: combined structural plus POS only, combined structural plus dependencies only, POS bigram only, POS trigram only. Same parser, count estimator, source folds and vocabulary threshold. Require identical prior parser feature hash and exact ordered fold integer count digest before adding any arm. Preserve all twelve original arms. Three synthetic tests and hosted workflow added. New measurements and tests pending. Figure R130 represents measured previous run only; rendering pending. No model promotion, codec or scorer change, development partition or human-memory evidence.

## Source register

Internal reconciliation of prior protocol [syntaxfable-parser-features-2027-01-01.md](syntaxfable-parser-features-2027-01-01.md) and existing manuscript references [117,120–123]. Consulted GitHub workflow metadata, original ZIP, report, audit and environment (full bytes, hashes above), prior repository implementation and registered protocol. No new scientific method or external claim: fixed feature-family ablation of already defined features, not a new prior-art contribution. Existing literature register applies; no fresh literature search performed. No novelty claim.