# Structured flagship constructions

PR #32 completed successfully. Compact retained its unchanged 24-word full-checksum grammar; Quirky selected a slightly improved 48-word scene grammar. The new study fixes those exact lexical resources and explores more useful changes to the mapping rather than further vocabulary deletion.

## Exact structures

* Resource-parametric exact-length builder: derive a strictly increasing word-count schedule for 32/33/256/264 bytes, then instantiate the existing affine/spread inverse program.
* Full-radix builder: one exact-width clause per digit, derive separate digit counts, check actual radix. For Compact, twelve two-word blocks require at least 2^24 accepted two-word combinations.
* Distinct-block builder: use ordered partial permutations rather than independent digits. Every emitted clause is distinct, by construction, and the exact falling-factorial capacity must cover each entire checksum-bearing frame. Distinct does not mean all words or actors are unique, and no cryptographic randomness is claimed.

All new resource-dependent schedules are recognized only after full regeneration and exact AST equality to the existing construction families. The literal table is parsed without running arbitrary unrecognized programs. The existing independent capacity and inverse checks apply. Historical founder defaults remain byte-for-byte identical; the CI parity step compares canonical genome hashes against the prior commit. No new decoder primitive or mapping change to old genomes.

## Optional fixed-block words-only transcription

For a certified full-radix or distinct-block genome, createFixedWordLayout(genome) exposes wordsOnly(canonical), restore(words) and decode(words). This research adapter accepts only ASCII letters separated by ASCII whitespace; it restores uniform block boundaries, punctuation and canonical capitalization, based on the exact supported total word counts. An ordinary mixed-length or total-length-only genome is rejected. The caller must already know the specific frozen genome. Canonical decoding is unchanged, and the adapter calls the same checksum and canonical recovery logic. It is not error correction, automatic codec identification, or a safety guarantee. Use public fixtures only.

## Evaluation

Keep full 32-bit checksums. Compact stays within 24 words for 32 bytes, and Quirky within the exploratory 48-word cap. Compare incumbent, three exact-length spread variants, and fixed-width radix/distinct variants (two words for Compact, four/five for Quirky, both checksum placements). Report insufficient capacity and out-of-budget candidates instead of forcing them. The exact two-word 12-block and 12-distinct-block capacities are reported separately from mixed-length counts.

Every eligible variant must preserve the exact source sentence resources, qualify against the same reference pack, pass all four byte widths including public boundary and mutation controls, and satisfy the fixed-layout adapter and distinct-scene invariants where applicable. The selected model is chosen on 16 new synthetic 32-byte inputs; holdout evaluates 32 inputs per 32/33-byte width separately. In particular, 33-byte quality is not used to optimize the 32-byte target. Other sizes are validated, not required to match previous exact bounds. Selection minimizes Compact length first, then uses a 0.015 tolerance in the existing weighted quality proxy to favor simpler fixed-block grouping, lower boundary repetition and fixed total length. A candidate of equal length with worst boundary repetition greater than max(0.25, incumbent) is not preferred. Quirky permits a 0.01 tolerance to prefer proof of distinct scenes. The tolerance and exploratory caps are engineering choices, not user-study outcomes.

Report full-scene duplicate fractions, distinct-word and opening-token fractions, number and width of clauses, characters, and boundary diagnostics. A unique first token is not necessarily a unique actor. No measured human memory advantage, global word-count optimum, security qualification, or default promotion. Export selected canonical genomes and archives after validation. The dedicated workflow records the full candidate comparison, skipped reasons, exact certificates, prior founder parity and source attribution. Results pending.
