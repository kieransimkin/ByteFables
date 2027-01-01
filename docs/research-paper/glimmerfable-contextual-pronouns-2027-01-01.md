# Contextual pronouns and complete-subject comparison — 1 January 2027

Parent [#310](https://github.com/kieransimkin/ByteFables/pull/310) merged at fb3d746d9404765659457e9fa5b9a4583bdcd837. Its [dedicated workflow 53108421057](https://github.com/kieransimkin/ByteFables/actions/runs/53108421057) failed at the regression-test step (job 164456698390). The log shows four of five tests passed, including actor binding/reset and literal-capacity certification/tamper rejection with roundtrips at all four payload widths. The exact schedule assertions passed before the failing guard assertion. The normal-schema candidate was correctly rejected by the earlier 1 MB JSON guard rather than the expected resource-count guard. Report generation and independent audit were skipped, so the parent remains not fully qualified. Correct the assertion and isolate the resource-count guard using a tiny 17-grammar fixture; no compiler guard is weakened. Re-run the parent dedicated workflow through this PR's verifier/test changes.

## Matched comparison

Retain all ten known characters, eight scenes, named actions, matched recovery, opening and resolution, subject-focus rules, literal-capacity spread mapping, checksum, and prior IDs. Introduce two distinct candidate arms:

- **Pronoun-only:** implicit continuation must begin with the single token "they", interpreted as the most recent explicit matrix subject in the current phase. No subjectless ordinary-action fragments are accepted.
- **Mixed:** retain subjectless continuations and add the same pronoun alternative.

For example, "Ben mixed basslines. They checked speakers." expands to the same named actions as "Ben mixed basslines. Checked speakers." Both forms require focus; a new explicit subject switches focus, while entry and mandatory recovery reset it. Singular they is a neutral surface convention, not an assertion of character identity or preferred pronouns. Its referent is deterministic in the controlled grammar but may be ambiguous to human readers after an interaction or embedded response. This comparison controls grammatical subject presence only, not all aspects of grammaticality, causality, narrative quality or human recall.

Both arms retain 88 sentence resources and 82 states; only the implicit sentence roots and their maximum word budget change. No new resource ceilings or runtime fuel changes.

## Exact capacity

Let N(x)=912x³+7296x⁴+9472x⁵+151936x⁶+606208x⁷ be the explicit action count polynomial per scene. Named actions remain unchanged; the single focused actor has N(x)/4 possible pronoun-prefixed actions. In the fragment baseline the focused continuation count is N(x)/(4x); in the pronoun-only arm it is N(x)/4, and in the mixed arm it is their sum. With focused continuation polynomial E, define F=1+(N+E)F and U=1+NF. The full story count generating function is 512x¹⁵U². Independent integer recurrence predicts:

| Payload bytes | Fragment baseline | Pronoun-only | Mixed |
|---:|---:|---:|---:|
| 32 | 80 | 91 | 80 |
| 33 | 82 | 93 | 82 |
| 256 | 495 | 579 | 492 |
| 264 | 510 | 596 | 507 |

All include the same 32 checksum bits. The pronoun-only arm has complete explicit or pronominal subjects at an 11-word cost for either target width; mixed preserves the baseline target lengths, but actual pronoun prevalence must be measured. Extra surface alternatives are part of the encoded language, not interchangeable decoder synonyms. Expansion may map different surface forms to the same named story and is for coverage analysis only.

## Qualification

Matched 128 public witnesses per arm, exact per-grammar counts and schedules, context binding/switch/reset tests, explicit-path retention, fragment rejection for the pronoun-only arm and matched fixture checks. Independent streaming auditor reconstructs the story machine, validates both surface languages, checks exact capacities and literal bindings, and independently expands pronoun/fragment witnesses. Record clause and story counts for both continuation forms. Matrix CI produces separate reports/genomes/audits, with no human preference or production selection claim. New hosted qualification, the corrected parent run and figure rendering are pending.

## Dated source register

1 January 2027: parent repository and exact pinned sources; parent workflow job log and test receipts noted above; original controlled-language derivation. No new external literature consulted, no participant data, no canon or novelty claim. Prior manuscript sources remain available.
