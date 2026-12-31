# SyntaxFable hierarchical backoff — 31 December 2026

## Fixed protocol

Merged #256 at f4b977b2be01aaee780b7a694e0e09c2ee2b7fa3; hosted coverage, chart and general workflows not yet completed at inspection. The prior coverage diagnostic motivated a fixed lexical-to-class backoff score, committed before independent measurement at a5a324dd748a0f54136b37870e87642278982634. Reuse the existing pooled lexical and class count models; for each aligned boundary-inclusive bigram, use the lexical score if in its trained vocabulary (known) or if additionally observed in at least two training sources (shared); otherwise use its corresponding class bigram score, or zero if neither is available. Average over all slots, including zero slots. No new fitted model or tuning; the fixed shared threshold is two sources. This is a ranking heuristic, not a normalized probability, Katz estimator or Brown clustering algorithm. The comparison also changes unigram inclusion and normalization, so it cannot isolate a causal backoff effect. Class labels are the existing rule-based mapping, not independently verified grammatical categories.

Independent JavaScript execution verified the Git blob identities of the fixed Python design 054421949deae6226a3e44abbc1717ac8d02886d, baseline 4ba136cd459da36188cfb66a7dd3f1bef34bf15e, prior ledger a17a6de6f14ba001efeeb3618b3076f2d3eff6be and pinned CoLA training blob d5722199f4dae228941f31c3bbadc00feb0ede93. All 34 lexical and combined count control vocabulary sizes and integer pair-count fields matched. JavaScript compensated summation differs from Python math.fsum; native execution pending. Same 17 whole-source folds, 8,551 held rows, 26 duplicate exclusions, 1,687,005 within-source pairs per arm. No development access.

## Measured results

| Arm | Source-macro AUROC | Pair-weighted AUROC |
|---|---:|---:|
| lexical-bigram | 0.549896 | 0.537669 |
| class-bigram | 0.527956 | 0.528630 |
| combined | 0.555916 | 0.541904 |
| backoff-known | 0.554530 | 0.540103 |
| backoff-shared | 0.545284 | 0.537048 |
| constant | 0.500000 | 0.500000 |

| Backoff arm | Lexical slots | Class fallback slots | Zero slots |
|---|---:|---:|---:|
| known | 32476 | 40285 | 1496 |
| shared | 28495 | 44266 | 1496 |

Each arm covers 74,257 bigram positions; the known arm uses class fallback for 54.25%. Known backoff improves 10/17 sources against lexical count and 14/17 against class count, but only 9/17 against combined count, with macro delta -0.001386. Shared backoff improves 7/17 against lexical and 8/17 against combined, with macro deltas -0.004612 and -0.010632. These descriptive repeated exploratory folds neither establish a causal mechanism nor justify selecting a new model. Negative results retained. See the complete per-source ledger and Figure R126. Three new tests, strict native ledger parity and figure rendering pending.

## Dated source register

Search engine web, 31 December 2026: queries “Katz 1987 estimation of probabilities from sparse data backoff language model original paper”, “Brown Della Pietra class based n gram models natural language computational linguistics 1992 ACL”, “Chen Goodman empirical study smoothing techniques language modeling 1996 ACL”; repeated queries “Katz 1987 estimation of probabilities from sparse data language model speech recognizer IEEE 10.1109” and “Brown Della Pietra class-based n-gram models natural language ACL 1992”. Scoping search, not exhaustive.

- Brown, P. F., Della Pietra, V. J., deSouza, P. V., Lai, J. C., & Mercer, R. L. (1992). Class-Based n-gram Models of Natural Language. Computational Linguistics 18(4), 467–480. https://aclanthology.org/J92-4003/ ; ACL metadata and indexed paper excerpts consulted. Prior use of word classes to mitigate sparsity, with potential loss of precision; not our fixed class mapping or acceptability heuristic.
- Katz, S. M. (1987). Estimation of probabilities from sparse data for the language model component of a speech recognizer. IEEE Transactions on Acoustics, Speech, and Signal Processing 35(3), 400–401. https://doi.org/10.1109/TASSP.1987.1165125 ; author-paper excerpts via University of Pennsylvania mirror https://www.cis.upenn.edu/~danroth/Teaching/CS598-05/Papers/Katz87.pdf and indexed bibliographic metadata. Prior recursive backoff for conditional probabilities, not the present rank-score fallback. Other indexed mirrors and metadata duplicates excluded.
- Chen, S. F., & Goodman, J. (1996). An Empirical Study of Smoothing Techniques for Language Modeling. ACL, 310–318. https://aclanthology.org/P96-1041/ ; abstract/metadata and indexed excerpts, existing manuscript reference [96]. Chen & Goodman (1999), Computer Speech & Language 13(4), 359–394, https://doi.org/10.1006/csla.1999.0128 ; abstract/metadata, existing [101]. Smoothing performance depends on data/model factors; no evidence that the present heuristic improves acceptability. Microsoft research page, Harvard repository and arXiv version cmp-lg/9606011 are alternative records; other search leads (thesis cmp-lg/9606014, secondary indexing sites) not used as evidence.
- Warstadt, Singh & Bowman (2019), existing [117], official training partition https://github.com/nyu-mll/CoLA-baselines/blob/dd095d3646ed05a315280aaa8ed4ec84ba435b3e/acceptability_corpus/cola_public/raw/in_domain_train.tsv ; full training text accessed and verified by Git blob; original license register applies. No raw text or weights published.

No comprehensive full-text literature review, novelty claim, human-memory inference, deployment, frozen scorer change or codec modification.
