# Joint surplus-token recovery — 1 January 2027

## Parent status

Merged [#358](https://github.com/kieransimkin/ByteFables/pull/358), main 77d4386a9f0b1b05711d5b56a6acdf30f2d44433. [PR streamed-erasure run 53155884529](https://github.com/kieransimkin/ByteFables/actions/runs/53155884529) remained in progress at inspection, with 16-, 24- and 32-bit jobs running and the eight-bit job queued. Main rerun 53155913363 and general tests not confirmed complete. No streamed-recovery outcome or memory-saving measurement claimed. This experiment is independent of the streamed decoder and uses the previously qualified canonical #352 artifacts and #353 parity-bound lexical recovery.

## Construction

The existing parity-bound lexical-order profile handles an input with one more token than its certified word count by joining an adjacent pair. Its generic grammar-aware Compact23 profile also supports whole-word deletion. Reuse the same candidate union and accounting infrastructure rather than implementing a second decoder. Add an explicit boolean option for extra-word deletion to the generic lexical recovery constructor, default false. The stateful parity adapter exposes it as surplusRepair, default false, independently of grammar pruning. The existing Compact23 grammar-aware profile remains unchanged.

For expected length W and a normalized input of W+1 tokens, enumerate W adjacent joins and W+1 deletions. There are at most 2W+1 distinct candidates, at most 129 under the existing 64-word bound. Deduplicate complete token sequences and collect repair-kind evidence. Exact vocabulary and stateful grammar feasibility can reject invalid candidates before checksum verification. Do not accept a join result before evaluating the deletion candidates: a different payload may also pass the checksum. Retain the existing 256-candidate, 4,096 aggregate parse and 1,024 individual parse bounds; fail closed on ambiguity or incomplete search. Exact-length and other repair behavior remain unchanged. Expected entropy size is supplied, not inferred from the altered input. No two-operation repair or automatic opt-in; outside the one-surplus-token model a checksum-valid result is not proof of intent.

## Qualification

Use the pinned #352 artifact run 53150102812 and verify genome identity, construction certificate, parity proof, witness hashes and canonical encoding. Sixteen arms × two entropy widths × eight public witnesses × four deterministic error categories = 1,024 matched corruptions. Categories: an extra out-of-vocabulary token, extra in-vocabulary token, repeated adjacent word, and one split word. Compare the original adapter with the explicitly enabled union. For every input, independently enumerate all adjacent joins and single deletions without grammar or vocabulary pruning, deduplicate, and test each canonical candidate using the original interpreter. The original payload must be among the valid set; the union must return the same unique payload or refuse ambiguity. Report correct/wrong/ambiguous/no-valid/budget/invalid outcomes and candidate comparisons. Regression tests cover cross-operation ambiguity, deduplication, no-repair mode, option validation, fail-closed limits, both entropy widths and unchanged default behavior.

Hosted results pending; no claim of successful repairs yet. Frozen genome identities, encoded lengths, checksums and production defaults unchanged. This synthetic error panel is not a human recall study.

## Dated source register

2027-01-01. Internal: #358 merge and workflow status, #353 width-bound lexical recovery, #352 frozen artifacts, compact23-lexical-recovery.mjs and stateful-parity-lexical-recovery.mjs. Reuse existing exact search, finite-state grammar and ambiguity methods [149,154]. No new external data or novelty claim.
