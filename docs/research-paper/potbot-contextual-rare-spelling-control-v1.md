# Context-conditioned rare-word spelling — 30 December 2026

## Completed character experiment

The [pinned renderer run 52807710852](https://github.com/kieransimkin/ByteFables/actions/runs/52807710852) for merged PR #222 completed successfully, as did its other three workflows. Downloaded artifact 18263498753; ZIP SHA-256 c266b083c17da09a050122467010ed335e298a3045c2d141a42fcc5b0a9c8e10 matches GitHub metadata. Inspected open-vocabulary-character-report.json (SHA-256 660ef27347477dd2d6bb307d1db4a889d78560db4bcab47a482ebcedb06e5711). All four ranking arms passed all 12 synthetic families; each spelling arm shared 24/36 selected family-specific outputs with coarse ranking. The training lexicon has 3898 known words and 2428 singleton types.

| Evaluation book | Rare occurrences | Rare characters | Character order 1 | Order 2 | Order 3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dickens | 4596 | 29150 | 4.815456 | 4.280824 | 4.030661 |
| Doyle | 14289 | 93415 | 4.803346 | 4.228733 | 3.978344 |
| Wells | 5704 | 39530 | 4.767421 | 4.122538 | 3.809230 |

The final three columns are conditional spelling bits per rare character, including first/end costs. On the common actual-word alphabet, unigram/bigram/trigram word perplexity is 4182.19/2945.47/2499.86 (Dickens), 2357.48/1690.96/1463.01 (Doyle), 7204.65/4327.96/3378.73 (Wells). The trigram improves prediction on all three reused books, not necessarily recall or naturalness. Do not compare these perplexities directly with coarse UNK perplexity. PR #223 is merged at 61eee796287a91c828ba20f7028c7bc0f8608282; its typed-rewrite workflow 52808717055 was queued and no subword artifact available at inspection.

## Fixed exploratory context comparator

Across-word context in word/character hybrids is established prior work [106,111]. The new control is a simple non-neural conditional distribution, not a replication of those architectures. Retain the same coarse absolute-discount word bigram, same known-word lexicon, same normalized alphanumeric alphabet and global character trigram. The only change is conditional spelling probability when the next word is rare. Use the actual immediately preceding normalized word to assign one of eight fixed buckets: start, determiner-like, modal-like, to, preposition-like, pronoun-like, negation-like, or other. See source for explicit lists. These are surface context indicators, not actual POS tags; ambiguous words and punctuation normalization limit their interpretation.

For every training singleton type, record its single occurrence's bucket. Train separate character trigram spellers on the corresponding singleton subsets if a bucket has at least 20 types, using exactly the original smoothing and full known-lexicon exclusion. With n training types in a bucket, mix its normalized unknown-spelling distribution with the global normalized unknown-spelling distribution in probability space, local weight n/(n+100); otherwise use the global distribution. This maintains positive support and normalization on the same actual-word alphabet. All hyperparameters are fixed engineering choices, not tuned on the books. Prediction uses left context only, and known words and EOS retain their original probabilities.

The matched negative control preserves the same bucket counts and global rare training types but rotates the labels by one position in SHA-256-sorted singleton-word order. Train its experts identically and use the same actual preceding-word buckets at evaluation. Record how many labels changed. This is a deterministic perturbation, not an exchangeability assumption, permutation test or causal guarantee. Compare global, shuffled-context and observed-context arms; keep unfavorable and sparse-bucket results. A difference from the shuffled arm alone is not sufficient to establish superiority over global. Report all three on matching denominators, including per-bucket occurrence counts and conditional spelling nats per rare word. Check global scores against the preceding character report to 1e-12 tolerance. All three historical evaluation books have already been observed; no fresh holdout or independent confirmation.

Rank the same feasible triples by style passes then mean word log probability, tie breaking by original indices. Preserve all three selection arms and synthetic commitments. No study design change, new Fable family, human ratings, semantic admission, native inference, model promotion or frozen codec change.

Five synthetic tests cover context mapping, count-preserving shuffle, exact probability-space mixing, common support, global fallback and score denominators. CI publishes aggregate scores and synthetic selection commitments only. No raw corpus or learned count tables. New benchmark and tests pending; Figure R99 shows the completed character results, with rendering still unverified. See [dated sources](potbot-contextual-rare-spelling-sources-2026-12-30.md).
