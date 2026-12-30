# Exploratory external-corpus smoothing comparison — 30 December 2026

The independent recalculation of the [historical corpus benchmark](potbot-external-ngram-corpus-control-v1.md) reveals that the original fixed pseudo-count is inadequate for sparse contexts in these books. This is a follow-up exploratory comparison on the same already-observed development and test texts, not a new independent holdout or a model-selection result. Interpolated language-model smoothing is established prior work [96,101,102]; no novelty claim. Preserve the original control and report every new method and order.

## Methods

Keep the same training vocabulary, tokenizer, corpus roles, duplicate exclusions, unigram add-one distribution and frozen pilot. For a context with N observations, T distinct observed next-token types and next-token count c, recursively interpolate with the lower-order probability p:

- Fixed pseudo-count (original): (c + 5p)/(N + 5).
- Witten–Bell interpolation: (c + Tp)/(N + T).
- Ordinary interpolated absolute discount: (max(c − D, 0) + DTp)/N, with fixed D=0.75. This uses the ordinary lower-order counts, NOT Kneser–Ney continuation probabilities.

For an unseen context return p exactly. No parameter tuning, no selecting the most favorable order. The new methods were proposed after observing the fixed control, so the results are explicitly exploratory. Retain the previously defined style-first selection criterion and all pilot plan commitments separately for each smoothing method; no change to blinded arms or approved study design.

## Independent calculation (completed)

Downloaded artifact 18215820680 from the successful #217 workflow run 52689643858. Independently computed archive SHA-256 132f6a68f327e161e2e2ae42f1e1d3278c98fafa9b672b43ad297957e74baea0 and verified frozen JSON digest 88725721657d05383aafd8f56b02a8028f96542f4cc2ee8aa1f6a78c4b42e285. All 114 actual renderings contain their family's exact normalized condition phrase. Fetched the three pinned corpus files via GitHub connector and checked the returned blob identities against the existing corpus manifest; an independent JavaScript implementation normalized and segmented decoded text, found zero occurrences of all 12 normalized condition phrases in the segments (hence zero exact pilot matches), removed duplicates in the specified order, counted n-grams and evaluated the three recursive probability formulas. This used connector-decoded text, not the exact raw Git bytes, and floating-point sums; CI will verify the raw blobs and cross-check results to relative tolerance 1e-8. The actual #218 Python workflow was queued at initial inspection; the numbers below are the independent computation, not a claim that its workflow had completed.

| Role | Input segments | Retained | Duplicate exclusions | Pilot matches | Retained word tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| Austen train | 7142 | 6672 | 470 | 0 | 122315 |
| Dickens development | 1994 | 1847 | 147 | 0 | 28967 |
| Doyle test | 7289 | 6786 | 503 | 0 | 105181 |

Vocabulary 3900 including EOS and UNK; observed unigram, bigram, trigram entries 3900, 48809, 97558. Development predicted tokens 30814 including EOS, 4596 UNK; test 111967 including EOS, 14289 UNK. These are identical across all arms.

| Smoothing / order | Development perplexity | Test perplexity |
| --- | ---: | ---: |
| Common unigram | 282.77 | 275.18 |
| Fixed bigram | 308.81 | 228.88 |
| Fixed trigram | 472.08 | 337.79 |
| Witten–Bell bigram | 186.16 | 153.35 |
| Witten–Bell trigram | 227.01 | 181.79 |
| Absolute discount bigram | 177.86 | 146.58 |
| Absolute discount trigram | 196.53 | 157.75 |

Fixed bigram worsens development perplexity relative to unigram while improving test; fixed trigram is worse than both on both books. Both alternatives reduce held-out perplexity relative to fixed interpolation at the corresponding order. Absolute discount bigram has the lowest observed perplexity on both texts; compared with fixed bigram, perplexity falls by approximately 42.4% (development) and 36.0% (test). Trigrams remain worse than bigrams for each of the three smoothing choices. This shows an observed corpus-specific improvement in the prediction objective, not evidence that the resulting rewrite text is more natural or memorable. The test text has already been inspected, so no claim of fresh independent confirmation. The three books share genre and era; vocabulary collapses rare words to UNK. No corpus-general or human quality conclusion.

The new comparison program checks exact vocabulary and prediction denominator agreement and matches the independently computed perplexities; it publishes all nine method/order rows and their synthetic-pilot selections and separate timings. Two additional regression tests check conditional normalization, unseen-context behavior, distinct continuation counts and exact formulas. Existing original fixed report remains unchanged by default. New Python CI, pilot ranking comparison results and figure rendering remain pending. No human or native inference data, model promotion, codec change, or distribution of raw text or learned tables. Source register: [dated scoping record](potbot-external-ngram-smoothing-sources-2026-12-30.md).
