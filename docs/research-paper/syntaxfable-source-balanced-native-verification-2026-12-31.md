# SyntaxFable source-balanced native verification — 31 December 2026

## Evidence and reconciliation

PR [#253](https://github.com/kieransimkin/ByteFables/pull/253) merged at 0d05301cc1a3e36f45989b6ec73ccf97a36594a0. All four PR-head workflows completed successfully, including [native source-balanced workflow 52861223884](https://github.com/kieransimkin/ByteFables/actions/runs/52861223884), at b6beb0fe469230166c3aadb69adf4ede1b669d72. Retrieved artifact 18291062790 (779,105 bytes) and verified the ZIP SHA-256 against the GitHub artifact digest: be6e0a498199eb495096fe873b2fe30cb678c2983e98c1d5af9211aefbdccf8a. Its sole member, syntaxfable-source-balanced.json, has SHA-256 ff5d38a2b65d07115ec8d6359e6fe08245e68bd5b4ffaceb08d3659c1747f5ae.

Compared the shared metadata, ordered fold summaries (excluding native-only held rows), class masses, vocabularies, pair counts, aggregate summaries and paired contrasts with independent ledger Git blob a17a6de6f14ba001efeeb3618b3076f2d3eff6be. A JavaScript/Python canonical projection with recursively sorted keys, integer values rendered as decimal strings, non-integral metrics rounded to ten decimal places, and compact JSON returned the same 53,662-character length and FNV-1a 64-bit fingerprint 3a16c05ef21a2c89. This is a rounded consistency fingerprint, not a cryptographic identity proof or the new strict comparator's execution. Tie tolerance separately confirmed at 1e-12.

Independently recomputed concordant, discordant and tied counts directly from the downloaded native row scores using explicit pair differences at the recorded 1e-12 tolerance (no model import); all 85 fold/arm records matched exactly. Verified 8,551 held rows' within-fold indices and source identifiers, covering 17 source folds. The per-arm denominator is 1,687,005 within-source positive-negative pairs. The independent summary has no row scores, so individual score parity across implementations is not asserted. No changed result or Figure R124 values.

| Arm | Native source-macro AUROC | Native pair-weighted AUROC |
|---|---:|---:|
| Count lexical bigram | 0.549896 | 0.537669 |
| Source-balanced lexical bigram | 0.539469 | 0.532097 |
| Count combined | 0.555916 | 0.541904 |
| Source-balanced combined | 0.538756 | 0.536173 |
| Constant | 0.500000 | 0.500000 |

Both balanced arms improve six and worsen eleven sources. This reconciles the source-balanced experiment, not the separate safeguarded logistic transfer experiment.

## Durable regression gate

The new comparator requires exact shared structure, integer counts, scope flags and identities, absolute metric tolerance 1e-12, and exact pair arithmetic on native held scores. It rejects changed pair counts, malformed row scores, changed scope and nonfinite values. Integral JSON metrics may use integer or float representation; counts cannot. The hosted workflow now runs regression tests and uploads a parity receipt with both JSON SHA-256 digests. Execution of the new comparator and new regression tests is pending hosted CI; the independent artifact arithmetic and rounded projection above were executed. No fitting change, new dataset, development read, promotion or codec change.

## Dated source register

Internal continuation of established CoLA protocol [117], no new external scientific claim or literature search. Consulted the repository's AGENTS.md, merged #253, native workflow and artifact metadata, source-balanced Python implementation and independent ledger, and existing manuscript and provenance record. Exact primary-source links and commitments above; full native JSON and repository sources inspected. Native artifact retained by GitHub under its retention policy; no raw corpus text or trained weights published. The experimental unit remains repeated related training-source folds, not independent human participants or evidence of memorability.
