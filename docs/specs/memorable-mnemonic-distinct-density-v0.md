# Distinct-sentence codes and whole-story mnemonic quality

Public/synthetic research only. No secret inputs, no registered new decoder format, no existing BFM0/BFM1 mapping changes. This revision adds nine founding algorithms (48 total): seven distinct-block and two dense-grammar seeds.

## Motivation: reward exploitation in the semantic pilot

The preceding 12-generation semantic arm selected a 309-word candidate containing repeated instances of "Windows yelled wildly." with high per-sentence coolness scores. It also produced isolated adjectives as standalone sentences. These are failures of the research quality proxy, not necessarily of reversibility. We separate the mandatory byte-correctness gate from whole-story quality. A complete natural-language parser is not implemented, and legitimate one-word imperatives may be useful in another explicitly designed profile.

For each story, calculate the previous raw average of six sentence scores. Let d=1-(number of distinct normalized sentences)/(sentence count), f=fraction of sentences with fewer than two words, and b=the fraction of repeated within-sentence token bigrams. The new adjusted score for every quality head is raw*(1-d)*(1-f)*(1-0.5*b). The raw scores remain visible. The worst sampled d and f for 32/33-byte inputs also enter Pareto selection as independent minimization objectives. This is a transparent heuristic, not a learned human memorability measure. Recurring characters and meaningful refrain are not categorically banned; users may want different trade-offs in future. The benchmark additionally measures all four payload sizes. Previous ordinal and preference training metrics are unchanged, because the penalty applies to whole-story fitness only.

On the previous exploit, 103 copies of "Windows yelled wildly." (309 words) retain raw coolness 0.7023 but the adjusted score falls to 0.00344. A three-sentence story with two isolated adjectives has a factor of 1/3. The score of one complete sentence is unchanged. Fitness remains imperfect, and selection can retain candidates on other Pareto dimensions, rather than claiming every low-quality algorithm is invalid.

## Exact ordered distinct-sentence encoding

Let C be the number of canonical sentences of exactly W words in the candidate's finite one-sentence grammar. A sequence of k different sentence ranks from [0,C) has exactly P(C,k)=C*(C-1)*...*(C-k+1) possibilities. For a size n and four checksum bytes, T=2^(8(n+4)). Choose the smallest k strictly above the preceding size's count with P(C,k)>=T. Distinct k identifies size. Store the schedule in the AST and recompute capacity from the actual embedded grammar. The frame x is the big-endian payload and genome-bound SHA256/32 checksum in the selected order. Spread x into the permutation space with r=floor(x*P/T). Categorical rank digits have decreasing radices C,C-1,...,C-k+1; compute them backwards by div/mod, then select the d_i-th remaining integer in increasing order. Keep only a sorted list of previously used ranks, not an array of size C. Map those distinct ranks to exact-length sentences. Decode by exact-ranking each sentence and computing d_i=rank_i-number of previously used ranks below rank_i; repeated or out-of-range values are invalid. Accumulate the mixed-radix rank. Recover x=ceil(r*T/P), check width and checksum, and require exact re-encoding to reject unused ranks. Mathematical injection follows from the mixed-radix and partial-permutation bijections, spread monotonicity and exact sentence ranking. No repeated sentence is possible for any input under this construction. Repeated words, bigrams, semantic scenes and stylistic monotony are still possible. This is combinatorial enumeration, not encryption or arithmetic coding.

### Additive pure BFL primitives

- permutationCapacity(C:nat,k:nat)->nat: falling factorial; k>C yields zero, k=0 yields one.
- permutationUnrank(C:nat,k:nat,r:nat)->option(list(nat)): lexicographic partial permutation, none for out-of-range rank.
- permutationRank(C:nat,xs:list(nat))->option(nat): inverse, none for repeated or out-of-range values.
- natListLength, natListSlice, natListConcat: immutable operations analogous to existing text-list operations.

All respect interpreter integer, list and fuel bounds; permutation length is additionally capped at 1024. Work uses O(k) auxiliary ranks and O(k^2) comparison/shifting operations, charged conservatively. BFL code handles framing, spreading, balanced recursive sentence conversion and canonical decoding; the primitives are not a native whole-codec implementation. The construction recogniser checks actual one-sentence grammar, distinct size schedule, falling-factorial capacity, text and integer bounds. It does not certify universal resource sufficiency, side-channel resistance or the human recall benefit.

## Denser curated absurdity language

`dense-absurd.mjs` expands the prior personification seeds with explicitly authored concrete objects, animate targets, social transitive verbs and descriptive adjectives. Ordered lists have 450 actors, 349 objects, 123 actions and 173 modifiers, with disjoint surface forms. This is author-curated research, not independent lexical review or evidence of all combinations being natural. Root choices are actor or actor modifier; object choices are target or target modifier; all complete sentences contain a subject, action and target. The exact three-word capacity is 19,317,150. The flexible graph also permits four/five-word sentences. The underlying conditional and phonetic grammars remain unchanged.

Development harness results (substitute fixture hash; CI uses real SHA-256):
| Founder | Sample maximum 32 B | Sample maximum 264 B |
|---|---:|---:|
| absurd-distinct-four | 44 | 320 |
| absurd-distinct-five | 45 | 335 |
| diligent-distinct-four | 56 | 396 |
| diligent-distinct-five | 55 | 410 |
| mixed-distinct-four | 44 | 320 |
| mixed-distinct-five | 45 | 335 |
| dense-absurd-triples | 39 | 267 |
| dense-absurd-flexible | 35 | 254 |
| dense-absurd-distinct | 36 | 267 |

Counts include checksum and size framing. 16,072 exhaustive rank/unrank cases over C=0..7 and all legal k; 144 synthetic roundtrips over nine new founders; all 48 recognised constructions. Sample maxima are not exact worst-case bounds for cumulative global-rank encodings. The distinct block encodings have exact word counts. No claim of meeting the 24-word target. Need more qualified high-frequency words, semantic validity, and actual human memory tests. Corpus-derived proposal lists remain review-only.

```sh
node experiments/mnemonic/benchmark-distinct-density.mjs semantic-embeddings.json > distinct-density-evaluation.json
```

The CI comparison uses the same synthetic fixture set and both reward models across the new founders and three earlier absurdity baselines, reporting per-size word count, duplicate/fragment/bigram fractions, raw-adjusted story factor, and coolness scores. The existing matched pilots are rerun with the new fitness and expanded catalogue. Changes to the search engine invalidate old checkpoint fingerprints intentionally. Prior engine checkpoints must be preserved as separate experiments.
