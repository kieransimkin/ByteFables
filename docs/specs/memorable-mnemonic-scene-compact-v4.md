# Scene-conditioned compact clauses (v4)

The preceding compact grammar had 1,218,701 two-word sentences and 244.40045 bits of capacity through 24 words, giving a 29-word full-32-bit-checksum ceiling or a 26-word 8-bit control. The density gain came with substantial degradation in prior illustrative quality scores. This experiment separates morphological expansion from scene filtering and subject-role expansion.

## New profile variants

For each wide/familiar tier, keep the v3 agreement profile byte-for-byte as a control, then create three separately identified profiles:
- Past expansion preserves all original intransitives and adds attested finite regular and explicit irregular past forms of those lemmas, when reverse WordNet verb morphology agrees. Avoid auxiliary forms and existing transitive collisions. Existing unwanted senses remain in this broad control.
- Scene grammar replaces the broad intransitive branch with explicit vivid motion, sound, gesture, physical-change and performance anchors, plus eligible synonyms sharing the same primary synset with a matching-lemma intransitive frame. Add verified past forms. Earlier SVO, imperative and definite-singular branches are retained unchanged.
- Scene-expanded grammar adds independent plural-animal and occupational-human actor groups with their own selected action families. No new actor is automatically placed into the old transitive cross-products. A new compact-v2 syntax marker permits explicit shortClauses groups only. Deterministic first-token collisions are rejected by the counted grammar compiler. Each added group contributes exactly |actors| × |verbs| distinct two-word clauses, with no hidden extra punctuation or side information.

The prior lexical evidence and pronunciation/frequency thresholds remain; new forms get explicit provenance and null sensory values when missing. Actor plurals require attested reverse morphology or a small explicit invariant animal list, first noun senses and occupational roots. These are hypotheses; WordNet primary sense, dictionary frames, regular morphology and shared category constraints do not establish naturalness, countability, UK pronunciation or inclusion. The authored anchor lists are not human ratings. Tense is local to each clause, not globally constrained.

## Evaluation

Check old graph identity, language inclusion of the shared SVO/imperative/singular sublanguage, full containment for past expansion, and full scene containment for the added independent groups. Independently verify each two-word capacity against its component products. Measure all four exact full-frame word ceilings at 32 and separately 8 checksum bits, log2 cumulative capacity through 24 words, fresh synthetic roundtrips and unchanged frozen surface/lexical scores. No previous registered mapping changes. This is an additive/restrictive syntax ablation, not yet a genetic search pilot on the new pack.

The exact two-word-only target is instructive: with twelve two-word clauses, a 288-bit full-frame count requires at least 2^24 distinct sentences if exactly twelve are used; the eight-bit control requires 2^22. Mixed lengths and cumulative capacity are counted explicitly rather than extrapolated. A vocabulary increase alone need not improve density.

## Blind review

Export sixteen uniformly sampled exact two-word ranks per profile using a fixed SHA-256 counter/rejection stream (without replacement inside each profile). Cross-profile duplicate sentences are shown once, with multiple assignments in a separate key. The displayed reviewer file has no source profile, rank, model score or expected rating. Ask reviewers for naturalness, vividness and perceived distinctiveness, each ordinal 0–4 or null, and optional comments. Keep review responses separate from the keyed source and do not fabricate or automatically import votes. These are prospective subjective judgments, not measured recall. Selection is not based on the previous quality scorer. The sample is balanced by profile, not by clause type; report that distinction when analysing votes.

Workflow mnemonic-scene-compact.yml uses the completed pinned v3/source artifacts and uploads research output and a separate blind-review artifact. The living paper records the experiment and adds measured results only when completed. No secret input, production registration, new model training, human study or security claim.


Review locally with a pseudonym, without consulting the separate key:

~~~sh
node experiments/mnemonic/scene-review-cli.mjs label scene-review.json reviewer-votes.json reviewer-01
~~~

The CLI saves each row atomically and resumes the same pseudonym/task digest. It supports explicit unsure/skip and optional comments. Do not submit actual secrets or private personal information. After independent reviews, summarise with the keyed research artifact:

~~~sh
node experiments/mnemonic/scene-review-cli.mjs summary scene-review.json scene-review-key.json reviewer-votes.json other-votes.json
~~~

The summary validates task/key byte digests, balanced assignments and distinct reviewer pseudonyms, and reports rated clause counts, vote counts and equal-clause means (average across reviewers for each clause, then across clauses). Cross-profile duplicates and repeated participants are dependent. This is a descriptive subjective review, not an independent memory outcome or hypothesis test; no automated model training is performed.

## Measured results

[Run 51920086467](https://github.com/kieransimkin/ByteFables/actions/runs/51920086467) completed successfully, with both Tests and Mnemonic lexical research passing on the same commit. All eight profiles passed the shared-language inclusion checks, two-word component count checks, and 24 public byte fixtures at each checksum length (384 successful fixture cases). The pack SHA256 is 12a03b78463c8b8441172a5f98caf3c64271da35dfacc994d52ff206f0583012, evidence SHA256 accc4ee20268e7d78e2eed6cc18878cbd4e4c887c5f8dffb101525ffbfce5d42. There were 238 new evidence records.

| Variant | Wide 32-bit | Wide 8-bit | Familiar 32-bit | Familiar 8-bit |
|---|---:|---:|---:|---:|
| v3 agreement control | 29 | 26 | 32 | 29 |
| Past | 28 | 26 | 31 | 29 |
| Scene | 31 | 28 | 35 | 32 |
| Expanded scene | 30 | 28 | 34 | 31 |

Wide two-word capacity grows 1,218,701→1,791,106 under past morphology, reaching 250.424 bits at 24 words (37.576 bits short of 288, 13.576 bits short of 264). Wide scene filtering shrinks the two-word space to 410,881 and improves the frozen coherence proxy .448→.615 and vividness .241→.412. Additional animal/occupation groups add 114,104 two-word combinations, recovering one word of density at the 32-bit checksum, but the sampled coherence proxy falls to .497. These are not paired human judgments and the grammar-bound checksums change the generated outputs. Awkward inherited noun senses and undesirable words remain possible; the scene anchors constrain actions, not all actors. The initial run generated 128 distinct blind tasks with 128 assignments. No votes have been collected, no fresh evolutionary pilot or transformer training was conducted, and neither grammar is automatically promoted. See manuscript revision 0.3.
