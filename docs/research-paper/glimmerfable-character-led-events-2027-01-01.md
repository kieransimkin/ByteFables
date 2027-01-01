# Character-led and bidirectional compact events — 1 January 2027

## Parent evidence

Merged [#335](https://github.com/kieransimkin/ByteFables/pull/335), main f11c702f1e1087074c0a7600065dc14a1d47af03. In [main qualification run 53136026604](https://github.com/kieransimkin/ByteFables/actions/runs/53136026604), 32-bit job 164542939879 completed successfully; inspected its printed result ledger. Strict expanded assignment achieved 46 additional tokens per scene (70 total), broad attained the 104-token cap (128 total). Every reported 32-bit arm recovered its canonical fixtures and observed all ten documented roles and eight settings at both primary sizes. Strict event-expanded yielded 26/27 words; broad event-expanded and mixed yielded 25/26. Every broad event-expanded primary witness began with a three-word event. Broad mixed produced one caption at 32 bytes and 64 at 33 bytes, so grammar availability alone is not a guarantee of generated form. At this inspection the remaining three jobs and general Tests were queued; no completed all-width claim. Parent artifact bytes were not independently retrieved.

## New grammar

The fused scene-first arm uses the pattern scene-subject, transitive verb, character-object. Compare a character-first active clause, e.g. “Carlos greeted penguins.” English unmarked declarative transitive clauses place the subject before the verb and object after it [148]; reversing nominal roles changes the expressed event, not merely its spelling. This is a structural alternative rather than evidence of improved naturalness, sense selection or memorability. Use the same subject/object surface pools and same 128 editorial verbs, with only the original allowed scene/character memberships. Preserve the parent scene-first language in bidirectional arms, and the two-word caption language in bidirectional-mixed. No new vocabulary or source expansion.

A character may belong to several settings. Rather than introduce overlapping first-token story transitions, construct one character-first grammar: each distinct alias leads to the existing transitive verbs, then to the union of the eligible scene subject lists for that alias. Scene lists are pairwise disjoint by the inherited matching construction, so the final word uniquely identifies the encoded setting. Character-first root tokens are disjoint from all scene-first and caption root tokens. The compiler's existing disjoint-root determinism check remains unchanged. Both directions use the same grammatical subject–verb–object order with different agent/patient choices; not a passive-voice rewrite.

## Capacity

For each scene with S subjects, 128 verbs and four permitted roles, the character-first and scene-first languages each have B=512S three-word openings. Their disjoint union has 2B, i.e. one additional bit of opening-language capacity, with no extra words. Bidirectional-mixed additionally retains the parent 16 two-word captions per scene. With unchanged global tail count G, per-scene exact capacity is B G(W-3), 2B G(W-3), or 16 G(W-2)+2B G(W-3), respectively. Eight scenes contribute equal language mass at every supported length. This is not an assumption of uniform payload or character distribution.

Using the parent 32-bit log's lexical quota and global radices (strict 19,243,356 pairs and 181,725,584 triples; broad 25,052,117 and 249,553,964), the broad predicted primary schedules are:

| Checksum bits | Character-first | Bidirectional | Bidirectional-mixed |
|---:|---:|---:|---:|
| 8 | 23/25 | 23/24 | 23/24 |
| 16 | 25/26 | 24/25 | 24/25 |
| 24 | 25/26 | 25/26 | 25/26 |
| 32 | 25/26 | 25/26 | 25/26 |

These are independent exact-count predictions using the measured lexical parameters, not executed recovery results. At broad quota 128, the bidirectional language has 1,048,576 three-word openings across eight scenes, versus the parent's 524,288. No claim that one additional bit always saves one full word. In particular, the 264-bit payload at eight checksum bits is predicted to shrink from 25 to 24 words without relying on captions. The standard exact-length schedule must remain strictly increasing across the four supported payload sizes.

## Qualification

Three modes × two lexical policies × four checksum widths. Independently compare branch recurrence against compiled language counts, check equality with the parent in character-first and nondecreasing capacity in union arms, verify construction certificate and exact schedule, test canonical recovery on matched public synthetic fixtures and all payload size boundaries, and report observed character/setting/form counts. Regression tests exhaust membership combinations in the bounded synthetic fixture, check rank inverses, reject overlapping scene subject lists, foreign characters and unanchored tails. New CI and figure rendering pending; no frozen identity, defaults, compiler ceiling, production selection or new human study. Bare singular nouns or odd transitive combinations may remain unsuitable. The later clauses still have global rather than scene-specific grounding. No verified complete canon or punctuation-free recovery claim.

## Dated source register

2027-01-01. Internal: main f11c702f1e1087074c0a7600065dc14a1d47af03, #335, 32-bit job 164542939879 printed report, fused and compact opening modules, existing scene/cast/verb packs, frozen Compact23 run 51981473040, grounded lexicon run 53127815784. External web queries: “Universal Dependencies English nsubj obj subject object active clause English guidelines”; “Thomas Cover enumerative source encoding 1973 1054929 IEEE”. Universal Dependencies contributors, Simple Verbal Clauses, n.d., https://universaldependencies.org/workgroups/newdoc/simple_verbal_clauses.html (institutional search excerpt, [148], English unmarked clause linear order and subject/object distinction only; workgroup guidance, not a human acceptability study). Cover, T. M. (1973), Enumerative source encoding, IEEE Transactions on Information Theory 19(1), DOI 10.1109/TIT.1973.1054929, https://ieeexplore.ieee.org/abstract/document/1054929 (publisher abstract excerpt, existing [2], underlying enumerative principle, not novelty). Other surfaced UD syntax/relations pages and valency workgroup page, Grammatical Framework book PDF excerpt, ScienceOpen, SciSpace, NDL and Mindat duplicate metadata were scoping leads, not relied on as separate evidence. No full-text review or exhaustive prior-art claim.
