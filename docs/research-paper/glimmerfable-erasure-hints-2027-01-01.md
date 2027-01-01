# Remembered-word hints for stateful erasure recovery — 1 January 2027

## Parent evidence

Merged [#354](https://github.com/kieransimkin/ByteFables/pull/354), main 76091bb168497363ff64dd22671491c7f375ffcd. All four [PR erasure jobs](https://github.com/kieransimkin/ByteFables/actions/runs/53152964196) passed. Inspected summaries for 8/16/24/32-bit jobs 164596090113, 164596090296, 164596089947 and 164596090232. General Tests and main rerun not confirmed complete at inspection. Artifacts not independently downloaded.

| Checksum | Opening known / unknown (64 each) | Tail known / unknown (64 each) | Ambiguous | Budget |
|---|---|---|---:|---:|
| 8 | 37 / 35 | 1 / 1 | 12 | 170 |
| 16 | 40 / 38 | 0 / 0 | 0 | 178 |
| 24 | 42 / 41 | 0 / 0 | 0 | 173 |
| 32 | 40 / 38 | 0 / 0 | 0 | 178 |

Total 313/1,024 correct repairs, 12 ambiguous and 699 budget rejections; no wrong repaired payload reported. Only 2/512 tail trials recovered (matched position-information conditions, not independent trials). The 32-bit tail candidate counts at known position ranged from 718 to 7,665; at unknown position a census saturated at 100,001, a lower bound. Stronger checksums do not address the pre-checksum candidate cap. This motivates reducing the candidate language with explicit remembered facts rather than raising resource limits.

## Construction

Extend the existing explicit width-bound erasure operation with an optional hint object: lowercase ASCII prefix, suffix, exact lexical character length, or any conjunction of these constraints. Validate the shape and reject unknown fields, nonalphabetic fragments and impossible length bounds. Empty fragments mean no constraint. No inferred or fuzzy hints, automatic relaxation, checksum-guided hint selection or changes to no-hint behaviour. Apply the predicate to each legal inserted word before deduplication, census and the unchanged 256-candidate cap. Both known-position and unknown-position modes remain available; the latter applies the hint to the missing token at every feasible insertion position. If the hint is wrong it may exclude the intended payload, and even a unique checksum-valid result need not be correct. Do not promote this experimental route to a production recovery default.

## Matched experiment

Reuse pinned #352 artifact run 53150102812 and exactly the #354 deterministic erasures. Compare five conditions: no hint, exact word length, initial letter, initial letter plus length, first two letters (one if the word has only one). The optional suffix predicate is covered by regression tests, not this panel. All synthetic hints are deliberately correct and sourced from public original fixtures; this does not establish whether people actually recall them accurately. Sixteen arms × two entropy widths × eight witnesses × two locations × two position conditions × five hint conditions = 5,120 matched trials. Report candidate census, correct/ambiguous/budget outcomes, and whether the census was censored. Assert the bounded census never increases relative to no hint, original payload survives a complete correct-hint search, and no wrong repaired payload is returned. The 100,000 diagnostic census and 256 repair limit are unchanged. Test exact set intersections against brute force, invalid hint rejection, a forced budget-to-unique transition and contradictory hint refusal. Hosted qualification pending. No actual human recall or general correction guarantee.

## Dated source register

2027-01-01. Internal: #354 PR job summaries, #353 lexical recovery audit, #352 certified artifacts, existing parity and erasure index. This is an explicit constraint extension to the previously documented finite-state search [149,154]; no new external data or novelty claim.
