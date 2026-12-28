# Narrative order constraints (exploratory v1)

References [62–64] motivate distinguishing causal/chronological organization from topical grouping and learned presentation order. In particular, [64] suggests reconstruction may override the encoded sequence, not merely strengthen it. No claim that these media/prose recall tasks transfer quantitatively to short entropy-bearing clauses.

## Exact order-domain arithmetic

Take n distinct labelled events (2–16) and a directed precedence graph. A subset dynamic program counts linear extensions: F(S)=sum F(S union {v}) over unplaced events whose predecessors are all in S; F(V)=1. A cycle has zero extensions and is an inconsistency, not a high score. Lexicographic rank/unrank in the feasible order domain uses the same counts; tests exhaust all 729 oriented/no-edge graphs on four vertices against brute-force permutations, including cycles. This is a standalone research primitive, not a new BFL encoder.

For an acyclic graph with L extensions, log2(n!/L) measures the loss of order capacity relative to freely permuting that particular distinct set. A chain on three events has one extension instead of six (about 2.585 bits lost); a fork has two (about 1.585 bits lost). This is not a global codec capacity calculation, nor a memory probability. A score normalized by log2(n!) is credited only if the canonical order is compatible; cycles have no score. Unknown edges are not inferred. A fully unconstrained set has score zero. A new codec requiring causal order would need separate exact counts across sets, framing, rank-image checks and reversible construction certification; never reorder an existing ordered codec after encoding.

## Public evaluation

Generate blinded shuffled clause sets for the exact PR #101 bank, with every unordered pair once. Each pair is judged with the full shuffled context; ask for a_before_b, b_before_a, either or uncertain. No original positions or codec labels in the review packet; private mapping stays local. Deterministic shuffling is not cryptographic concealment. Identical clause surfaces are explicitly excluded rather than assigned unobservable identities.

```sh
node experiments/mnemonic/narrative-order-review.mjs prepare paraphrase-bank.json screen order-screen.json order-private.json
node experiments/mnemonic/narrative-order-review.mjs audit paraphrase-bank.json screen order-screen.json review-a.json review-b.json > order-audit.json
```

A review is `{"reviewerId":"reviewer-a","packetSha256":"<digest in private index>","ratings":[{"pairId":"<id>","label":"a_before_b"}]}`. Require at least two independently selected reviewers, calibrated separately on labelled narrative-order controls; declare missing, disagreement and uncertainty separately. Only unanimous directional labels add edges. Acyclic counts are for the retained constraints, not all true relations; insufficient reviews can only leave more unconstrained orders in that graph. Record canonical compatibility and matched reversal/shuffle comparisons, exact extension count, and all planned/excluded denominators. No model inference, no participant records, no actual human-memory claim. Screen first, freeze analysis before public holdout. Potbot's pending qualification does not authorize use of any specific model yet.

Existing themed-subset experiments showed grouping without proven causal ordering; this method explicitly does not reward symmetric similarity alone. Future optimization can compare separately certified constructions that exploit partial orders, with compactness and independently judged recall as separate outcomes. Do not tune on the public holdout or change existing study protocol. Missing-word work remains deferred.
