# Periodic tail grounding and fixed-source density ceiling — 1 January 2027

## Parent evidence

Merged [#336](https://github.com/kieransimkin/ByteFables/pull/336), main 00a916de6c923b3de0decbe5e4f8643a5aec1c8f. [Character-led qualification](https://github.com/kieransimkin/ByteFables/actions/runs/53136503579) passed all four jobs; inspected 164544449631, 164544449291, 164544449577 and 164544449598 (8/16/24/32 bits). All 24 arms passed canonical recovery and observed all ten documented roles and eight settings at both primary sizes. Broad bidirectional (no caption openings) reached 23/24, 24/25, 25/26 and 25/26 words respectively. The 8-bit 32-byte witnesses contained 36 character-first and 28 scene-first openings; the 33-byte witnesses contained 27 and 37. Strict bidirectional schedules were 24/25, 25/26, 25/26 and 26/27. General Tests were still in progress at inspection. Parent artifact bytes were not independently retrieved. Fused [run 53136026604](https://github.com/kieransimkin/ByteFables/actions/runs/53136026604) also passed all four jobs; its 8-bit log 164542940424 reported broad expanded event-only 23/25 and mixed 23/24. These are canonical synthetic recovery results, not human recall or punctuation-free recovery results.

## Periodic tail constraint

Keep the bidirectional three-word opening and original scene/role memberships. Compare period 1 (all anchored), 2 (anchored/free), 3 (anchored/anchored/free), and 4 (anchored/anchored/anchored/free). A free phase accepts the frozen source's legal two- and three-word clauses; it does not allow arbitrary text. Restriction by depth preserves accepted short paths and rank ordering. First tail clause is anchored, every phase permits termination. With t tail clauses and k>1, exactly floor(t/k) phases permit unrestricted clauses and all others require at least one global anchor. Actual anchoring can exceed that minimum. Period 1 retains the parent resource exactly. This deliberately relaxes lexical context constraints, not a claim of discourse coherence. The established finite-state constrained coding principle [149] and enumerative source encoding [2] motivate the design. 

For phase i with pair/triple capacities a_i,b_i, D_i(0)=1, D_i(w)=a_i D_(i+1 mod k)(w-2)+b_i D_(i+1 mod k)(w-3), negative indices zero. Each scene contributes its original three-word opening count times D_0(W-3). Independent recurrence checks compiled counts. The periodic language contains the fully anchored comparator and is contained in the fully unrestricted frozen short-tail language. Equal scene-language mass remains; uniform actual payloads are not guaranteed.

## Why 22 words requires a richer grammar

Historical density run 51981473040/job 160718714165 reported 50,935,274 source pairs and 513,866,552 triples. With 1,048,576 broad bidirectional openings, the fully unrestricted 22-word capacity is 219708746510407250982899347748502588749791623657523711355996904065087194529792, floor log2 = 256. The 256-bit payload with eight checksum bits requires 2^264, approximately 134.92 times the actual capacity. No periodic relaxation alone can reach 22 in this fixed three-word-opening/frozen-short-tail family. This is not an impossibility theorem for other constructions. Recompute with the actual pinned inputs.

The exact single-axis frontier at 22 words, holding opening capacity fixed: with 513,866,552 triples unchanged, at least 94,032,537 pairs are necessary (approximately 1.846×); with 50,935,274 pairs unchanged, at least 59,375,910,480 triples are necessary (approximately 115.55×). Integer binary search finds the least sufficient radix; these are mathematical cardinality targets, not permission to invent or accept arbitrary lexical combinations. The report computes both thresholds for each checksum width and lexical policy. Pair expansion is the more promising axis under these assumptions, with separate semantic and memorability constraints.

Predicted primary schedules using historical full and measured anchored radices:

| Policy | Period | 8 bits | 16 bits | 24 bits | 32 bits |
|---|---:|---:|---:|---:|---:|
| Strict | 1 | 24/25 | 25/26 | 25/26 | 26/27 |
| Strict | 2 | 23/24 | 24/25 | 25/26 | 25/26 |
| Strict | 3 | 23/25 | 25/26 | 25/26 | 25/26 |
| Strict | 4 | 24/25 | 25/26 | 25/26 | 25/27 |
| Broad | 1–4 | 23/24 | 24/25 | 25/26 | 25/26 |

Period 1 is measured parent; other rows are predictions conditional on the historical radices. Test whether strict grounding can achieve the broad word budget with periodic relaxation. No automatic candidate selection.

## Qualification

Four widths × two policies × four periods = 32 candidates. Compare exact recurrence, compiled counts, construction certificates and word schedules, actual lexical anchor counts, observed scene and role coverage, and recovery on the matched 64+64 public primary fixtures plus boundaries and large-payload smoke fixtures. Four regression tests cover exact short-language projection, weighted compositions, phase rejection, and the exact density frontier. New hosted checks and figure rendering pending; no frozen identity, resource ceilings, defaults, or production promotion changed. No full canon, human recall, semantic continuity or punctuation-free recovery claim.

## Dated source register

2027-01-01. Internal: #336 main and four job logs above, #335 fused 8-bit log, historical run 51981473040/job 160718714165, pinned grounded lexicon run 53127815784, inherited counted-grammar and orientation modules. Historical log inspected; artifact bytes not independently retrieved.

External query: “Lind Marcus An Introduction to Symbolic Dynamics and Coding finite state codes chapter 5 Cambridge”. Douglas Lind and Brian Marcus (1995), An Introduction to Symbolic Dynamics and Coding, chapter 5, Finite-State Codes, pp. 136–170, Cambridge University Press, DOI 10.1017/CBO9780511626302.006, https://www.cambridge.org/core/books/abs/an-introduction-to-symbolic-dynamics-and-coding/finitestate-codes/B3DDC4CFB9E0310AECA5F9B74D7159CD (publisher summary and metadata, [149], full text not reviewed). Supports general constrained finite-state coding motivation only, not the phase recurrence or novelty. Other surfaced results were the second-edition publisher listing/chapter preview, contents PDFs, original publisher preface/listing, author contents/preface and preview PDFs; not relied upon separately. Existing reference [2] retained for enumerative principle. No systematic prior-art or novelty claim.
