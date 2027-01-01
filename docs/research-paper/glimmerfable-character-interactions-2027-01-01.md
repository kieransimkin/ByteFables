# Scene-locked character interactions — 1 January 2027

## Hypothesis and scope

Continue the character-conditioned GlimmerFable construction from PR #301. Keep its 10 known characters, eight settings, all existing clauses, scene-entry language, scene-locking states, 32-bit checksum and matched public fixture panel. Add an authored interaction arm within each scene: four possible subjects, twelve scene-specific verbs, three distinct in-scene targets per subject, and eight optional adverbs. The interaction inventory proposes fictional relationships, not independently verified canon. This is open-research language; the inventory is not established complete and human recall is unmeasured. Frozen codecs and IDs remain unchanged.

## Exact prediction

Each scene gains 4 × 12 × 3 = 144 three-word clauses and 144 × 8 = 1,152 four-word clauses. Together with the prior 256/2,048, this yields 400/3,200 clauses per length, or 3,600 per scene. Across eight scenes there are 96 directed scene-character pairs (not necessarily distinct pairs globally). The scene opener occupies four words and subsequent clauses remain scene-locked. Define D(0)=1, D(w<0)=0, D(w)=400D(w-3)+3200D(w-4); exact story count at length W is 8D(W-4) for W≥4. At each supported payload width, require at least 2^(8(payload bytes+4)) stories and strictly increasing schedules, with no shorter qualifying length after the preceding width.

| Payload bytes | Prior role arm | Interaction prediction |
|---:|---:|---:|
| 32 | 100 | 95 |
| 33 | 103 | 97 |
| 256 | 697 | 657 |
| 264 | 719 | 677 |

These are exact cardinality predictions, not hosted encoding or recall results.

## Qualification

Three unit tests cover state preservation, exact capacity, all 96 directed scene-pair witnesses, optional adverbs, self/foreign target rejection, prior clause retention, collision and missing-frame rejection, and matched fixtures. Hosted evaluator checks construction, checksum, mutation rejection and 16 matched examples; a separate 128-fixture witness panel records exact recovery, scene and character coverage including both actors, directed scene-pairs, interaction clauses and stories containing interactions. Independent Python enumeration and witness-text audit verify the source digests, exact language, capacity, example paths and coverage summaries. It does not independently execute the codec. No production promotion follows from a pass.

## Source and evidence register

- Repository parent commit 5a0f0abce0d3240eae316b33ef30447bdf437f90, including the scene and role inventories, counted grammar and prior qualification tests; reviewed source directly. The prior #301 dedicated character-action qualification passed. Hosted artifact metadata was located but the archive was not independently retrieved in this turn.
- New `bass-ben-character-interactions-v1.json`: original editorial draft authored for this experiment, not an external corpus. No new external research source or human participant data used.
- Manuscript Figure R158: calculated schedule only; rendering and new hosted tests pending.

