# GlimmerFable — 2,048-trial held-out erasure results

**Evaluation date:** 2 January 2027  
**Primary workflow:** GitHub Actions run [53158347785](https://github.com/kieransimkin/ByteFables/actions/runs/53158347785) (post-merge push)  
**Independent PR rerun:** [53157815588](https://github.com/kieransimkin/ByteFables/actions/runs/53157815588)  
**Baseline:** [qualified-frontier v1](glimmerfable-qualified-frontier-2027-01-01.md)  
**Durable trial ledger:** Four digest-pinned per-width JSON files (8-, 16-, 24- and 32-bit) under [`data/research/`](../../data/research/), with their hashes in the [source register](source-register-glimmerfable-heldout-erasure-2027-01-02.md).  
**Revised aggregator:** [`glimmerfable-qualified-frontier.mjs`](../../experiments/mnemonic/glimmerfable-qualified-frontier.mjs)  
**Source register:** [held-out erasure provenance](source-register-glimmerfable-heldout-erasure-2027-01-02.md)

## Executive result

The four checksum-width jobs completed successfully and produced **2,048 held-out synthetic trials**: 512 per checksum width, 128 per grammar arm and 32 per arm/payload-size/position-information condition. The panel covers all sixteen frozen candidate arms, 256-bit and 264-bit payloads, and the disjoint witness indices 32–63.

| Checksum width | Correct repair | Payload ambiguous | Search budget exceeded | Correct / 512 |
|---:|---:|---:|---:|---:|
| 8-bit | 128 | 382 | 2 | 25.0% |
| 16-bit | 470 | 41 | 1 | 91.8% |
| 24-bit | 512 | 0 | 0 | 100.0% |
| 32-bit | 510 | 0 | 2 | 99.6% |

No wrong repair or wrong payload was observed. A budget outcome is not a wrong repair: the exact candidate census exceeded the fixed 100,000-candidate ceiling and the run stopped with a lower bound of 100,001. All five censored cases were in the unknown-position condition.

![Figure R234. Held-out erasure outcomes by checksum width; each bar has its own denominator of 512. Ambiguity and search-budget censoring are separate outcomes.](figures/glimmerfable-heldout-erasure-outcomes.svg)

The 24-bit arm set is the only width with no ambiguity or censored search in this finite panel. The 32-bit set has no ambiguous outcomes but two censored unknown-position cases. This is not evidence that 24-bit checksums are generally superior: the 32-bit cases are censored rather than known failures, and checksum width remains a separate design objective. **The established 32-bit production checksum choice is unchanged.** No candidate is promoted, no final model is selected, and no human-memorability claim is made.

## Protocol and denominators

- Four checksum widths: 8, 16, 24 and 32 bits.
- Four grammar arms per width: strict/broad grounding crossed with four-of-ten/one-per-two anchor policy.
- Two payload sizes: 32 bytes (256-bit entropy) and 33 bytes (264-bit entropy).
- Thirty-two held-out witness indices per arm and payload size: indices 32–63, disjoint from earlier recovery panels.
- Each witness is tested twice against the same erased text: known missing-word position and unknown missing-word position.
- The deleted token alternates between the first and second word of the missing tail clause, with 16 cases of each kind in every arm/size/position condition.
- Candidate search ceiling: 100,000 distinct candidates. Censored runs report the lower bound 100,001 and do not claim an exact census.
- One preregistered unknown-position witness per arm and size is checked by independently enumerating the complete bounded distinct candidate stream and decoding it with the canonical VM.

The 2,048-case denominator is therefore 4 widths × 4 grammar arms × 2 payload sizes × 32 witness indices × 2 position-information conditions. The known and unknown conditions are paired, not independent source stories.

## Outcomes by position information

Each cell below is out of 256 trials for that checksum width.

| Checksum | Known position: correct / ambiguous / budget | Unknown position: correct / ambiguous / budget |
|---:|---:|---:|
| 8-bit | 64 / 192 / 0 | 64 / 190 / 2 |
| 16-bit | 245 / 11 / 0 | 225 / 30 / 1 |
| 24-bit | 256 / 0 / 0 | 256 / 0 / 0 |
| 32-bit | 256 / 0 / 0 | 254 / 0 / 2 |

The unknown-position condition never produced a correct repair where its paired known-position condition failed. The paired checks also retained the candidate-count monotonicity invariant: supplying the missing position did not increase the distinct candidate census.

## Outcomes by payload size

These totals combine the four checksum-width arms and are included to reconcile the complete panel; they are not a checksum-independent population estimate.

| Payload | Entropy | Correct | Ambiguous | Budget |
|---|---:|---:|---:|---:|
| 32 bytes | 256 bits | 736 / 1,024 | 284 | 4 |
| 33 bytes | 264 bits | 884 / 1,024 | 139 | 1 |

The 8-bit 256-bit payload cases were all ambiguous (with two censored unknown-position searches); the 8-bit 264-bit cases split between the strict arms, which repaired, and broad arms, which remained ambiguous. The 16-bit results were substantially stronger but retained ambiguity and one censored case. All 24-bit cases repaired. The 32-bit cases repaired except for two censored unknown-position searches, one at each payload size.

## All sixteen grammar arms

Each payload-size result below is out of 64 trials per arm (32 known-position and 32 unknown-position). `C` = correct repair, `A` = payload ambiguous, `B` = budget-censored. Word schedules are 32-byte / 33-byte payloads.

| Checksum | Grounding / anchor policy | Words | 256-bit result | 264-bit result |
|---:|---|---:|---:|---:|
| 8 | Strict / four-of-ten | 22 / 24 | A64 | C64 |
| 8 | Strict / one-per-two | 22 / 24 | A63 + B1 | C64 |
| 8 | Broad / four-of-ten | 22 / 23 | A63 + B1 | A64 |
| 8 | Broad / one-per-two | 22 / 23 | A64 | A64 |
| 16 | Strict / four-of-ten | 24 / 25 | C61 + A3 | C60 + A4 |
| 16 | Strict / one-per-two | 24 / 25 | C58 + A6 | C57 + A7 |
| 16 | Broad / four-of-ten | 23 / 24 | C56 + A7 + B1 | C64 |
| 16 | Broad / one-per-two | 23 / 24 | C50 + A14 | C64 |
| 24 | Strict / four-of-ten | 24 / 25 | C64 | C64 |
| 24 | Strict / one-per-two | 24 / 25 | C64 | C64 |
| 24 | Broad / four-of-ten | 24 / 25 | C64 | C64 |
| 24 | Broad / one-per-two | 24 / 25 | C64 | C64 |
| 32 | Strict / four-of-ten | 24 / 26 | C64 | C63 + B1 |
| 32 | Strict / one-per-two | 25 / 26 | C64 | C64 |
| 32 | Broad / four-of-ten | 24 / 25 | C64 | C64 |
| 32 | Broad / one-per-two | 24 / 25 | C63 + B1 | C64 |

The shorter 8-bit schedules do not provide reliable recovery at 256-bit entropy. Sixteen-bit checksums offer a shorter 23/24-word broad schedule but retain ambiguity. The 24-bit arms provide 24/25 words with complete recovery in this panel. Thirty-two-bit schedules range from 24–25 words at 256 bits and 25–26 words at 264 bits, with two budget-censored cases.

## Search cost and canonical checks

Across the 2,048 trials, the audit examined **29,737,983** distinct candidates in exact censuses and performed **845,288** canonical candidate comparisons in the fixed complete-subset checks. The per-width exact-census totals were 7,984,171 (8-bit), 6,705,693 (16-bit), 7,033,487 (24-bit) and 8,014,632 (32-bit). Per-width canonical-comparison totals were 132,410, 189,063, 301,967 and 221,848 respectively.

For the 256 unknown-position trials per width, the median candidate counts were 21,929.5 (8-bit), 17,335.5 (16-bit), 19,469.5 (24-bit) and 22,689.5 (32-bit). Nearest-rank 95th-percentile counts were 73,108, 62,813, 55,231 and 70,376 respectively. The largest observed count/lower bound was 100,001 for 8-, 16- and 32-bit widths, and 98,060 for 24-bit. These are candidate-enumeration diagnostics, not elapsed-time performance claims.

The independent PR and post-merge runs matched on deterministic row outcomes, candidate censuses, examined-candidate counts, canonical comparison counts, witness digests, erased-input digests, positions and first/second tail-word classifications for all 2,048 trials. Runner-specific elapsed-time and cache statistics are not used for cross-run equality.

## Updated qualified frontier

The v2 aggregator joins the original 32 candidate/size records from the pinned v1 frontier with the new 32-case-per-condition held-out panel. It retains the earlier frontier as a separate baseline and recomputes recovery, checksum-aware and lexical-quality Pareto views using the larger denominators. Recovery now rewards both held-out known- and unknown-position correct counts and separately penalises censored searches. No weighted composite or single winner is introduced.

| Payload | Recovery frontier | Checksum-aware frontier | Lexical-quality frontier |
|---|---:|---:|---:|
| 256-bit (32 bytes) | 10 candidates | 6 candidates | 4 candidates |
| 264-bit (33 bytes) | 6 candidates | 6 candidates | 5 candidates |

These are tie-preserving non-dominated sets, not rankings. The generated v2 comparison is available as the `glimmerfable-qualified-frontier-v2` artifact from [workflow run 53239307230](https://github.com/kieransimkin/ByteFables/actions/runs/53239307230); the committed evidence files and aggregator make it reproducible after the artifact expires.

The 21-word target for 256-bit payloads and 22-word target for 264-bit payloads remain unmet. The best observed schedules in this panel are 22 and 23 words respectively. Continue reducing word count only through the existing strict lexical-confusability, exact recovery, resource and full Bass Ben & Friends cast/setting coverage gates.

## Follow-up work

1. Run a separately labelled search-ceiling sensitivity on the two censored 32-bit cases. Preserve the original 100,000-ceiling results unchanged; a higher ceiling is a new experiment, not a correction to this one.
2. Continue the 21/22-word construction work. Keep the 32-bit production checksum unchanged unless a separate design decision is made.
3. Preserve all sixteen arms, both payload widths, known/unknown pairs and adverse outcomes in future comparisons.
4. Keep human memorability and recall as separate, unmeasured questions. Synthetic erasure recovery does not establish human recall, semantic memorability or security.

## Limitations

This is a finite deterministic synthetic fixture panel. It is not a population estimate, a human study, a proof of universal recovery or a cryptographic security proof. The two budget outcomes at 32 bits are censored by the fixed search ceiling; their exact candidate counts and final recovery outcomes are unknown. The absence of wrong repairs in this panel does not prove the absence of wrong repairs outside it. A checksum is not an authenticator. No codec/genome ID, frozen control, grammar, decoder, production checksum setting or model qualification status is changed.

