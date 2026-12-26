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

## Measured corpus run and interpretation

Real SHA-256-backed source workflow [51905979707](https://github.com/kieransimkin/ByteFables/actions/runs/51905979707) passed. The generated pack digest was `0b6cd4959b2f690b6df9bfbe6ddf8ed235103136ab3429cf76fbaa9d8a518089`; evidence digest `720cce4ce748c9f94cbf159f13df9bb6a52ea1a538ded88af76d813d930b8d49`. All named WordNet roots resolved. Of the full proposal queue, 9,753 entries survived the short/frequent surface prefilter; this does not mean they all entered a grammar. Lexical evidence covers 12,398 distinct surfaces, with 11,166 sensory records and 12,190 pronunciations.

| Absurdity profile | Actors | Targets | Actions | Modifiers |
|---|---:|---:|---:|---:|
| Reviewed baseline | 478 | 375 | 138 | 237 |
| Wide | 1,234 | 1,171 | 429 | 934 |
| Familiar | 434 | 374 | 170 | 392 |
| Sensory | 971 | 740 | 407 | 600 |

Wide diligence has 78/63/37 actors, 51/48/47 verbs, 276/446/160 targets in the records/inspection/laboratory domains respectively. The 4 source profiles are opt-in founders, giving 57 available founding algorithms when the complete generated pack is supplied.

| Profile | 32 B | 33 B | 256 B | 264 B | Familiarity | Sensory | Phonetic |
|---|---:|---:|---:|---:|---:|---:|---:|
| Reviewed absurdity | 35 | 36 | 242 | 249 | .449 | .680 | .742 |
| Wide absurdity | 29 | 30 | 203 | 209 | .437 | .646 | .795 |
| Familiar absurdity | 33 | 34 | 236 | 243 | .616 | .688 | .900 |
| Sensory absurdity | 30 | 31 | 212 | 218 | .489 | .716 | .829 |
| Reviewed diligence | 46 | 47 | 323 | 332 | .535 | .612 | .723 |
| Wide diligence | 41 | 42 | 290 | 298 | .463 | .637 | .748 |

Word counts are exact upper bounds over full frame-integer intervals, including 32 checksum bits; lexical values are means over sampled 32/33-byte stories, not human recall probabilities. Familiar absurdity used an average 1.657 syllables per pronounced token, versus 2.146 for the reviewed absurdity baseline. All six compared seeds passed the 28-fixture all-size validation. Three eight-generation pilots completed 148, 148 and 144 attempts, respectively; shortest held-out candidates were 29, 29 and 41 words. Each supplied corpus founder passed hard validation, and each arm retained a corpus-source lineage. Resume/revalidation succeeded halfway through each pilot.

**Important limitations exposed by this run.** The larger personification lists contain unsuitable senses, awkward plurals and some potentially derogatory terms. Sample phrases such as "Dainty plies rewarded hustlers" and "Attentive geologists explored bloods" demonstrate that primary-sense morphology, shallow frame IDs and hypernym membership do not ensure familiar, well-formed or idiomatic usage. The wide diligence learned diligence score dropped from .406 to .220 despite shorter outputs. The familiar and sensory profiles show improvements on their direct indices but those are not independent human measurements of recall. No profile is automatically approved for the released standard. The full source evidence and exact generated pack remain workflow artifacts with attribution; next review should record role/sense-specific exclusions, strengthen sense-specific valency and countability, curate an inclusive vocabulary and independently evaluate human preference/recall. Do not treat increased capacity as an unconditional quality improvement. The 24-word target with equivalent framing remains unmet.
