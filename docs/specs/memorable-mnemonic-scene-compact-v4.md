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
