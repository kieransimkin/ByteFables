# Held-out-family bigram fluency control — 30 December 2026

This is a deliberately cheap exploratory comparator for GlimmerFable, not a new named model family or a validated naturalness metric. N-gram language modelling and smoothing are established methods [96]; sentence occurrence probability is not acceptability, with length and lexical frequency among the confounds [97]. The published acceptability work used much larger corpora and additional normalization; this pilot does not reproduce those experiments.

For each frozen source family train a word bigram count table on the other eleven canonical source sentences only. Do not include the held-out canonical source, its alternatives, reviewer ratings or neural outputs in training. Use lowercased alphanumeric tokens, BOS/EOS boundaries, an explicit unknown token, and add-one conditional smoothing (including EOS and UNK in the prediction vocabulary). This tiny, same-template training set is not an independent English corpus; unknown lexical choices collapse to UNK, punctuation is ignored, and the canonical-only training design favours familiar word order. Report vocabulary size, training-source commitments and OOV counts. No tuning or external download.

Enumerate the existing feasible ordered triples. First maximize achieved style requirements, then maximize the token-weighted geometric mean conditional probability over the three sentences (including EOS). Break exact ties by earliest original plan index tuple. The comparison uses rational products and cross powers, not floating-point ties; the log score is for reporting only. This is an interpretable surface-likelihood proxy, not semantic approval. The existing minimum mean-edit and style gate is unchanged.

## Independent structural run

Using the previously downloaded frozen artifact 18212298011 (run 52682166891), locally verified the JSON SHA-256 88725721657d05383aafd8f56b02a8028f96542f4cc2ee8aa1f6a78c4b42e285 and ran a separate Python enumeration on all twelve families.

| Control | Passing families | Mean normalized word edit |
| --- | ---: | ---: |
| Held-out bigram | 12/12 (all three styles) | 0.3033831908831909 |
| Style-then-edit optimal | 12/12 (all three styles) | 0.45267827216356626 |

The bigram control chooses exactly one shared output with style-then-edit optimal in each of the 12 families and two shared outputs with first feasible in each family; no complete output set matches either control. This measures structural differences, not human fluency superiority. Lower edit distance is expected when the objective changes; it is not a loss of semantic fidelity or a gain in memorability. New committed implementation CI is pending; the independent arithmetic run is not execution of the committed program.

## Integration

The existing four-arm blinded comparison remains unchanged. An automatically produced, separately labelled exploratoryHeldoutBigram report adds four paired descriptive contrasts using the same locked whole-pool ratings and eligible family commitments. There is no additional exposure, new rating scale, recruitment or alteration of any registered primary study. The new program never receives ratings; the trusted join is downstream. The three new unit tests and existing expanded comparison test check fixed arithmetic, exact tie breaking, holdout identities, deterministic replay and agreement with observed frozen structural results. CI publishes the separate selection ledger. No human ratings, semantic approval, native inference, model qualification, frozen codec changes or measured speedup.

Source register: [dated scoping sources](potbot-typed-rewrite-ngram-sources-2026-12-30.md). Figure R92 shows the two observed edit means from the independent run; rendering and new CI pending.
