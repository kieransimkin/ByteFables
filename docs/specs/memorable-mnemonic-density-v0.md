# Density research and corpus-backed noun expansion (public/synthetic)

## Actual semantic qualification

Main CI run 51894039873 succeeded after the prior transient HTTP 503. WordNet 3.0 and VerbNet 2.1 evidence found for 29,599/31,168 rows. Grouped five-fold known-tag hit counts: 484/917 top-1 (52.8%), 705/917 top-3 (76.9%), fold prior 266/917 (29.0%). These are incomplete seed labels, not independent semantic accuracy; character classifier used a different grouping method. See https://github.com/kieransimkin/ByteFables/actions/runs/51894039873. Download fallbacks preserve archive hash checks, never relax verification.

## Expand vocabulary conservatively

`node experiments/mnemonic/audit-lexicons.mjs --jsonl | python experiments/mnemonic/expand_plurals.py --jsonl` proposes regular plurals with exact WordNet base mapping and CMUdict spelling evidence; includes indexed provenance, syllable counts and semantic-centroid suggestions. Irregular/ambiguous suffix rules are intentionally excluded. Exact dictionary evidence does not prove countability or appropriate semantic role. Outputs are review-only (including high-similarity suggestions); no generated vocabulary enters the registered codebook. CI evaluates and exports proposals for later independent review. Corpus-backed expansion results are pending the new CI run.

## Article-free density upper experiment

`node experiments/mnemonic/benchmark-density.mjs` measures three unregistered candidate languages using existing annotated noun forms, attested regular spelling pairs, or generated regular plurals. Each uses the large existing adjective and past-verb lists; overlapping tokens are assigned to nouns first, then verbs, then adjectives. Four disjoint bare-noun subject/verb/object templates avoid fixed articles. Counts are exact for the declared word languages; grammatical/semantic quality is deliberately NOT established. In particular projected plurals may be nonexistent or inappropriate, some seed nouns are mass nouns, and unrestricted verb valency is not certified. These languages are density stress tests, not publication candidates, and do not change any BFM0 pack. The 8-bit cases model BIP39-like checksum overhead only; frame-integer tests do not implement BIP39 or a checksum. The 32-bit cases use the previous comparison overhead. No secret processing.

1584 successful synthetic frame-integer rank/unrank trials including endpoints. Word counts exclude framing metadata. For 32 bytes:

| Candidate | Noun words | Verbs | Adjectives | Max words (8-bit overhead) | Max words (32-bit overhead) |
|---|---:|---:|---:|---:|---:|
| seed-plural-density | 549 | 3554 | 9670 | 24 | 26 |
| attested-plural-density | 795 | 3554 | 9670 | 23 | 25 |
| projected-plural-density | 13344 | 3554 | 9669 | 20 | 22 |

Next use the corpus-backed proposals to select and review concrete countable nouns and compatible verb frames; compare against BIP39's exact word count including self-identifying metadata. Do not silently promote optimistic density experiments.
