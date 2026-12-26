# Corpus-constrained experimental vocabularies and lexical evidence objectives

The 11,319-proposal source research queue is now consumed in full rather than only its first 40 preview words. No previous grammar, codebook or default 53-founder catalogue is changed. Generated packs and lexical evidence are external, versioned research artifacts; use public/synthetic data only.

## Corpus pack generation

`export-corpus-source.mjs` exports the reviewed baseline word groups, all current founder tokens and role-specific negative editorial decisions. `build_corpus_packs.py` consumes the full proposal JSONL, checksum-pinned WordNet 3.0, CMUdict 1.1.3, wordfreq 3.1.1 and optional Lancaster norms. Every proposed addition must have an exact pronounced surface, Zipf >=2.5, at most three syllables (longer legacy baseline entries are retained in the wide profile), and be outside the role-scoped rejection list. The generator does not treat a centroid similarity as ground truth.

- Personification actors/targets: primary noun sense in concrete-inanimate or animate lexname classes, with non-identical WordNet plural morphology. Morphology is not proof of countability. 
- Social actions: primary verb sense in social, communication, emotion, competition or cognition categories, with the matching lemma's own simple animate-object frame (9 or 10); exclude generic verbs. This is stricter than unioning frame IDs across all senses.
- Descriptors: exclude determiner/numeral-like forms and require a first-sense adjective cluster (self, similar-to, also-see) shared with a reviewed modifier anchor.
- Diligence: primary noun sense must descend from a declared occupation or object/material subtree appropriate to its domain; primary verbs must share an authored domain action sense or descend from one and have a direct inanimate-object frame (8 or 11). Missing sense IDs are reported rather than broadened to generic roots. Baseline remains authored, not automatically requalified.

Build up to four explicit profiles. Wide absurd and wide diligence retain their reviewed baselines with constrained additions. Familiar absurd filters **all** its words to Zipf >=3.2 and <=2 syllables. Sensory absurd filters all nouns/adjectives to maximum perceptual strength >=3/5 with the common Zipf and syllable thresholds; verbs have no perceptual threshold. If actual Lancaster data is missing, omit the sensory profile. All word lists are sorted and deduplicated; root actors and modifiers and object/target modifiers are disjoint. Grouped diligence actors are allocated to the first matching domain to avoid ambiguous root branches. The ordered word-labelled graph is embedded in the genome, so decoding needs no external corpus or learned reward model. All profiles remain experimental, automatically constrained proposals rather than human-qualified dictionaries; first sense, generic frames and a broad cross-product do not guarantee naturalness or countability. No new standard registration.

## Independent lexical objectives

`BFL-lexical-evidence/0` contains exact wordfreq surface Zipf, maximum CMUdict syllables, stress-stripped phone variants, and Lancaster maximum perceptual strength (surface or unambiguous lemma fallback) for the entire public queue and current founder vocabulary. Provenance binds source files and corpus versions. Lancaster ratings are human-rated word properties, not sentence imagery, and the frequency aggregate is not specifically UK. CMUdict is North American. See the existing source-research document for upstream attributions and CC BY-SA 4.0 frequency-derived data terms. Generated artifacts retain those attributions.

For each token, compute familiarity clamp((Zipf-2)/3,0,1); sensory maximum perceptual strength /5; phonetic = 0.6*clamp((5-maxSyllables)/4,0,1)+0.4*(1 if no homophone collision with another distinct spelling anywhere in the candidate's declared grammar vocabulary, otherwise 0). Missing evidence contributes zero to the relevant index, and coverage is separately reported. All tokens, including function words, are in the denominator; this deliberately conservative heuristic can prefer dense content and penalize missing norms or longer but memorable words. Mean across tokens, then across the same 32/33-byte synthetic stories as existing quality. Also report syllables per pronounced word, homophone token fraction and count of confusable vocabulary spellings. Exact stress-insensitive homophones only, not near-homophones or UK accent equivalence. No calibration as human familiarity or recall probability.

Objectives `familiarity,sensory,phonetic` are separate maximization dimensions beside learned scores and existing compactness/resource/repetition objectives. Requiring a selected lexical objective without evidence fails early; sensory requires some actual sensory data. Scores are host fitness only, after hard validation. Optional external pack manifest extends the reference graph set for that experiment and adds separate corpus-source founders. Grammar inclusion is still exact relative to declared references, not all English; arbitrary AST output validation remains sampled. Mutations can union these experimental languages, and no reference is silently extended in default runs. Exact source/evidence bytes as parsed JSON are included in the model digest, bound to checkpoint resumes. Workers get the same snapshotted data, no model inside the decoder. Existing checkpoints from earlier engine revisions cannot resume directly.

## Run and compare

CI creates `corpus-packs.json`, `lexical-evidence.json`, build/benchmark reports and matched eight-generation pilots using the prior source research acquisition. Reproduce locally from the same source proposal output and pinned corpora:

```sh
node experiments/mnemonic/export-corpus-source.mjs > corpus-source.json
python experiments/mnemonic/build_corpus_packs.py --proposals source-proposals.jsonl --source corpus-source.json --norms /path/to/pinned/lancaster.csv --packs corpus-packs.json --evidence lexical-evidence.json
node experiments/mnemonic/benchmark-corpus-packs.mjs corpus-packs.json lexical-evidence.json
node experiments/mnemonic/run-evolution.mjs --checkpoint corpus-run.json --generations 1000 --mode absurd --objectives cool,familiarity,sensory,phonetic --corpus-packs corpus-packs.json --lexical-evidence lexical-evidence.json --require-construction
```

Pass the identical evidence/pack/labels files on resume. Omit --norms if unavailable, and do not request sensory fitness. Each benchmark includes real SHA-256 recovery for all sizes, exact upper frame word bounds (including 32-bit checksum), sampled lexical scores and example public synthetic sentences. Pilots require known inverse constructions and reference qualification, retain lineage finalists, and test resume with the same pack/evidence. They are bounded engineering experiments, not human recall studies or evidence for standardisation.
