# Dense bidirectional labels and sparse tail grounding — 1 January 2027

## Parent qualification

Merged [#337](https://github.com/kieransimkin/ByteFables/pull/337), main 7c496d2c4a28a9fecd0b197b62b6627a1c0c4f28. All four jobs in [periodic qualification](https://github.com/kieransimkin/ByteFables/actions/runs/53137307369) passed. Inspected 8-bit job 164546971421 and 32-bit job 164546971933. Strict period 2 achieved 23/24 words at 8 bits and 25/26 at 32 bits; the fully anchored strict comparator reached 24/25 and 26/27. Broad remained 23/24 and 25/26. All inspected arms observed all eight settings and ten documented characters at both primary sizes. At 8 bits the strict period-2 32-byte witnesses contained 451 actually anchored clauses of 640 tail clauses (320 required). Full short-tail counts confirmed 50,935,274 pairs and 513,866,552 triples. Artifacts not independently downloaded.

## Design

The previous 22-word density frontier holds three-word opening length fixed. Moving some opening choices to length two changes the parity of the remaining word budget: at W=22, a two-word opening leaves twenty words, enough for ten pairs, whereas a three-word opening leaves nineteen and cannot use pairs alone. Rather than increase the vocabulary indiscriminately, reuse the already disjoint, balanced scene subject pools from #335 and role memberships from #336. Add both scene-subject/character and character/scene-subject labels for each allowed membership, e.g. “Penguins Carlos.” or “Carlos penguins.” Keep every existing three-word event. These are deliberately nominal mnemonic fragments, not grammatical sentences or assertions of canonical relationships. Research on novel noun compounds distinguishes contextual interpretation from formal combination [150]; no semantic acceptability follows from the number of possible labels.

Use the existing exact pair overlay to add accepting two-word paths without changing the accepted three-word language, including cases where a word is both an object and a verb. Character aliases remain disjoint from all scene subjects, and scene subjects remain disjoint across settings. For S scene subjects, each scene gains 8S two-word labels (4 roles × 2 orders) and retains 1024S three-word events (4 roles × 128 verbs × 2 orders). At the measured broad quota S=128, the total language is 8,192 two-word openings plus 1,048,576 three-word openings. Equal scene-language masses remain; actual payload distributions may differ.

Compare event-only and mixed opening modes with four tail schedules. In contrast to #337's one free phase per block, this experiment requires one anchor per block of k tail clauses, k=1,2,3,4. All remaining phases accept the exact frozen two-/three-word language. First tail clause is always anchored; every phase permits termination. For t tail clauses, ceil(t/k) anchors are required. Actual anchor count may exceed that minimum. This explicitly trades grounding density for compression.

## Independent capacity calculation

Let A_i,B_i be the pair and triple capacities in phase i, and D_i(w) the exact tail count with w remaining words. D_i(0)=1, D_i(w)=A_i D_(i+1 mod k)(w-2)+B_i D_(i+1 mod k)(w-3); negative indices are zero. Per scene the mixed count is 8S D_0(W-2)+1024S D_0(W-3), summed over eight scenes. The independent recurrence must equal compiled counts. All mixed/relaxed capacities must dominate the parent all-anchored event-only comparator; this is a language-capacity comparison, not a human-quality claim.

Using the previously measured broad quota, strict/broad anchor radices and frozen full radices, exact-count predictions for broad mixed at the primary sizes are:

| Anchor requirement | 8 bits | 16 bits | 24 bits | 32 bits |
|---|---:|---:|---:|---:|
| Every tail clause | 23/24 | 24/25 | 24/25 | 25/26 |
| One per two | 23/24 | 24/25 | 24/25 | 24/25 |
| One per three | 22/23 | 23/24 | 24/25 | 24/25 |
| One per four | 22/23 | 23/24 | 24/25 | 24/25 |

These are conditional mathematical predictions, not qualified recovery. The period-three mixed 22-word count exceeds 2^264; the fixed three-word-opening ceiling from #337 is not contradicted because the opening language changed. The same word count need not imply the same linguistic quality or mnemonic security. The 264-bit payload is a separate experimental width, not a standard BIP39 payload.

## Qualification

Four checksum widths × two lexical policies × two opening modes × four phase schedules = 64 candidates. Independent exact counts, certificates and canonical matched synthetic recovery at all four supported sizes. Record scene shares, observed roles/settings, actual opening lengths and required/actual anchors. Regression tests check every original event in a bounded fixture, every permitted/forbidden two-word membership in both orientations, rank inverses, exhaustive weighted phase counts and illegal unanchored required phases. Preserve frozen identities, codec defaults, resource ceilings and prior experiments. No production selection. New hosted checks, observed word counts and figure rendering pending; no human memorability, punctuation-free recovery, full canon or semantic continuity claim.

## Dated source register

2027-01-01. Internal sources: #337 and main commit above; 8/32-bit job logs; #335 and #336 subject/role assignments; prior frozen input artifact run 51981473040 and grounded lexicon run 53127815784; pair-overlay.mjs and periodic-grounding module. External scoping queries: “English noun noun compounds nominal compounds productivity ambiguity linguistic research Oxford Cambridge”; “Lind Marcus finite state codes symbolic dynamics coding Cambridge 1995”; “Pamela Downing On the creation and use of English compound nouns 1977 53 4 810 842 DOI”. Pamela Downing (1977), On the Creation and Use of English Compound Nouns, Language 53(4), 810–842, https://doi.org/10.2307/412913 (publisher abstract and metadata, [150], full text not reviewed). Supports contextual interpretation and distinction from sentences, not acceptance of our labels. Lind and Marcus (1995), Finite-State Codes, Cambridge University Press publisher summary, existing [149]; supports finite-state motivation, not this recurrence. Laurie Bauer's 2008 Cambridge abstract on noun sequences, other compound interpretation results, historical verb-noun compounding article, ERIC/JSTOR/ScienceOpen duplicate records and UBC course note were scoping leads, not separately relied upon. No systematic prior-art or novelty claim.
