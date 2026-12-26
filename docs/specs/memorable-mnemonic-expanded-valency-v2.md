# Expanding exact valency capacity (v2)

PR #21's completed experiment (51915474597) retained the 35-word optimum for wide absurdity with 32-bit checksum; its 8-bit control was 32 words. Familiar absurdity reached 40 words and diligence 49. Constructive offspring qualification increased from 85/288 to 193/288; the transformer-guided run qualified 199/288 and changed one of four parent sets. Rank mapping alone cannot exceed the language's exact capacity.

## Opt-in language additions

This research preserves all three original valency profile objects and rank orders. It adds three tense-expanded profiles (wide/familiar absurdity, wide diligence) and two physical-personification profiles (wide/familiar absurdity). All have new IDs in the existing external /1 format. There are eight profiles altogether. No old mapping or registered codec changes.

Plural subjects can use present-tense base verb forms without an extra word. Start from each prior accepted action's inflected surface, derive its WordNet verb lemma, require a simple ASCII attested surface with existing frequency and syllable thresholds, reject generic/modal forms, role-specific editorial exclusions, flagged definitions, and collisions with the group's other verbs and relevant noun/modifier slots. Retain all original verbs. The first-sense lemma is a reproducible approximation, not a complete morphological proof or disambiguator. Tense changes only expand the declared finite sentence language.

Physical personification expands beyond social actions directed at humans/animals. Search the complete CMUdict surface inventory for regular plural nouns ending in s (plus matching explicit exceptions), verify reverse WordNet morphology, require primary noun.artifact/object/plant/food class, exact pronunciation, Zipf >=2.5 and <=3 syllables (familiar >=3.2 and <=2), reject previous role exclusions and selected dictionary disparagement markers. The original plural inventory is preserved. Select additional actors deterministically by frequency, cap 2400 additions. The full attested vocabulary is not a guarantee of countability, familiar UK spelling or inclusive use.

Ten authored physical-action classes (cleaning, carrying, packing, painting, repairing, cooking, planting, music, reading, sorting) constrain the objects to named semantic subtrees or explicit noun lists. Cap each target list at 1200, use explicit modifier lists. Each authored verb surface needs lexical evidence and an actual WordNet verb sense, with duplicate surface verbs allocated to the first compatible branch. Present forms are added by the same procedure. Missing root names are reported, not replaced with generic roots. Primary sense and these hand-authored group cross-products are still hypotheses: not all resulting collocations will be natural, or appropriate for all senses. No inference of new arbitrary verb synonyms. Physical actors and targets may overlap; repetition penalties remain, not a universal prohibition on repeated words. New evidence records frequency/pronunciation, with missing Lancaster values explicitly null rather than fabricated from synonyms. Existing evidence is unchanged. Exact decision audit includes source role, word, lemma and primary sense. Source licenses/attribution are inherited from the pinned upstream corpus research; see source-attribution.md and wordfreq-upstream-attribution.txt.

## Evaluation and limitations

The builder checks the original evidence/source/policy digests. The benchmark checks the old graph objects are unchanged, and exact language inclusion for every extended profile relative to its baseline. Each grammar is compiled as a deterministic counted DAG; rank order is frozen in the genome. Revalidate 24 synthetic fixtures across four payload sizes for each 32-bit variant and separately each 8-bit checksum control. The mathematical construction certificate and exact word ceilings cover all frame integers, not merely sampled checksums. Report exact sentence counts and bits/word per length, source expansion ratios, short/full-frame ceilings, and lexical/learned proxy scores. No new secret inputs or runtime model dependency.

The equal-budget original/expanded experiment uses 8 generations, 6 parents and 4 proposals per parent (192 mutation attempts each), construction gate and minimum 32-bit checksum. It adds more founders and changed source capacity, so it is a combined engineering comparison, not a causal quality study. Use the same existing frozen surface reward model and extended evidence table. The model's training distribution was primarily past tense/social action, so new grammar proxy scores may be out of distribution. No new contextual model has been trained on physical actions, no automatic default promotion. Independent human naturalness and recall studies remain necessary.

Run locally with the generated artifacts:

~~~sh
node experiments/mnemonic/run-evolution.mjs --checkpoint expanded.json \
  --generations 1000 --mode absurd --population 12 --proposal-factor 4 \
  --construction-search --require-construction --language-policy valency \
  --corpus-packs expanded-valency-packs.json \
  --lexical-evidence expanded-lexical-evidence.json \
  --objectives absurd,coherent,vivid,familiarity,phonetic
~~~

Use identical input artifacts to resume. The 24-word target with a full 32-bit checksum remains subject to measured capacity, not assumed by adding vocabulary.

## Measured results

The real [expanded valency research run](https://github.com/kieransimkin/ByteFables/actions/runs/51917239115) passed. The complete attested dictionary scan found 1,163 candidate concrete plural surfaces and added 273 lexical-evidence records. All named roots resolved; three physical branches across the wide and familiar tiers were skipped because their eligible vocabularies were insufficient. Each of the eight profiles passed exact language preservation/inclusion and all-size roundtrip checks at both checksum lengths.

| Profile | 32 B | 33 B | 256 B | 264 B | 32 B, 8-bit control |
|---|---:|---:|---:|---:|---:|
| Original wide absurdity | 35 | 35 | 245 | 252 | 32 |
| Tense-wide absurdity | 33 | 34 | 237 | 245 | 31 |
| Physical-wide absurdity | 33 | 34 | 233 | 240 | 30 |
| Original familiar absurdity | 40 | 42 | 287 | 296 | 37 |
| Tense-familiar absurdity | 39 | 40 | 278 | 286 | 36 |
| Physical-familiar absurdity | 38 | 39 | 270 | 278 | 35 |
| Original diligence | 49 | 50 | 346 | 356 | 45 |
| Tense-wide diligence | 46 | 47 | 329 | 339 | 42 |

All main columns are certified full-frame word ceilings with a 32-bit checksum. The physical-wide profile contains 2,056 distinct grammar tokens (1,654 before), 1,195 subject nouns (997 before) and 265 verb surfaces (88 before). Its exact three-word sentence capacity is 2.665 times the original; the four- and five-word ratios are 2.615 and 2.384. The two 192-proposal pilots qualified 139 and 136 offspring respectively, with all 10 original and all 30 expanded founding algorithms passing. Best retained full-checksum 32-byte bound improved from 35 to 33 words.

The frozen quality predictor regressed on the new distributions: wide absurdity .367→.249, coolness .666→.415 and coherence .815→.613; familiarity .463→.468 and phonetic .831→.858. These are sampled proxy values, not human evaluation. Mixed tense within a story and primary-sense role mismatches remain possible; newly expanded sentences include awkward subject/target senses. A next stage should audit and label these outputs, enforce optional story-wide tense consistency, and compare additional genuinely dense grammatical structures. The 24-word full-checksum target remains unmet. No new experimental language is independently approved.
