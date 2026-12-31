# SyntaxFable safeguarded transfer native verification — 31 December 2026

## Completed checks

PR #254 merged at 4a8b735da498d4aa9fbb5761d85098a5dc914f91. All four PR-head workflows passed. Retrieved the source-balanced parity artifact 18291768842 from [run 52875503923](https://github.com/kieransimkin/ByteFables/actions/runs/52875503923); ZIP SHA-256 7d28c6140537ab677b2451e4e88f8723bc1a51e9e3cae347be676ab140c2afba matches GitHub. The parity receipt SHA-256 is 0b5735794c41091dbdbc3f9a93a312d7214cbba8f3dc22db347329addb86d5f8. It reports 85 fold/arm checks, 8,551 held rows, 17 sources, matched independent summary and matched row pair counts. Native report SHA-256 ff5d38a2b65d07115ec8d6359e6fe08245e68bd5b4ffaceb08d3659c1747f5ae matches the previous artifact.

Retrieved native safeguarded transfer artifact 18289163923 from [run 52859595507](https://github.com/kieransimkin/ByteFables/actions/runs/52859595507), PR #252 head 409b19f469d9ba346f5cf23bd25aed874622633d. ZIP SHA-256 26712e129698bca4767059b4eafdcd3fc3784e9421ef9a146c7345194addf787 matches GitHub; JSON SHA-256 7592fbd6fdc77cc0655fbd8d29a5a1288ac1a2bd1c49e4e72ab935761a5f7e1a. Compared the shared metadata, options, ordered fold summaries, full optimization traces, counts and paired metrics against independent ledger Git blob 3922694588ad1781416b54fce71f1250174bd186 using separate JavaScript and Python sorted-key compact JSON projections. Native-only row scores were excluded; integral numbers represented as decimal strings and non-integral metrics fixed to 12 decimal places. Both projections have length 436,503 and FNV-1a 64-bit fingerprint c75c16c9d39e95e9 (also identical at 8, 9, 10 and 11 decimal places). Rounded fingerprint agreement is not an exact cryptographic identity proof, and individual score parity is not asserted.

Independently recomputed all 119 fold/arm pair counts using direct positive-negative score differences in NumPy with the specified 1e-12 tie tolerance. All matched. Checked 8,551 held row indices and source identifiers. Each arm has 1,687,005 within-source pairs; the seven arms together contain 11,809,035 pair comparisons (not independent observations). Independently audited all 34 fixed and safeguarded optimization trace pairs for initial objective agreement, accepted-step counters, scale/backtrack consistency, nonincreasing loss, final gradient tolerance and final objective below fixed40. All passed. Lexical bigrams converge in 25–42 steps (largest final gradient norm 9.941353792225237e-6); combined features in 97–115 steps (largest 9.994594314066657e-6).

| Method | Lexical bigram macro AUROC | Combined macro AUROC |
|---|---:|---:|
| Count | .549896 | .555916 |
| Fixed40 | .520322 | .523210 |
| Safeguarded | .531812 | .534849 |
| Constant | .500000 | .500000 |

No change to Figure R124 or the scientific conclusion: better optimization does not resolve weaker average source transfer. These repeated exploratory folds do not establish human memory performance or independent generalization.

## Regression gate

The new transfer verifier reuses the existing strict comparison and held score audit, adds full optimizer option/trace comparison and trace invariants, and produces SHA-256-linked receipts. New CI and four regression tests await execution; the separate artifact arithmetic and trace audit above have been executed. No training, selection, model promotion, codec change or development read.

## Dated source register

Internal verification of established CoLA protocol [117], no new literature or dataset claim. Consulted merged PRs #252–254, native workflow artifacts and metadata, the committed transfer runner and independent ledger, existing parity verifier and manuscript. Exact links, versions and digests above. Full native JSON inspected; no raw corpus sentences or trained weights committed. Original source register and copyright notice remain applicable.
