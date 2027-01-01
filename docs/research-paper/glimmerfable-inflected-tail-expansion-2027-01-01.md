# Inflected nominal and finite-action tail expansion — 1 January 2027

## Qualified parent evidence

Merged [#365](https://github.com/kieransimkin/ByteFables/pull/365), main cfdf1fb7ba650ab9d730114a25b4595f2ab92a7a. Both [concrete tail-expansion PR jobs](https://github.com/kieransimkin/ByteFables/actions/runs/53163137730) passed (16: 164628036146; 24: 164628036367). Inspected the completed job summaries; main rerun and general Tests were queued at inspection. The exact unrestricted pair language increased from 50,935,274 to 67,073,501 and the broad anchored language from 27,144,557 to 33,381,770. Unfiltered original and expanded mass vectors [A,F,H,M] were [27144557,50935274,15134764,35797835] and [33381770,67073501,18555528,48490926]. No shorter primary schedule resulted.

| Checksum | Grounding mode | Primary schedule | Syllable cap | Tail frequency floor (Zipf) |
|---:|---|---|---:|---:|
| 16 | four-of-ten | 23/24 | 6 | 2.72 |
| 16 | one-per-two | 23/24 | 6 | 2.73 |
| 24 | four-of-ten | 24/25 | 4 | 2.88 |
| 24 | one-per-two | 24/25 | 4 | 2.85 |

For both 16-bit arms the five-syllable cap was mathematically feasible but required 2,070,538 expanded token occurrences and exceeded the original 2,000,000 limit; cap six was representable. Thus additional unrestricted language capacity does not guarantee improved spoken burden or a shorter schedule. The 24-bit four-syllable arms both passed. No human recall, corrupted-input recovery or final selection was established for these new genomes. Artifact bytes will be verified by the pinned follow-on workflow; they were not independently downloaded during this inspection.

## New construction

Preserve every one of the five archived concrete-label groups from the successful 16-bit artifact. Verify the parent extension SHA-256 against its report, its reported source and expanded pair masses, and the qualification status of both arms. Work from the same frozen lexical evidence (SHA-256 pinned by the existing builder) and WordNet 3.0 distribution. Reuse the existing role and scene policies, exclusions, frequency and syllable screens. New words must already have evidence, be alphabetic, have Zipf >=2.5 and one to three syllables. Require primary-sense consistency between surface and reverse-morphology lemma. Reuse the existing regular/explicit irregular plural checks, including the declared invariant animals. Preserve the original parent groups even if the tighter screen would exclude a parent surface; no retrospective rewriting of prior candidates.

Add up to fifteen further Cartesian groups (at most twenty including the parent):

- Each parent family with screened plural noun heads and retained screened singular modifiers.
- Additional singular and plural labels for place inhabitants, place landscapes and role fusions.
- Plural object/phenomenon and person/animal subjects with bare present or observed regular past intransitive verbs. Require primary verb sense, existing allowed verb classes, reverse morphology and lemma-specific WordNet frame 1 (something) or 2 (somebody), as appropriate.

These are explicit lexical and syntactic hypotheses, not attested collocations or guarantees of appropriate countability, agent selection, sense disambiguation or idiomatic English. Invariant animal forms may be read as plural in the action groups. Regular past is screened by the same established tense helper, not guessed irregular morphology. Store per-group first/second role-specific lexical evidence including sense, morphology, and verb frame where applicable. No claims of canon coverage or human memorability.

## Independent exact census and qualification

Reuse the original pair-overlay and repaired combined projection in the exact codec qualifier, without modifying its compiler limits or existing IDs. Before materialising a new graph, independently census each cumulative prefix of the extension. Group first tokens by their original suffix state and set of added Cartesian group memberships. For each group, union the distinct permitted second tokens, count those in the frozen anchor set, and compute exact full and anchored root masses; for an anchored first token every suffix qualifies. Recompute optimal grounding gates from these root counts. Require exact reproduction of the frozen baseline and all five parent groups' four mass values from the successful parent report. Report marginal distinct pair increments (order-dependent), grounded mass and partition counts. This arithmetic remains meaningful even if the subsequent expanded grammar fails to fit. After successful construction, require independent final A/F/H/M and unrestricted pair counts to match both qualified arms.

Use the same 16/24-bit broad four-of-ten and one-per-two qualification pipeline: exact schedule, joint syllable and frequency frontier, bounded grammar/resource preflight, all-length segmentation proof, construction certificate, canonical and words-only round trips for both primary entropy sizes and larger-width smoke tests, exact grounding and lexical checks. No changed default, widened compiler budget, selected model or automatic promotion. The target remains 22/23 words at 16 bits; actual gains and representability are pending hosted qualification. Tests independently compare every prefix of a small overlapping language with exhaustive and materialised unions, including different anchor sets and invalid group evidence.

## Dated source register

2027-01-01. Internal: #365 successful run 53163137730; #364 concrete extension; #352 archived openings and syllable grammar; frozen descriptive-pair research run 51981473040; build_role_capacity.py, build_compact_clauses.py, build_frame_screened_openings.py, role-capacity-policy-v0.json and scene-compact-policy-v0.json. Existing WordNet [8,9,68], morphology [160], finite-state ranking [2,149,154], and lexical frequency [157–159] references are reused; no additional external sources consulted or novelty claim.


## Measured inflected union and shared-fragment repair

Merged [#366](https://github.com/kieransimkin/ByteFables/pull/366), main 53a1a0109f780635ef0fbe13f41c87af4961b4f4. The [PR qualification run](https://github.com/kieransimkin/ByteFables/actions/runs/53163966169) passed at 24 bits (job 164630648425) and failed at 16 bits (job 164630648727). The independent prefix census reproduced the original and concrete parent masses, then measured the complete inflected vector [A,F,H,M]=[37504283,82333544,20887507,61408664]. The unrestricted union grew by 15,260,043 distinct pairs over the concrete parent, and 31,398,270 over the original. The largest additional group contributions were role-costume-plural (4,351,830), role-fusion (3,032,134), role-design-plural (2,287,130), place-inhabitants (1,810,556) and role-fusion-plural (1,741,179), conditional on the recorded prefix order. The four finite-action groups together contributed 717,652 new pairs. Both 24-bit arms qualified at 24/25 words, cap four, with floors 2.97 (four-of-ten) and 2.94 (one-per-two). These are increases of 0.09 over the respective concrete parents.

At 16 bits both grounding modes failed representation, not the exact capacity arithmetic. The selected six-syllable projection contained 2,077,482 token occurrences, exceeding the 2,000,000 ceiling by 77,482; lower caps were capacity-infeasible. Using the measured unfiltered masses and archived opening radices, both modes have integer checksum headroom of 16 bits at 22 words for 256-bit entropy and 15 bits at 23 words for 264-bit entropy. This predicts a 22/24 primary schedule for 16 bits, conditional on representation and full certification. It is not yet a qualified codec.

The repair factors the four logical pair grammars into shared resources. For every first token, collect its exact sorted second-token set in each logical grammar. Only identical complete second-token sets for the same first token are grouped into a membership mask. For each nonempty mask, build a pair grammar by interning equal suffix sets. Replace each original logical transition by transitions to its constituent fragments, all retaining the original destination and maximum word length. Independently reconstruct and compare every original first-token-to-suffix-set map; require unique roots within each rewritten state, the same accepted state structure, and exact agreement of all-length recurrence counts. Retain the original 256-edge, 65,536-token-per-edge, 16-transition, 160-resource, two-million-token and full genome limits. The compiler, construction certificate, segmentation proof and canonical/words-only round trips remain mandatory. The transformation can change rank order and therefore is used only when an otherwise rejected candidate is being built, never to mutate an existing qualified genome. This is an exact representation factorisation, not added capacity, a changed grounding policy, or an enlarged budget.

Regression tests verify complete logical pair sets, unchanged recurrence and representative accepted/rejected traces, distinguish same-root unequal suffix sets, and demonstrate token savings on a synthetic control. Actual sharing savings and 16-bit qualification remain pending. No claimed production promotion or human recall result.

### Rejection evidence retention

Keep the complete structured per-cap selection attempts (projection, original size, sharing receipt, factored size and refusal reasons when available) in rejected arm reports, independently of the bounded human-readable stack. This is needed to distinguish insufficient capacity, projection refusal and remaining token or JSON budget shortfalls without guessing from a truncated error. Unrelated exceptions remain rejected and are not assigned fabricated selection receipts. A synthetic regression checks a receipt longer than the stack limit. No new empirical qualification result or compiler-limit change.
