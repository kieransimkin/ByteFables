# Streamed distinct erasure recovery — 1 January 2027

## Parent evidence

Merged [#357](https://github.com/kieransimkin/ByteFables/pull/357), main 569ea5c4379b2075571d40a5a15185c1b3d70f51. At inspection of [PR cached-rank run 53155170537](https://github.com/kieransimkin/ByteFables/actions/runs/53155170537), the 16-, 24- and 32-bit jobs (164603052275, 164603052117, 164603052311) passed; eight-bit job 164603052371 was still running. General Tests and main rerun not confirmed complete. Inspected completed job summaries:

| Checksum | Canonical elapsed ms | Cached elapsed ms | Candidate comparisons |
|---|---:|---:|---:|
| 16 | 8386.94 | 1534.35 | 66020 |
| 24 | 5728.06 | 935.75 | 52339 |
| 32 | 7071.07 | 1328.83 | 85539 |

All compared candidates agreed with the canonical interpreter in the completed jobs; all matched recovery outcomes agreed. Times are total observed search times in the hosted experiment, not controlled latency measurements. Artifact bytes not independently downloaded.

Parent #356 had 37/64 unknown-position tail trials over the 16,384-candidate ceiling across the four checksum widths; the existing Set-based recovery holds full candidate strings until its bounded enumeration completes. This experiment targets the remaining candidate-volume limitation, not checksum ambiguity.

## Distinct insertion stream

Given an erased token sequence x of length W-1, denote insertion of w at position i by I(x,i,w), with positions zero through W-1. For i<j, equality I(x,i,w)=I(x,j,v) holds exactly when w=v and every intervening original token x[i],...,x[j-1] equals w. Necessity follows by comparing the resulting sequences at positions i through j; sufficiency follows by extending the same run of identical tokens by one. Therefore a distinct unknown-position enumeration can retain only the leftmost insertion of a token within its identical-token run: skip insertion at i>0 if x[i-1]=w. The earlier position yields exactly the same full token sequence, so if the later sequence is accepted by the deterministic grammar and the inserted word satisfies the hint, the earlier sequence is accepted and satisfies the same hint. The existing enumeration visits positions in increasing order, hence the retained order equals first-occurrence Set deduplication. Known-position enumeration must not apply this suppression. Within a position, disjoint root/edge token sets in the validated grammar prevent duplicates.

Add this as a separate iterator, preserving the existing insertion and census interfaces. The new local research route counts the complete distinct stream before any checksum evaluation, aborting after 100,001 candidates to signal a lower bound above its 100,000 ceiling. If complete and within the limit, regenerate the same stream and verify each candidate with the AST-bound cached decoder from #357. Candidate storage is bounded independently of the number of candidates: only the current sequence and up to two distinct valid payloads are retained, in addition to the existing bounded query-local rank cache and grammar indexes. There is no assertion of constant total process memory or measured peak memory improvement. A second valid payload proves ambiguity; uniqueness requires exhausting the complete stream. The two-pass approach avoids accepting an incomplete search. No automatic escalation, no default change: 256 standard and 16,384 extended ceilings remain unchanged. The new 100,000 ceiling is an explicit experimental work allowance equal to the existing diagnostic census limit.

## Qualification

Reuse the first two public witnesses per primary payload width in each of sixteen #352 archived syllable-qualified arms (run 53150102812), with the same tail erasures as #356/#357. Test the 64 unknown-position cases. Compare the Set-based cached recovery and streamed recovery at the same 16,384 cap (identical results and cache diagnostics required), then the wider 100,000 streamed cap. Record candidate census, outcomes, elapsed time, compared candidates and cache diagnostics. For every complete wider search, independently collect the original Set-deduplicated iterator in the audit only, checking stream order and every candidate against canonical decode, including candidates after an ambiguity early exit. No full candidate collection in the streamed recovery route itself. Require original payload among the canonical valid candidates and identical unique/ambiguous outcome. Test reduced-alphabet exhaustive insertion panels, repeated words, hints, known positions, cap preflight, early ambiguity and actual certified genome equivalence. Hosted qualification pending. The new route depends on the #357 recognised program and cached decoder; full qualification is necessary before any use beyond research. No new genome identities, changed mnemonic lengths, checksum relaxation, production promotion or human recall claim.

## Dated source register

2027-01-01. Internal: #357 job summaries above, #356 extended erasure outcomes, #354 erasure index, #355 hint filters and #352 frozen artifacts. The run-equivalence derivation is provided above; existing finite-state and ambiguity research [149,154] supplies background, not a claim of novelty. No external data consulted.
