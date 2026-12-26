# Phonetic and semantic qualification experiments (BFM0)

Public/synthetic research only. Do not process live secrets. Existing packs and mappings remain untouched. No external corpus, model, or classifier is needed at recovery time.

## Measured pronunciation projection

The exact sorted 904 distinct token surface forms from balanced-conditional-en-gb were audited locally against cmudict Python package 1.1.3 (North American English). Dictionary data SHA-256 and source vocabulary SHA-256 are in phonetic-v0.json. Of 904 tokens, 868 had an exact spelling lookup (no speculative UK spelling conversion); 36 did not. Across covered tokens, comparing *all* known pronunciation variants with stress digits removed found zero exact homophone groups. Unknown words are not necessarily hard to pronounce: many are British variants or regular inflections. This is not UK or real speech-recognition qualification.

Two fixed projections were produced:
- **clear:** preserve fixed grammar words first, then greedily consider covered words ordered by maximum syllable count across variants, spelling length, and ASCII lexicographic order. Reject if any stress-stripped pronunciation is at Levenshtein distance <=1 from any already retained distinct token. 115 further tokens rejected, 753 retained before graph reachability pruning. This is a global conservative greedy heuristic, not maximum independent set optimisation; it cannot guarantee speech recovery.
- **two-syllable:** retain covered words only if every listed pronunciation has <=2 vowel/stress-marked phones. 583 retained, 321 excluded. This optimises a per-word bound, not total spoken syllables or natural rhythm. No one-edit separation claim for this profile.

Project graph edges using the immutable exclusion lists, prune dead and unreachable states, preserve the existing edge and word ordering, and compile with exact suffix counts. This changes the codebook, so use new IDs: absurd-clear-en-gb, diligent-clear-en-gb, absurd-two-syllable-en-gb, diligent-two-syllable-en-gb, alternating-clear-en-gb. The last retains exact equal sentence counts. Registered packs use a frozen JSON manifest, not runtime CMUdict. Manifest validates source vocabulary hash; regeneration checks all fields. All 4 input sizes remain supported.

Reproduce with local cmudict==1.1.3:
```sh
node experiments/mnemonic/export-vocabulary.mjs | python experiments/mnemonic/pronunciation.py --check experiments/mnemonic/phonetic-v0.json
```
No automatic package/corpus downloads. CMUdict data licensing and source: https://github.com/cmusphinx/cmudict and https://pypi.org/project/cmudict/ . The manifest records exclusions, counts and provenance; it does not redistribute the dictionary. Future UK qualification requires dialect-specific pronunciations, real dictation and confusion matrices. Cross-word segmentation and homophones outside the codebook are not modelled. Current strict punctuation parser remains unchanged.

## Actual rank/unrank trials

2600 synthetic frame-integer trials across all new packs and sizes; all matched exactly and contained no excluded token. Word budget includes the 32-bit checksum, excludes header. Node checksum-framed tests and repository regression tests are in CI.

| Profile | 32 B | 33 B | 256 B | 264 B |
|---|---:|---:|---:|---:|
| absurd-clear-en-gb | 42 | 44 | 302 | 311 |
| diligent-clear-en-gb | 53 | 54 | 374 | 385 |
| absurd-two-syllable-en-gb | 43 | 44 | 307 | 316 |
| diligent-two-syllable-en-gb | 65 | 67 | 465 | 479 |
| alternating-clear-en-gb | 47 | 48 | 335 | 345 |

## Semantic resource integration

New offline semantic-centroid classifier extracts WordNet base lemmas, POS-constrained synsets, lexnames, hypernyms (bounded depth), similar adjective senses, and VerbNet classes. It learns weighted role-specific tag centroids using inverse-document-frequency features; reports nearest labels, similarity and support, abstains without evidence, and performs deterministic five-fold lemma-grouped validation against the prior baseline. All senses are retained as evidence; neither a shared ancestor nor VerbNet class proves sense or object compatibility. Missing tags are not reliable negative labels. Predictions are strictly review-only and never silently promoted to codebooks. Reports contain hashes of raw corpus files, NLTK and WordNet versions, and input JSON. WordNet and VerbNet corpora must be installed locally; neither was present in the development environment. Adapter/model unit tests use synthetic fixtures. **Real-corpus semantic classifier training and evaluation are not yet performed.** No claims of improved semantic accuracy or larger qualified word lists.

```sh
node experiments/mnemonic/audit-lexicons.mjs --jsonl | python experiments/mnemonic/semantic_lexicon.py
node experiments/mnemonic/audit-lexicons.mjs --jsonl | python experiments/mnemonic/semantic_lexicon.py --jsonl > semantic-proposals.jsonl
```
NLTK corpus documentation: https://www.nltk.org/howto/wordnet.html and https://www.nltk.org/api/nltk.corpus.reader.verbnet.html. WordNet licence: https://opensource.org/license/wordnet. Review corpus and derived-data redistribution conditions before freezing any expanded codebook. Add a pinned local semantic embedding model and independent gold annotations later; this resource-driven baseline is not a neural embedding model.

Next: run real-corpus evaluation, review high-quality proposals with explicit noun countability and inflection, expand conditional lists, then jointly optimise worst-case words, syllables, lexical ambiguity and style. Preserve immutable version identifiers and byte-perfect roundtrip invariants.

The dedicated lexical-research GitHub Actions job explicitly installs pinned research packages and downloads WordNet 3.0 and VerbNet 2.1 archives from nltk/nltk_data commit `550b6625bcef1f2abff2ff770a5a0d272c9c6b2a`, checking both upstream SHA-256 values before opening them. This is a separate CI-only corpus acquisition path; the local research tools and runtime codecs never fetch anything. The job verifies the frozen pronunciation manifest, executes unit tests, and publishes only aggregate semantic evaluation/provenance, not corpus files or inferred codebooks. A successful job is still not independent human or semantic qualification.
