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
