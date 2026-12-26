# Evidence-led mnemonic source material research

This is public lexical research. Do not feed real secrets or release a new decoder from this output. The existing frozen wordlists and grammar mappings are unchanged.

## Research sources and redistribution

- WordNet 3.0, Princeton University: https://wordnet.princeton.edu/; WordNet lexicographer classes and generic frames: https://wordnet.princeton.edu/documentation/lexnames5wn and https://wordnet.princeton.edu/documentation/wninput5wn. Use with the WordNet license.
- VerbNet 2.1, University of Colorado: https://verbs.colorado.edu/verbnet/. Preserve its corpus license and attribution.
- Carnegie Mellon University CMU Pronouncing Dictionary, cmudict 1.1.3: https://github.com/cmusphinx/cmudict; North American pronunciations, not an en-GB accent guarantee.
- Robyn Speer, wordfreq 3.1.1: https://github.com/rspeer/wordfreq and https://pypi.org/project/wordfreq/3.1.1/. Apache-2.0 code, included data CC BY-SA 4.0; upstream README gives individual attributions (Google Books Ngrams, SUBTLEX, and others). The frequency analysis is an English multilingual-source aggregate, not exclusively SUBTLEX-UK. Treat exported frequency-derived analysis as research material, with appropriate upstream attribution and applicable share-alike terms. No frequency table is registered in the runtime.
- Lynott, D., Connell, L., Brysbaert, M., Brand, J., & Carney, J. (2020). The Lancaster Sensorimotor Norms. Behavior Research Methods 52, 1271–1291. DOI https://doi.org/10.3758/s13428-019-01316-z; data https://osf.io/7emr6/, download https://osf.io/download/48wsc/. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Extracted word-level visual, haptic, auditory and maximum perceptual ratings, joined by surface spelling or lemma. Pinned SHA-256 is sourced from the published acquisition record https://github.com/tkgally/ai-semantics/blob/main/wiki/base/resources/lancaster-sensorimotor-norms.md; CI independently checks before parsing. Missing or mismatched source is explicitly reported, never fabricated. No raw sensory CSV is committed.
- Brysbaert, Warriner & Kuperman (2014), DOI https://doi.org/10.3758/s13428-013-0403-5: concreteness norms. Kuperman et al. (2012), DOI https://doi.org/10.3758/s13428-012-0210-4: age-of-acquisition norms. Scott et al. (2019), DOI https://doi.org/10.3758/s13428-018-1099-3: Glasgow norms. Investigated for later integration; not downloaded into this run. The inspected NoRaRe raw-data v1.1 repository license was CC BY-NC 4.0, even though its CLDF site advertises CC BY 4.0. Do not assume a mirror confers redistribution rights.
- van Heuven et al. (2014), SUBTLEX-UK, DOI https://doi.org/10.1080/17470218.2013.850521. British-specific frequency and contextual diversity are desirable for a future en-GB qualification. This run uses wordfreq's broader aggregate rather than the original separate UK dataset.

## Expanded explicit lexical evidence

The original fine-grained conditional tags are preserved. A separate research view collapses them into task-specific coarse roles and adds explicit role/domain annotations already authored for the dense absurd and diligent graphs. Multiple senses/roles retain multiple tags, with source provenance. Nothing is inferred from generated output scores. The comparison uses the same original rows as evaluation targets in both arms, withholding all training entries sharing their WordNet lemma fold. Expanded labels are still authored hypotheses, not independent ground truth.

## Proposal run

Examine legacy noun, verb and adjective entries. For nouns, consider exact attested inflected surfaces and conservative regular plurals with WordNet morphology mapping. For verbs, use legacy past-form surfaces that map to a different base lemma, and require a direct-object WordNet frame (8–11). For every candidate require exact CMUdict pronunciation, at most four syllables across variants, and wordfreq Zipf >=2.5. Primary WordNet sense and simple frame tags are heuristic, not sense or countability proof. The semantic centroid provides additional ranked suggestions using WordNet/VerbNet. In particular personification intentionally violates ordinary animate-subject selection. For object compatibility, WordNet's "somebody/something" frames are only shallow constraints; a domain-specific verb-object review is still needed.

Output source-evaluation.json, full review-only source-proposals.jsonl, baseline/expanded seed files, and source attribution. Frequency tiers 2.5, 3, 3.5, 4 count proposals with <=3 syllables; queue previews rank by frequency, syllables, sensory evidence, polysemy, word. This is a deliberately transparent first heuristic, not an optimal mnemonic scorer. Frequency is not a measure of recall; neither sensory norms nor phonetics establish naturalness. Existing seed audit measures rare-word, pronunciation and sensory coverage. Use review decisions to build a separate versioned lexical source after examining actual examples. No automatic promotion.

Run locally with the existing pinned NLTK corpora:
```sh
node experiments/mnemonic/audit-lexicons.mjs --jsonl > legacy.jsonl
node experiments/mnemonic/export-source-annotations.mjs --baseline > baseline-seeds.jsonl
node experiments/mnemonic/export-source-annotations.mjs > expanded-seeds.jsonl
python experiments/mnemonic/source_research.py --legacy legacy.jsonl --baseline baseline-seeds.jsonl --seeds expanded-seeds.jsonl --output source-proposals.jsonl > source-evaluation.json
```
Add --norms /path/to/checksum-matching/Lancaster.csv to join actual sensory ratings. CI acquires the known sources with digest checks and records whether the optional sensory source was accessible. Human-reviewed semantic domains, actual recall testing and independent source/license review remain necessary before standardisation.

## Contrastive sentence quality source labels v1

Preserves all 72 original records without modification. Adds 104 explicitly assistant-authored examples across 26 new groups (72 train and 32 held-out). Includes complete two-word sentences versus fragments, intentionally coherent absurdity versus word salad, procedural diligence versus vague action, vivid imagery versus obscure words, repeated tokens and alliteration. Separate source IDs preserve provenance; this remains synthetic supervision, not new human ratings. No train/holdout group overlap or duplicate text. Compare ordinal and derived-pair models on the exact original held-out group and the added held-out group separately. The original dataset remains the default until results and real human feedback justify a change. To use the expanded labels explicitly, pass --labels experiments/mnemonic/quality-labels-v1.json to the runner. If using semantic embeddings, regenerate their vocabulary with this label file. No model is needed for mnemonic recovery.
