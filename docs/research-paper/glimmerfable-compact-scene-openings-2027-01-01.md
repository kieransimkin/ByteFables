# Compact scene captions and mixed openings — 1 January 2027

## Parent qualification

Merged [#333](https://github.com/kieransimkin/ByteFables/pull/333), main 2564e1a5ba6d505002a6d7a24752acae6024631b. [Balanced scene density](https://github.com/kieransimkin/ByteFables/actions/runs/53134708290) passed all eight jobs and [Tests](https://github.com/kieransimkin/ByteFables/actions/runs/53134708231) passed. Inspected parent jobs 164538850183 (32-bit proportional), 164538850233 (32-bit prefix), 164538849869 (8-bit proportional). All reported arms in those logs passed canonical recovery and observed ten documented roles and eight settings at both primary widths. At 32 bits both allocation strategies give strict local 33/34, broad local 31/32, and either local-first 27/28 words (32/33 bytes). At 8 bits proportional strict local 30/31, broad local 29/30 and both local-first 25/26. Strict kitchen two-word first-position support increases from 103 to 8269 under proportional selection; strict kitchen three-word final-position support falls from 999 to 962. This is not universal position dominance. Parent archives were not independently downloaded.

## Shortening the opening

The old three-word opening carries 16 choices per scene: a single scene cue, four verbs and four allowed character aliases. Keep the same sixteen choices by using four editorial setting cues and the same four aliases, now as two-word mnemonic captions (e.g. "Kitchen Ben." is an actual legal opening, not a complete qualified mnemonic). All eight cue sets are disjoint. Mixed mode additionally retains every original three-word opening. The original cue can start both forms inside the same deterministic sentence grammar, distinguished by the second token, which is either a character alias or an old verb. No compiler determinism rule is relaxed. The caption pack is versioned, authored and explicitly not verified canon; some labels are loose setting associations rather than exact synonyms. Captions are fragments, not complete declarative sentences. The mandatory local first tail clause and global grounded remainder are unchanged. This compares a density-first compromise with the original sentence approach rather than claiming improved human memorability.

## Exact predictions

Let P_i(W) be the old fixed-length language capacity for scene i under the same local-first policy and balance strategy. The new caption-only language has Q_i(W)=P_i(W+1), since the same number of opening choices is moved from length three to length two. Mixed has M_i(W)=P_i(W+1)+P_i(W): the two opening lengths define disjoint punctuated languages. Sum over the eight disjoint scene branches. Equal scene capacity is preserved in the proportional arm. Therefore the caption-only exact-length schedule is exactly one word shorter at all four supported payload sizes; mixed cannot require more than caption-only. Verify both identities independently against compiled capacities before qualification. The established enumerative construction [2] ranks the new language; no frozen codec is altered.

| Checksum | Payload | Measured parent proportional local-first | Predicted caption-only | Mixed upper bound |
|---:|---:|---:|---:|---:|
| 8 | 256 bits | 25 | 24 | 24 |
| 8 | 264 bits | 26 | 25 | 25 |
| 32 | 256 bits | 27 | 26 | 26 |
| 32 | 264 bits | 28 | 27 | 27 |

Predictions are conditional on compiler and recovery qualification. The 8-bit 256-bit target matches BIP39's word count with a matched checksum width, not its recovery or security properties. No new hosted measurements yet. Mixed mode may introduce punctuation-free ambiguity; canonical only.

## Qualification and scope

Four checksum widths × two balance modes (unbalanced and proportional) × two lexical policies × two opening modes: 32 experimental candidates. Preserve original 128 three-word openings in mixed and exactly 128 two-word choices in both; verify distinct cue roots, allowed role memberships, mandatory local clause, unchanged tails, exact shifted capacity, construction certificate, canonical boundary and smoke recovery, and the same 64+64 public primary fixtures as the parent. Report exact setting masses, observed roles and settings, and actual two/three-word opening counts. Regression tests enumerate all opening choices, verify rank inverses and original language retention, reject overlapping scene cues and check the recurrence over a finite fixture. No changes to compiler ceilings, defaults, frozen IDs or parent implementation. Source packs and artifacts pinned, with SHA-256 recorded at execution. New hosted qualification and figure rendering pending; no production promotion, verified complete canon or human recall claim.

## Dated source register

2027-01-01. Internal: #333 and its main commit, three inspected parent job logs listed above, existing density-subject and universe-scene packs, local-scene and balanced-scene implementations, frozen Compact23 artifact run 51981473040, grounded lexicon artifact run 53127815784. External scoping search: “Cover 1973 enumerative source encoding IEEE 1054929 abstract”. Thomas M. Cover, Enumerative source encoding, IEEE Transactions on Information Theory 19(1), 73–77 (1973), DOI 10.1109/TIT.1973.1054929; IEEE publisher abstract and metadata https://ieeexplore.ieee.org/abstract/document/1054929 (search excerpt); Stanford author PDF search excerpts https://isl.stanford.edu/~cover/papers/transIT/0073cove.pdf, full text not reviewed. Existing reference [2] supports ranking principle only. Other search results were duplicate bibliographic mirrors or unrelated bibliography/secondary leads (ScienceOpen, SciSpace, NDL, CiNii, INIST, Mindat, ResearchGate, NASA/TU Eindhoven), not used. No new external corpus or novelty claim. The capacity identity is derived from the existing grammar, not a claim from the literature.
