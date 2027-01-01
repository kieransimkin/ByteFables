# Parity-delimited tails — 1 January 2027

## Prior evidence

Merged [#342](https://github.com/kieransimkin/ByteFables/pull/342), main 1584b236c3c55ba7fecf08db191b3a81b8868ae1. All four jobs in [PR segmentation audit](https://github.com/kieransimkin/ByteFables/actions/runs/53141997017) passed. Inspected jobs 164561653477 (8), 164561653825 (16), 164561653703 (24), 164561653767 (32). All 20 audited configurations were grammatically ambiguous at all-length scope and both exact primary lengths. The common shortest witness was “Ben tapped. Flutes bewitched ants.” versus “Ben tapped flutes. Bewitched ants.” These are legal grammar paths, not established checksum-valid or encoder-occupied payloads. The earlier #341 sample had 2,560/2,560 unique parses; that sample does not contradict the exhaustive counterexamples. General Tests and main rerun were pending at initial inspection. Artifact bytes were not independently downloaded.

## New language

Retain both-tense finite two-word openings and all bidirectional three-word openings from #339. Restrict every tail phase to exactly two words by projecting the existing grammar to accepted paths of length two. Keep the same periodic anchor requirements, vocabulary, scene/role assignments and original two-word tail language. No extra delimiter, checksum bit or word is inserted.

For total length W, any legal segmentation must use opening length L=2 when W is even, L=3 when W is odd: all other clauses have length two. Thus every boundary is determined by W alone. The deterministic source story grammar then permits at most one legal path for those boundaries. This is a direct all-length argument, independent of checksum or payload mapping, and is independently checked by the synchronized-product audit from #342. Fixed-length coding's unambiguous boundaries are a standard principle [155]; the whole mixed-opening construction relies on the additional parity argument, not an assumption that its opening language is prefix-free.

Let O2 and O3 be per-scene opening counts, A anchored pair radix, F full pair radix, k the number of tail pairs and p the anchor period. With L as above, k=(W-L)/2, r=ceil(k/p), the per-scene exact count is O_L A^r F^(k-r). Sum eight equal scene branches. Independent counts must equal the compiled automaton; removing triples cannot increase capacity at any exact length.

## Conditional predictions

Using the measured broad radices A=25,052,117, F=50,935,274 and total opening counts 2,304 and 1,048,576, the predicted primary schedules are:

| Required anchor every | 8 bits | 16 bits | 24 bits | 32 bits |
|---|---:|---:|---:|---:|
| 1 clause | 23/24 | 24/25 | 24/25 | 25/26 |
| 2 clauses | 23/24 | 24/25 | 24/25 | 25/26 |
| 3 clauses | 23/24 | 24/25 | 24/25 | 24/25 |
| 4 clauses | 22/23 | 23/24 | 24/25 | 24/25 |

These exact-count predictions retain the shortest parent's primary lengths at period four, though loss of three-word tail structures restricts linguistic variety. Broad period three at 16 checksum bits is predicted to require one extra word per primary payload versus the mixed-tail parent. No claim of human memorability, typo recovery, full canon or coherent narrative. These are new experimental genomes, not changes to an existing codec identity.

## Qualification

Two lexical policies × four periods × four checksum widths = 32 candidates. Independent exact counts, all-length product proof (require unambiguous, not merely a completed audit), construction certificate, canonical recovery at all supported payload sizes and words-only recovery at both primary sizes. Test matched public synthetic samples and boundaries; report role/setting coverage, opening lengths and actual anchor hits. Regression tests compare pair projection with original ranks, independent weighted compositions, both opening lengths and phase constraints. Hosted results pending; do not promote or change defaults.

## Dated source register

2027-01-01. Internal: #342 PR logs above, #341 sample audit, #339 finite-action source and measured broad radices, pinned inputs 51981473040 and 53127815784, pair projection/pruning, stateful proof and recovery modules. External search: “fixed length codes uniquely decodable codewords information theory fixed length code prefix free”. The minimum description length principle for pattern mining: a survey (2022), Data Mining and Knowledge Discovery, DOI 10.1007/s10618-022-00846-z, https://link.springer.com/article/10.1007/s10618-022-00846-z ([155], publisher search excerpt on fixed-length codes satisfying prefix-free property; no full-text review). MIT course text and other textbook/exercise PDF excerpts, secondary resources and encyclopedia mirrors were scoping leads only; PDFs not analyzed. This reference supports the standard fixed-length principle, not novelty or the experimental result.
