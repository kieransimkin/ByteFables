# Named cast and music corpus

The 24-word Compact, 48-word Quirky and 54-word themed genomes are retained unchanged. New authored grammars feature the Carlos/Snail duet (introductions, mandatory mutual interactions, alternating actors) and all ten Bass Ben & Friends characters (complete cast cycles and required Carlos/Snail mutual actions). Display adapters restore the official name spellings from canonical ASCII text. Full names count towards word length. These are separate authored reference languages; no proof of human memory, causal narrative or production safety. Repeat-free complete scenes are not guaranteed.

## Music refresh
Both public catalogues are discovered afresh from the artist's site; publicly exposed upcoming releases are included immediately, even before their release date. Release labels are recorded as listed, not independently confirmed. A Python parser extracts explicit lyric sections and titles, with source page and normalized lyric digests. The snapshot contains lexical counts, not full lyrics. Alternate mixes and duplicated lyrics across pages may affect frequency. Missing or inaccessible pages are reported; incomplete crawls fail closed before producing codebooks. The motif policy only admits source-observed words in a curated visual vocabulary, preserving source evidence for each admitted word. New unreviewed terms are retained as candidates rather than automatically promoted. The authored group uses separate verbs for music-inspired imagery, not arbitrary lyric fragments as additional data.

The GitHub Actions workflow mnemonic-music-corpus.yml runs Saturdays 09:17 UTC after merge to the default branch, and supports manual dispatch and push validation. It saves source snapshot, derived policy, audit, reports and new candidate codebooks as run artifacts; no write to existing codebooks, no decoder-time networking. Retain any codebook used for encoding by its exact hash and archive. The scheduled refresh cannot guarantee availability or successful extraction if the website structure changes.

## First measured results (26 December 2026)

