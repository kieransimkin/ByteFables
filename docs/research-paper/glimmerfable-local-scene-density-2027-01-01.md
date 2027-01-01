# Compact scene continuity ablation — 1 January 2027

## Observed previous qualification

Merged [#330](https://github.com/kieransimkin/ByteFables/pull/330), a1ff6be2e55db834166f30948266a081f72a5f86. [Grounded density evolution 53127815784](https://github.com/kieransimkin/ByteFables/actions/runs/53127815784) and [Tests 53127815747](https://github.com/kieransimkin/ByteFables/actions/runs/53127815747) both passed. Logs of all four width jobs were inspected. Artifacts are listed and unexpired; their bytes were not independently retrieved.

| Checksum bits | Narrow global pool (32/33 bytes) | Broad global pool (32/33 bytes) |
|---:|---:|---:|
| 8 | 25/26 | 25/26 |
| 16 | 25/27 | 25/26 |
| 24 | 27/28 | 26/27 |
| 32 | 27/28 | 27/28 |

All eight reported narrow/broad finalists passed canonical recovery, each with 64+64 primary synthetic witnesses and boundary/smoke checks. All ten known roles and eight setting cues appeared at both primary widths in each finalist. The 32-bit narrow pool contains 1,754 surface tokens and 19,243,356 two-word and 181,725,584 three-word legal anchored clauses. The broad pool contains 2,568 surface tokens, 25,052,117 pairs and 249,553,964 triples. Source vocabulary 12,404 surfaces. The prior search evaluated 38/39/39/38 unique genotypes across 8/16/24/32 checksum bits. Mixed-policy frontier rows at 16 and 24 bits predict 25/26 and 26/27 respectively; they were counted but not separately selected for canonical qualification. None is an established human recall result. The 32-bit narrow and broad models match primary word lengths, so narrow is a natural specificity control, not a production decision.

## Scene continuity

The previous arm allowed every tail clause to use a token from any of the eight category pools. The new state machine splits the original 128 opening choices into eight disjoint 16-choice setting branches. Each contains the identical setting cue, four verbs and four original allowed character aliases; every opening remains reachable in the grammar. Three new policies compare the trade-off:

- Local: every tail clause must contain at least one lexical anchor from the opening setting.
- Linked: each tail clause must contain an anchor from that setting or its existing reciprocal journey partner. This is an allowed union, not a statement that travel occurs or that both settings appear.
- Local-first: a mandatory first tail clause must contain an opening-setting anchor. Every later clause must contain an anchor from the global pool.

Apply each policy to the previous narrow and broad categories, independently of checksum width. All 24 policy/checksum combinations receive independent exact count checks and canonical recovery. The graphs inherit the frozen source DAG and its anchored filter, deduplicating identical token sets (e.g. reciprocal unions). No compiler ceiling increases. Opening and tail graphs are bound into new codec identities. The strict local and local-first variants still permit semantically unrelated remaining words and unresolved polysemy; neither proves narrative coherence. Linked partners are inherited editorial relationships, not verified canon. Punctuation-free recovery and human memorability are not qualified by this experiment.

## Exact capacity and scene-balance diagnostics

Let A_i,B_i be pair/triple counts for the opening's local or linked pool; the repeated tail count C_i satisfies C_i(0)=1 and C_i(w)=A_i C_i(w-2)+B_i C_i(w-3), with negative indices zero. Whole-story capacity at W is 16 times the sum of C_i(W-3) over all eight settings. For local-first, use the global recurrence G and replace C_i(w) with A_i G(w-2)+B_i G(w-3). This requires the local clause even if the tail otherwise could be empty. Independently compare to state-machine counts, and verify certificate exact schedules. Counts are checked before claiming the 30/31-word ceiling. The scene-specific languages differ in size, so simply having every opening reachable does not imply balanced generated settings. Report every setting's exact language mass (integer capacity and parts per million, rounded down) at each primary scheduled length, along with observed fixture setting/role counts, local and linked anchor counts. These are language shares, not guarantees about the payload mapping or human impressions. No balancing or capacity equalisation is claimed. This identifies whether a next arm should trade density against setting balance.

The parent lexical category counts (narrow/broad) illustrate potential skew:

| Setting | Narrow | Broad |
|---|---:|---:|
| Kitchen disco | 391 | 656 |
| Drusillas zoo | 530 | 808 |
| Fish tank | 65 | 137 |
| Farmyard | 344 | 519 |
| Snowy dance floor | 281 | 470 |
| Pond | 90 | 124 |
| Moon | 188 | 271 |
| London bridge | 320 | 437 |

Categories overlap, so these are not additive union counts.

## Qualification

Three new regression tests check exact graph counts against an independent recurrence over all six policy combinations on a finite fixture, all eight opening branches and reciprocal pairings, negative cross-setting transitions and mandatory local-first event, and nonuniform branch share calculations. Hosted qualification uses the pinned frozen genome and the prior 32-bit lexicon artifact from successful run 53127815784 (same lexicon construction across widths); validate base identity and schema, retain input hashes. Test 64 matched public samples per primary width, plus boundary and smoke checks at all supported payload widths. Archive every result, candidate identity and rejection. Retain all six candidates per width as experimental controls. No automatic production selection; new qualification, artifact retrieval and figure rendering pending. The tests were committed but not executed locally in this turn.

## Dated source register

2027-01-01. Pinned main a1ff6be2e55db834166f30948266a081f72a5f86, prior grounded-density source and count functions, inherited journey and character inventory, frozen Compact23 artifact lineage run 51981473040, prior grounded lexicon artifact run 53127815784 and inspected parent job logs (164517322220, 164517322385, 164517322423, 164517322530). Original WordNet 3.0 and NLTK 3.9.2 source pins and lexical attribution lineage described in the prior report; existing references [8,9,68] and creative-source register [139–144] unchanged. No new external sources consulted. No new external factual or novelty claim. This is a controlled count and codec experiment, not new canon or human evidence.
