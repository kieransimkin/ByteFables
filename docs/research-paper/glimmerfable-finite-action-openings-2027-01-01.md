# Finite-action openings — 1 January 2027

## Parent result

Merged [#338](https://github.com/kieransimkin/ByteFables/pull/338), main c7cede80bfe7625ee1be47aaf40ef724c47cd9e5. All four jobs in [PR qualification](https://github.com/kieransimkin/ByteFables/actions/runs/53137860606) and general Tests passed. Inspected jobs 164548690462 (8 bits) and 164548690445 (32 bits). Broad mixed period 3 achieved 22/23 words with eight checksum bits and 24/25 with 32. All eight settings and ten documented roles were observed at both primary sizes. At 22 words, all 64 openings were nominal two-word labels; 464 of 640 tail clauses contained a grounding token, 256 required. Broad period 4 also reached 22/23, with 423/640 actually anchored and 192 required. Main push qualification was in progress at initial inspection. Artifact bytes were not independently retrieved.

## Replace nominal labels with finite actions

Keep the complete bidirectional three-word event language from #336 and the tail phase construction from #338. Do not include the nominal label overlay. Instead, introduce one character-first two-word opening, e.g. “Carlos perched.” The second token selects an editorial scene-activity category; the first is one of the four existing role aliases in that category. The new versioned authored action pack has 36 past/present surface-form pairs per setting (288 pairs of forms, 576 distinct words over eight settings). The past arm selects only past forms; the both arm admits both the past and third-person-singular present form. Pair overlay retains all prior three-word paths, including when a verb surface token also occurs in an earlier sentence path. All activity tokens are globally disjoint across scenes. The original role memberships are unchanged. No new scene or role canon claim.

These are editorial hypotheses about short finite clauses, not automatically validated grammatical frames. Some uses depend on implicit objects, metaphor or personification; scene association is a code assignment rather than semantic entailment. Mixing present and past tense can make a narrative less coherent. WordNet documents generic sense-specific verb frames [9]; VerbNet documents syntactic frames and associated semantic constraints [151]. Neither source was used as a filter or as evidence that these particular forms, subjects, or scene assignments are natural. An actual sense-based screen and human review would be needed to qualify that claim.

## Capacity

For each scene the new two-word capacity is 4 × 36 = 144 (past) or 4 × 72 = 288 (both); across eight scenes that is 1,152 or 2,304. The original bidirectional event count is unchanged (1,048,576 triples at broad quota). The tail counts use the existing independent periodic recurrence, one required global anchor per block of k clauses for k=1,2,3,4. Per-scene capacity is A D_0(W-2)+B D_0(W-3). Exact counts are independently checked against the compiled grammar.

Using the measured broad anchor and full tail radices from #337/#338, predictions for the 256/264-bit primary payloads are:

| Opening mode | Anchor period | 8 bits | 16 bits | 24 bits | 32 bits |
|---|---:|---:|---:|---:|---:|
| Past | 1 | 23/24 | 24/25 | 24/25 | 25/26 |
| Both | 1 | 23/24 | 24/25 | 24/25 | 25/26 |
| Past | 2 | 23/24 | 24/25 | 24/25 | 25/26 |
| Both | 2 | 23/24 | 24/25 | 24/25 | 25/26 |
| Past | 3 | 23/24 | 23/24 | 24/25 | 25/26 |
| Both | 3 | 23/24 | 23/24 | 24/25 | 24/25 |
| Past | 4 | 23/24 | 23/24 | 24/25 | 24/25 |
| Both | 4 | 22/23 | 23/24 | 24/25 | 24/25 |

At period 4, with the measured three-word opening and tail capacities fixed, at least 2,118 legal two-word openings are needed for 22 words at eight checksum bits. The both-tense arm has 2,304, sufficient by exact counting. These are predictions, not qualified recovery. The shorter opening may allow a more sentence-like opening but period 4 guarantees fewer anchors than #338 period 3. No claim of improved human memorability or more coherent tail clauses follows.

## Qualification

Two lexical policies × two tense modes × four periods × four checksum widths = 64 new candidates. Check canonical construction certificates, independent exact counts, recovery on matched public synthetic fixtures and boundary/smoke payloads, equal grammar mass per scene, observed roles/settings, opening forms, tense counts, and actual/required anchors. Exhaust the two-word membership/tense choices and all original three-word events in a bounded fixture; test rank inverses, duplicate action rejection, phase counts and required-anchor rejection. No production selection, default change, compiler ceiling change, frozen identity change or punctuation-free recovery claim. New hosted tests and rendering pending.

## Dated source register

2027-01-01. Internal: #338 main and PR qualification logs cited above; inherited role and scene packs, finite-action pack authored for this ablation, #336 orientation and #338 phase construction, pair-overlay implementation; frozen source artifact 51981473040 and grounded lexicon artifact 53127815784. External queries: “Princeton WordNet verb frames somebody verbs intransitive sentence frame 2”; “Universal Dependencies English finite verbs past tense third person singular subject agreement”. Princeton WordNet documentation https://wordnet.princeton.edu/documentation/wninput5wn (existing [9]; search excerpt and verb-frame list, confirms sense-specific simple sentence frames). University of Colorado VerbNet https://verbs.colorado.edu/verbnet/ ([151]; project documentation search excerpt describing syntactic frames and semantic predicates). WordNet PDF appendix B search excerpt, UD English-PUD and LinES corpus overviews, other mirrored or secondary results were scoped but not relied on separately. No systematic prior-art review or novelty claim.
