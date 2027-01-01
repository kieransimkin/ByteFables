# Cached exact-rank erasure recovery — 1 January 2027

## Qualified parent evidence

Merged [#356](https://github.com/kieransimkin/ByteFables/pull/356), main ead455d3ca47f6902f7803cc099eea2f661cc9b9. All four [PR extended-erasure jobs](https://github.com/kieransimkin/ByteFables/actions/runs/53153967674), general Tests and dependent workflows passed; main extended run 53154004224 and general Tests also passed. Inspected PR job summaries 164599281209 (8), 164599281440 (16), 164599281424 (24), 164599281419 (32). Artifact bytes not independently downloaded.

| Checksum | Known-position correct / ambiguous / budget (16) | Unknown-position correct / ambiguous / budget (16) |
|---|---|---|
| 8 | 4 / 12 / 0 | 3 / 3 / 10 |
| 16 | 15 / 1 / 0 | 7 / 0 / 9 |
| 24 | 16 / 0 / 0 | 8 / 0 / 8 |
| 32 | 16 / 0 / 0 | 6 / 0 / 10 |

75/128 correct, 16 ambiguous, 37 over the extended limit, zero wrong repairs. The standard 256-candidate route refused every case. Known-position 24/32-bit cases all recovered; eight-bit ambiguity dominated. 32-bit known-position searches examined 85,539 candidates in 5,873 ms total, approximately 69 microseconds per examined candidate on those hosted runners. Timing is observational, not a portable performance guarantee. Unknown positions still frequently exceed the 16,384 ceiling.

## Exact cached ranking

The qualified program is an exact-length, affine-permuted, spread rank construction with multiplier 17, prefix checksum, and literal capacity table. Introduce an isolated host-side experimental decoder only after validating the entire genome with the existing compiler and construction verifier and comparing the entire canonical AST to a freshly generated program with these exact parameters. Reject other certified program variants; do not infer semantics from a certificate family alone. The existing interpreter, rank ordering, grammar, identity, checksum, payload sizes and resource limits remain unchanged.

For each supplied entropy width, independently build the ordered state machine and exact remaining-word count table D(state, remaining). As in the canonical rank calculation, a clause contributes the sum of preceding transition blocks plus its local rank times the accepting suffix count. The parity rule fixes clause boundaries. Cache that exact contribution and successor state by (state, remaining words, clause tokens), including invalid clauses. Reuse the contribution across candidates with intact common clauses. Cache is query-local, with at most 16,384 entries; after saturation compute uncached entries normally. No persistent mnemonic-fragment cache or remote processing is introduced.

For an exact story rank r, total frame count T and exact capacity C, invert the spread mapping with y=ceil(rT/C). Reject if y is outside the frame domain or floor(yC/T) differs from r. Undo the certified affine map using its modular inverse and fixed shift. Convert to a fixed-width frame, split the prefix checksum and payload, and compare the same SHA-256 prefix over ASCII 'BFL/0:' plus immutable genome ID plus raw payload bytes. This is native arithmetic implementing the matched program, not a new checksum or encryption mechanism. Use the existing compiler's declared inverse and independently check 17 times inverse modulo T equals 1. Compare exact DP capacity against the certificate.

The separate cached extended-erasure helper shares the exact candidate enumerator, width/hint restrictions, deduplication and 16,384-candidate cap. Enumerate the entire bounded set before attempting decode. Stop on a second distinct valid payload; otherwise exhaust candidates before accepting one. Standard and original extended recovery remain unchanged. Faster evaluation does not remove the ambiguity or candidate-volume limitations.

## Qualification

Use exactly the 128 matched no-hint tail erasures in #356 on the pinned #352 artifacts. Compare all outcome fields (including examined candidates and the recovered payload, if any) with the original extended route. For every complete known-position search, independently compare the native decoder and canonical VM on every distinct candidate, including candidates beyond a safe ambiguity early exit. Report observed elapsed time for each search, cache hits/misses and candidate comparisons; exclude setup and independent comparison from measured search times. This is not a statistically controlled benchmark; runtime depends on runner and warm-up. Tests use a small certified stateful grammar at every checksum width and both primary sizes, compare encoded exact rank with canonical mapRank and 512 substitutions per size against canonical decode, check invalid candidates, query-local caches, unsupported AST refusal and cap equivalence. Hosted qualification pending; no production promotion, new identity, mnemonic length change, widened budget or universal error-correction claim.

## Dated source register

2027-01-01. Internal: #356 PR job summaries, #352 archived inputs, functional-genome.mjs, alternating.mjs, counted-grammar.mjs, functional-founders.mjs and functional-certificate.mjs exact rank/frame construction; #354/#355 erasure index. Reuses the established finite-state counting/ranking and ambiguity research [2,149,154]. This is a performance implementation of existing arithmetic, not a new coding scheme or novelty claim. No external data consulted.
