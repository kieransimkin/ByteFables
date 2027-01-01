# SyntaxFable longer-range class features — 1 January 2027

## Fixed protocol

PR #258 merged at d2d3ce69b8bddb12d6f47d471961102d6160829a. Its four workflows were queued/in progress at inspection. Fixed the new feature design before independent scoring at 28cb445f822e5ab973f31504e6c0996aad66fa11. Preserve the existing deterministic token and class mapping, start/end boundaries, training occurrence threshold of two, class-conditional add-one count estimator and mean of known feature log ratios. Add contiguous class triples (t: prefix), ordered distance-two class pairs (s: prefix), or both to the class bigram features. Add both to the existing combined lexical/class model in the fourth arm. A skip pair spans exactly one intervening token or boundary position; this is a linear class-sequence feature, not a dependency edge, POS tag, or explicit grammatical analysis. All configurations fixed before evaluation; no threshold tuning.

Independently executed the design in JavaScript with verified Git blob identities: structural design f545a041f13f425783cbc4ffdd2166e1c6910e2f, baseline 4ba136cd459da36188cfb66a7dd3f1bef34bf15e, prior hard-backoff ledger a5487d85c74056e5c875e5eb566476c2da7a8865, official training blob d5722199f4dae228941f31c3bbadc00feb0ede93. SHA-1 abc self-test passed. Reproduced all 68 control fold integer pair-count records and all corresponding vocabulary sizes. Same 17 source folds, 8,551 held observations, 26 normalized overlap exclusions, 1,687,005 within-source pairs per arm. JavaScript compensated sums, not native Python math.fsum; strict hosted parity remains pending.

## Measured results

| Arm | Source-macro AUROC | Within-source pair-weighted AUROC |
|---|---:|---:|
| class-bigram | 0.527956 | 0.528630 |
| lexical-bigram | 0.549896 | 0.537669 |
| combined | 0.555916 | 0.541904 |
| class-plus-trigram | 0.539436 | 0.528350 |
| class-plus-skip | 0.547354 | 0.537894 |
| class-structure | 0.546877 | 0.532787 |
| combined-structure | 0.562875 | 0.542465 |
| constant | 0.500000 | 0.500000 |

Adding both feature families to combined count yields macro delta +0.006959 (10 improved, seven worsened), pair-weighted delta +0.000562. Class-plus-skip beats the class bigram control in 13 of 17 sources, but remains below the original combined model. Class-plus-trigram improves macro but slightly worsens pair-weighted AUROC relative to class bigrams. The combined-structure model's known occurrence coverage is 72,761/74,257 class bigrams, 57,332/65,706 class trigrams, 63,721/65,706 skip pairs, 56,018/65,706 word unigrams, and 32,476/74,257 lexical bigrams. Occurrence coverage is not a count of independent samples. All fold metrics, feature mass counts, vocabulary sizes and paired comparisons retained. The addition changes both the feature space and the mean-score denominator, so it is not a pure causal test of long-range evidence. Related training-source folds have been reused repeatedly; the gain is exploratory and does not justify promotion or an independent generalization claim.

## Reproducibility and references

Three regression tests, pinned training-only native workflow and strict independent-ledger comparison added. Tests, hosted execution and Figure R128 rendering pending. No development reads, human-memory evidence, model selection, deployment, frozen scorer or codec changes.

Web scoping search 1 January 2027: "class based n gram models Brown 1992 class trigrams ACL" and "syntactic n grams language model skip grams grammatical acceptability CoLA Warstadt 2019". Existing primary references [118] Brown, Della Pietra, deSouza, Lai & Mercer (1992), Computational Linguistics 18(4), 467–480, https://aclanthology.org/J92-4003/ (ACL metadata and indexed paper excerpts, including discussion of class trigram sparsity versus precision); [117] Warstadt, Singh & Bowman (2019), TACL 7, 625–641, https://aclanthology.org/Q19-1040/ (abstract and indexed author-paper excerpt), establishing acceptability context and limits. Neither establishes superiority of our fixed rule-based classes or skip features. Other search leads: NYU CoLA annotated archive https://archive.nyu.edu/handle/2451/60441 (abstract); author preprint https://arxiv.org/abs/1805.12471 (duplicate); earlier class-project paper at https://alexwarstadt.com/wp-content/uploads/2018/05/neural-network-grammaticality_class_final-1.pdf (indexed excerpt, earlier version); Warstadt et al. linguistic analysis https://arxiv.org/abs/1901.03438 (abstract, not used for feature design); class-based translation paper https://staff.science.uva.nl/c.monz/ltl/publications/coling_2014.pdf (indexed excerpt, different task, not used as evidence). No comprehensive full-text review or novelty claim. Pinned CoLA training file at https://github.com/nyu-mll/CoLA-baselines/blob/dd095d3646ed05a315280aaa8ed4ec84ba435b3e/acceptability_corpus/cola_public/raw/in_domain_train.tsv (full text accessed and Git blob checked); original source register and copyright notice apply. No raw sentences or weights published.
