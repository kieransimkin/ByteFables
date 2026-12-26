# Multi-objective memorable mnemonic profiles (research)

The same BFM0 entropy frame can be encoded using different immutable codebooks. Profile selection is public metadata, not additional entropy, and its ID is already included in the checksum domain. All packs use the same exact rank/unrank algorithm and same 32-bit experimental checksum. A profile must support every one of the four payload sizes and every possible byte value. Never reject or reroll entropy based on the generated sentence, and never select a preferred output by discarding input bits. Do not change existing dense/pilot mappings. This is synthetic/public research only; not a secret backup implementation.

## Goals vs styles

Style: absurdity, diligence (serious methodical procedures), humour, surrealism, vivid imagery, emotional valence, tone, or topical preference. Recovery goals: exact full-sequence recall, spoken and written transcription, robust order cues, brevity (words, characters and syllables), familiarity, lexical separation, rhythm, coherence and accessibility. A serious-sounding sentence is not intrinsically safer. Every profile has identical baseline losslessness and strict parsing requirements. Higher error-detection/correction strength is an independent, separately versioned framing decision.

Experiments now include:
- absurd-en-gb: personified inanimate objects, social actions, animate targets, emotional modifiers and short reaction clauses.
- diligent-en-gb: reviewers and technicians, procedures and role-compatible records/instruments, manner adverbs, temporal follow-up clauses.
- contrast-en-gb: union of both template sets. This permits (but does not guarantee) a mixture of ordinary and bizarre sentences. A later finite-state pack can enforce a bounded alternation or a mixture ratio; count its accepted strings exactly.

Each profile has illustrative 0–100 objective priorities in profiles.mjs. These are configuration examples for future offline training, not measured quality or a dynamic decoder setting. User-selected weights must be resolved offline to an immutable published profile ID and fingerprint, not applied to live secret data. All profiles are manually authored pilots, not audited for word familiarity, homophones, edit distance or human recall.

## Exact optimisation

Use independent objectives and Pareto-frontier analysis, not one universal score. Proposed optimisation loop:
1. Annotate words and grammatical productions with familiarity, imageability, phonetic confusability, semantic compatibility, register, syllables and length; tag absurdity as intentional expectation violation rather than broken grammar.
2. Score synthetic stories with learned models and human labels: absurdity, procedural coherence, rhythm, emotional salience and exact word-order recall. Measure substitution, insertion, deletion, and transposition errors. Include delayed recall and dictation.
3. Optimise a family of static finite grammars: integer-programming, evolutionary multiobjective or beam search over grammar/lexicon design. Compute exact capacity and unique parsing for every candidate before it is eligible. Use disjoint surface languages or an unambiguous parser, not counts of ambiguous derivations.
4. Use minimum required capacity and decoding proof as hard constraints; compare exact word budget, mean length and errors on identical held-out synthetic entropy and equal check strength. For quality thresholds that restrict generated texts, count only permitted completions with a finite-state grammar DAG. Never sample-and-reject source entropy.
5. Publish immutable codebooks (including objective version, hash manifest, locale, exact ordering, conformance vectors). A custom weight vector is not itself a permanent recovery format. Keep the number of standard packs manageable; recovery should not require remembering user weights, a model, or a service. Investigate an in-band robust pack identifier rather than relying solely on an external header.
6. Separate profile selection from entropy generation. A user may choose a style before generating/encoding cryptographic entropy. Choosing among alternative representations after seeing secret output can leak preference information; do not advertise unlimited rerolls as harmless. Document threat model and prohibit use of live secrets in AI evaluation.

## Measurements

128 synthetic frame-integer rank/unrank trials per profile and size, including boundary values. Word counts exclude the BFM0 header; these are exact worst-case capacity bounds, not measured human recall. The existing Node benchmark automatically includes new packs.

| Profile | Input bytes | Maximum words | Sample mean words |
|---|---:|---:|---:|
| absurd-en-gb | 32 | 46 | 45.65 |
| absurd-en-gb | 33 | 47 | 46.63 |
| absurd-en-gb | 256 | 324 | 321.46 |
| absurd-en-gb | 264 | 334 | 331.38 |
| diligent-en-gb | 32 | 64 | 63.51 |
| diligent-en-gb | 33 | 66 | 65.46 |
| diligent-en-gb | 256 | 460 | 456.39 |
| diligent-en-gb | 264 | 474 | 470.26 |
| contrast-en-gb | 32 | 45 | 44.66 |
| contrast-en-gb | 33 | 47 | 46.63 |
| contrast-en-gb | 256 | 324 | 321.46 |
| contrast-en-gb | 264 | 334 | 331.40 |

These pilots are intentionally tiny and therefore verbose. The next step is to annotate and qualify the much larger existing vocabulary and use conditional counted grammar branches, rather than locking these lists as a final standard.

## Research rationale

The bizarreness effect is context-dependent. Experiments report that mixed lists and retrieval context affect the recall advantage; common materials can have better serial-order recall. A cryptographic mnemonic requires exact ordered tokens, not merely recall of a scene. Compare absurd, diligent/ordinary and mixed material in blinded immediate and delayed recall trials using identical synthetic entropy inputs:
- McDaniel et al., The bizarreness effect: it's not surprising, it's complex (1995), https://pubmed.ncbi.nlm.nih.gov/7738508/
- McDaniel et al., Order information and retrieval distinctiveness (2000), https://pubmed.ncbi.nlm.nih.gov/10946377/
- Geraci et al., The bizarreness effect: evidence for the critical influence of retrieval processes (2013), https://pubmed.ncbi.nlm.nih.gov/23737359/