Paired runs [named cast](https://github.com/kieransimkin/ByteFables/actions/runs/51943779745) and [music-informed cast](https://github.com/kieransimkin/ByteFables/actions/runs/51943779964) used identical prior report, policy, roster, scene pack and fixture seeds. The music snapshot SHA-256 was `18f950ebbbe2241a485e73ba82afb2eaedb433c5998bad13e4812bed88b34bf0`. The derived policy admitted 96 object words and 13 modifiers.

Certified maximum canonical words for 32-byte payloads:

| Candidate | Original | Music-informed |
|---|---:|---:|
| Carlos/Snail aliases | 76 | 74 |
| Carlos/Snail full names | 112 | 107 |
| Full crew | 107 | 105 |

The frozen controls remained 24, 48 and 54 words respectively. Each candidate had 48 held-out 32-byte stories. The two duet variants had zero observed duplicate clauses; the original crew had zero and the music crew had mean duplicate-clause fraction 0.0041667. Every music-informed sample contained at least one audited object vocabulary token (lexical overlap, not proof of object-role use). All candidates retained their required mutual interactions. These are synthetic structural measurements, not human recall or causal coherence evidence.

Next benchmark additionally checks exact held-out decoding and declared-language membership for 48 inputs at every supported width, and records per-width length, scene and repetition statistics against certified bounds. The existing 32-byte report remains available for compatibility. No decoder or frozen genome changes.

## Compound-action duet experiment

An opt-in grammar keeps the original full-name introductions and reciprocal actions, then alternates complete two-action clauses sharing one subject (e.g. Carlos chased moths and carried lanterns). Each action independently uses the authored verb/object groups and optional modifiers. This can amortize full-name overhead; the conjunction itself costs one word, so alias-mode improvement is not guaranteed. Existing resource graphs and default seeds are unchanged. Compare both compound variants against the corresponding single-action controls with and without music evidence, using the same all-width validation and 32-bit checksum. Scene counts are clause counts, not action counts. Results pending; no automatic promotion.

## Reciprocal opening experiment

Combine both full-name introductions with the required reciprocal actions instead of spending separate introductory clauses. This changes the exact language and therefore requires a new genome identity. Compare single and compound follow-up actions with alias and full-name subjects, under both frozen and music-informed policies. The shorter opening also removes two independently encoded actions; a lower total word ceiling is a hypothesis, not a guaranteed outcome. The existing four-clause opening and its genomes remain unchanged. All widths must retain exact recovery and 32-bit checksums. Results pending.

## Shared-verb object coordination

An opt-in follow-up clause uses a single action with two ordered objects from that action's existing authored group, with optional first-object modifier (Carlos chased moths and butterflies). Compare aliases/full names and original/reciprocal introductions under both vocabulary policies. Repeated objects are allowed and the conjunction carries no independent information. This is a capacity/coherence tradeoff, not a guaranteed improvement. Default resources remain unchanged. All-width exact recovery and reference membership are required; results pending.

The completed compound-action experiments (runs 51945551481 and 51945551451) measured 32-byte ceilings of 76/75 words for alias compound (original/music), and 96/95 for full-name compound, versus 76/74 and 112/107 for their single-action controls. Zero duplicate clauses observed for the duet variants on the 48 held-out 32-byte stories per candidate. Human recall remains unmeasured.

## Flexible action and object arity

Instead of requiring every follow-up clause to contain two actions or two objects, allow either one or two within a single deterministic counted grammar. Termination is explicit at the first complete action/object and the conjunction uniquely introduces the continuation. This expands the accepted language relative to its mandatory-two counterpart without introducing optional unencoded prose. Compare both variants with alias and full-name reciprocal introductions under both vocabulary policies. Preserve full checksums, distinct size schedules, exact recovery and frozen default resources. Results pending.

Reciprocal opening runs 51945804129 and 51945804134 passed. At 32 bytes the full-name compound reciprocal candidate used 98 words (original vocabulary) or 91 (music-informed), compared with 96 and 95 without reciprocal introductions. The best alias single-action bounds remained 76 and 74. A shorter opening is therefore not uniformly advantageous. Human recall remains unmeasured.

## Adaptive actor order

After the reciprocal opening, each complete scene pair contains one Carlos and one Snail clause, in either order. The first subject is now a counted choice, not a deterministic fixed token. The two outgoing sentence languages have disjoint first words, so decoding remains deterministic. This contributes one bit of language capacity per fixed pair of otherwise identical clauses, though the exact whole-story schedule determines actual savings. Compare single actions and flexible compound actions under both name and vocabulary policies. Pair boundaries remain fixed, but consecutive clauses across a boundary may share the same subject. All four widths, exact recovery and 32-bit checksum required. Results pending.

Shared-verb experiments 51945996702 and 51945996669 passed. At 32 bytes the original-opening alias variants required 85/83 words (original/music), and full-name variants 113/111. Both were worse than single-action aliases (76/74) and compound full names (96/95). Saving a verb token removed enough independent choices to reduce overall information density. No human memory conclusion follows.

## Balanced four-clause blocks

After reciprocal introductions, an optional count-state machine requires exactly two clauses per actor per four-clause block, accepting all six subject permutations. Two adaptive pairs admit four orders; quartets admit six, a factor of 1.5 in ordering capacity for the same fixed four clauses (log2(1.5) additional bits). The coarser block may constrain exact word schedules and permit longer same-character runs across boundaries. Compare against adaptive pairs and fixed ordering with single and flexible actions, alias and full names, and both vocabulary policies. No new capacity claim before certification and held-out validation. Existing genomes remain unchanged.

Variable-arity runs 51956714279 and 51956714261 passed. The flexible-action alias candidate with music evidence has certified bounds [72,74,464,478] for the four supported widths, versus [74,76,483,498] for the music-informed single-action control. The full-name flexible-action music bounds are [91,94,607,625]. These are structural measurements, not human recall evidence.

## Bounded imbalance without fixed blocks

After reciprocal introductions, a five-state count-difference walk admits either subject whenever the absolute difference in follow-up clause counts remains at most two, and accepts only at zero difference. This includes all balanced quartet concatenations and permits additional balanced walks across block boundaries, without requiring the total clause count to be divisible by four. The limit bounds count imbalance, not maximum consecutive appearances (up to four follow-up clauses of one actor are possible). All subject transitions have disjoint first tokens. Compare single and flexible actions, aliases and full names under both vocabulary policies. Tests enumerate every nonempty actor pattern through length eight against an independent prefix-balance oracle. Exact recovery and 32-bit checksums required; results pending.

Adaptive-order runs 51957069818 and 51957069829 passed. Music-informed flexible-action alias bounds improved from [72,74,464,478] to [70,72,454,467]; full-name bounds improved from [91,94,607,625] to [90,93,598,616]. No duplicate clauses were observed for these variants among the 48 held-out 32-byte stories each. Human recall remains unmeasured.

## Encoded additive and temporal connectives

An optional compound-action grammar replaces the fixed conjunction with the two single-word alternatives `and` and `then`. Both introduce a complete second past-tense verb phrase sharing the first subject. This adds one bit of language capacity per coordinated action pair, without additional canonical words. Temporal ordering is expressed, not independently checked for causal plausibility. Compare adaptive pairs and bounded actor walks with alias/full-name subjects and both vocabulary policies. Existing default resources remain unchanged. All-width exact recovery, reference membership and 32-bit checksum required; results pending.

The original-vocabulary quartet run 51957318229 passed. At 32 bytes its alias single/flexible and full-name single/flexible bounds were 75/72 and 108/96 respectively, versus 74/72 and 110/93 for adaptive pairs. Larger blocks were not uniformly beneficial. The paired music result was still pending when this experiment was prepared.

## Flexible triple actions

An optional compound grammar accepts one, two or three complete verb-object phrases under a single subject, with independently encoded `and`/`then` connectives. Each phrase retains its own group-constrained verb, object and optional modifier. The maximum follow-up clause size is raised to 12 canonical words for aliases and 14 for full names. Compare adaptive pairs and bounded walks under both vocabulary policies. Longer clauses may be harder to recall; scene-count balance does not guarantee action-count balance. Existing defaults remain unchanged. All-width recovery, reference membership and 32-bit checksums are required; results pending.

Original-vocabulary connective run 51957728017 passed. Bounded flexible-action connective alias bounds were [71,72,454,468], compared with [72,73,461,475] without encoded connectives; full-name bounds were [90,93,597,615] versus [93,95,613,632]. Music-informed quartet run 51957318178 also passed, reaching 89 canonical words at 32 bytes for full names with flexible actions. Neither result constitutes human recall evidence.
