# Density-first subject and sentence-structure ablation — 1 January 2027

## Prior qualification and correction

Parent [#327](https://github.com/kieransimkin/ByteFables/pull/327) merged at 6f4dcf8f5d653bf7d863b6a227680d5910d6be06. Its [general Tests run 53119176011](https://github.com/kieransimkin/ByteFables/actions/runs/53119176011) failed in Node 22, job 164490292783: "exact-length certificate recognises each explicit width", with an unproved certificate. The prior recognition loop attempted the 32-bit exact-length AST first, throwing when a shorter-width literal capacity was insufficient for the 32-bit frame. Recognise the declared literal checksum width before rebuilding; still match the full AST, and still independently check frame count, capacity, schedule and arithmetic limits. No existing genome or checksum default changes. Add explicit pull-request triggering to the checksum matrix; a dedicated four-width run was not found in the inspected parent push/PR workflow results. New qualification pending; do not report checksum acceptance observations yet.

## Density-first construction

BIP39 [1] is the 24-word reference for a 256-bit payload plus eight check bits. Enumerative source encoding [2] motivates exact rank and count of permitted strings. A 24-word 288-bit frame requires 12 bits/word; a 264-bit frame requires 11. The prior 32-word compulsory story overhead is incompatible with either target.

Three fully themed (in the restricted sense of authored themed clause vocabulary, not plot coherence) arms remove the fixed plot skeleton and admit repeated independent compact clauses. Roles uses all ten known character aliases, 24 inherited intransitive verbs and eight inherited manners per role, and 128 inherited concrete role verb/object pairs. World adds 201 distinct world-subject tokens (including eight setting cues) from eight editorial scene-linked classes: instruments/kitchen, zoo animals, aquarium, farm animals, winter dance floor, pond, moon, bridge/transport. Structures adds 24 modifier tokens and 12 imperative verbs grouped into three object domains. The new forms are adjective + subject (caption fragment), adjective + subject + action, and imperative + object. Examples (illustrative legal forms): "Golden trumpets rang.", "Purple penguins danced." (the latter depends on actual group verb membership; illustrative only), "Granny baked scones.", "Chase rockets." The two-word caption form is intentionally a fragment. Group-level semantics do not guarantee every cross-product is natural. Place cues are one-token abbreviations rather than complete official setting names. No new verified canon; new subjects and associations are editorial hypotheses.

Hybrid forces a variable two- or three-word opening from the Structures language followed by a broad two/three-word tail from the pinned frozen NubFable Compact23 grammar. The opening is part of the rank and therefore carries information; it is not a redundant scene tag. Tail repetition is allowed (unlike frozen NubFable), so this arm is a distinct new codec, not a drop-in replacement. The generic tail is not required to mention the universe or remain coherent. This is a compact control, never a final GlimmerFable candidate. Character/setting reachability and observed coverage are separate; none of these arms proves completeness of the established canon.

## Exact predictions

Let A and B be the numbers of two- and three-word clauses. With independent clauses the exact count is C(0)=1, C(w)=A*C(w-2)+B*C(w-3) for w>0, negative indices zero. For the hybrid, H(w)=A_theme*C_generic(w-2)+B_theme*C_generic(w-3). The count is checked against the existing independent graph/state DP and the compiler's literal-capacity certificate. No rank-density contribution is assigned to punctuation beyond the canonical language.

| Arm | 2-word clauses | 3-word clauses |
|---|---:|---:|
| Roles | 240 | 3,200 |
| World | 1,848 | 16,064 |
| Structures | 6,768 | 54,656 |

| Checksum bits | Roles (32/33 bytes) | World | Structures |
|---:|---:|---:|---:|
| 8 | 62/64 | 48/50 | 42/43 |
| 16 | 64/66 | 50/51 | 43/44 |
| 24 | 66/67 | 51/53 | 44/45 |
| 32 | 67/69 | 53/54 | 45/47 |

The hybrid has a constructive upper bound of 25/26 words at 32 check bits: a two-word thematic opening followed by the respective frozen 23/24-word distinct-clause story. Allowing all opening choices and repeated generic clauses can only increase this capacity. At smaller widths the same bound applies; actual minimal schedules require the pinned artifact and are not yet observed. This is a count bound, not interpreter qualification. All four payload widths retain distinct exact word schedules. The fully themed arms exceed the provisional 30/31-word ceiling; additional broad semantic vocabulary or more efficient structure is necessary. No human recall inference from a shorter schedule.

## Qualification and future optimisation

Four local regression tests exercise exact count/schedule agreement, every world subject and setting cue, all named roles and imperative pairs, malformed source rejection and the hybrid convolution. Hosted matrix compares every arm at every checksum width, with independent recurrence, exact construction certificate and canonical public synthetic recovery (64 matched primary samples at each width plus boundaries; secondary-width boundary/smoke cases), actual thematic-clause, character and setting cue coverage, examples and retained candidate identities. It records failed arms and never promotes automatically. Punctuation-free recovery is not implemented for these new story resources; the separate checksum experiment measures that question on Compact23. New CI, artifact retrieval, rendering and human evaluation remain pending. The next step is a bounded genetic search over semantically reviewed subject/action/modifier groups, template presence and relative ordering/context, using exact length as a hard constraint and retained quality/ambiguity metrics rather than word count alone. The current factorial ablation is not yet an evolutionary search.

## Dated source register

2027-01-01: pinned repository 6f4dcf8f5d653bf7d863b6a227680d5910d6be06; parent Tests workflow/job above, existing frozen Compact23 lineage run 51981473040, prior creative-source register [139–144], existing signature, short-role, vivid-role and scene inventory JSON files. Source pack additions are editorial. Web searches: "Cover enumerative source encoding 1973 IEEE 1054929"; "BIP 39 mnemonic code generating deterministic keys entropy checksum 24 words". Primary specification [1] https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki (search extract verifies 256+8=264, 24 words); Cover, T. M. (1973), *Enumerative source encoding*, IEEE Transactions on Information Theory 19(1), DOI 10.1109/TIT.1973.1054929, https://ieeexplore.ieee.org/abstract/document/1054929 (abstract/metadata only, rank-index method). Both already in References; no new numbering. Search returned wallet and BIP39 mirrors, not used because primary spec suffices. No exhaustive prior-art or human recall claim.
