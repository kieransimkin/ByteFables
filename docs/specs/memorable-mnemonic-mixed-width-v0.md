# Mixed-width distinct scenes and conditional pair precision

PR #33 demonstrated exactly twelve distinct two-word units for Compact and retained Quirky's 48-word variable-width baseline. Both have full 32-bit checksums. The new research keeps those frozen codebooks as controls.

## Quirky

Use two integer domains with fixed unequal weights (4 and 5 words). For each exact total W, sum choose(i+j,i) × P(A,i) × P(B,j) over 4i+5j=W. A and B are the exact accepted sentence counts, not estimates. Count groups are ordered by increasing i; inside each group, rank the binary interleaving and then the two ordered partial permutations. No vocabulary-sized arrays. Rank and unrank are exact inverses. The generic weighted permutation primitives know nothing about text, payloads or checksums. The candidate's BFL program retains the framing, checksum, size schedule, spread and sentence composition. Both lengths have disjoint sentence domains by word count. No complete clause can repeat.

For the previously measured Quirky graph, the independently calculated count at 48 words is 288.043137 bits. Expected bounds [48,50,345,355] across [32,33,256,264] bytes. This is an arithmetic feasibility result until all-width validation passes. Mixed layouts retain canonical punctuation; the fixed-width words-only adapter is not applicable.

## Compact

A one-token homophone alternative is a different accepted pair that agrees exactly on the other token and shares at least one attested pronunciation variant at the changed position. Compute union cardinalities by the root groups and second-word intersections, with unknown pronunciation coverage separately reported. The evidence is CMUdict-derived, primarily North American English. This does not measure near-homophones, simultaneous substitutions, UK dialects or real transcription accuracy.

Use the exact falling-factorial threshold for twelve distinct pairs at 288 bits. The difference between the current 16,960,191 two-word paths and that minimum is the maximum deletion reserve. Test 25%, 50%, 100% reserve. Prefer lower-frequency homophone surfaces, check conflicts remain live, remove the surface only in the selected role, and account for the exact lost paths. Build a two-word-only subset of the previous graph. Preserve previous hashes and rank order in their original versions. New codebook identities are explicit.

## Selection and validation

Fresh 32-byte primary selection: 24 synthetic examples; 48 per-size fresh holdout for 32/33-byte quality; all four widths and mandatory boundary fixtures for validation. Compact's 24-word bound is hard; prefer fewer ambiguous pairs within 0.015 of baseline weighted quality. Quirky's 48-word cap is unchanged and proof of distinct scenes is preferred within 0.01 of best selection score. These are engineering tolerances, not measured preferences. Retain the best qualified mixed distinct alternative independently. Exact language inclusion, canonical roundtrip, mutation controls, no repeated full phrases and (Compact) words-only adapter checked. Historical founder hashes compared to pinned previous revision.

The workflow publishes canonical genomes, lossless archives, exact diagnostics, and source attribution. No new default registration, secret inputs, human memory evidence, error-correction claim or security qualification. Results pending.
