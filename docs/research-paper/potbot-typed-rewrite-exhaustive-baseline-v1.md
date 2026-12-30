# Exhaustive non-neural typed rewrite selection — 30 December 2026

The existing Potbot [feasibility search](https://github.com/Synsphere/Potbot/blob/0fa296e0cce05f1df0afa101e50ae44191225e0c/src/potbot/models/selector_native_grammar.py) already enumerates feasible continuations. This is an independent engineering control for the existing objective, not a novel search algorithm or new qualification. Its exact style and normalized word-edit scoring is defined in [controlled_selector.py](https://github.com/Synsphere/Potbot/blob/0fa296e0cce05f1df0afa101e50ae44191225e0c/src/potbot/models/controlled_selector.py).

Re-downloaded original [run 52682166891](https://github.com/kieransimkin/ByteFables/actions/runs/52682166891) artifact 18212298011 and locally verified ZIP SHA-256 79dbfb08d7ac8e513ce81c033dc88ad6c2dbb7c450d17b595f8fbb407e7584f4 and JSON SHA-256 88725721657d05383aafd8f56b02a8028f96542f4cc2ee8aa1f6a78c4b42e285. Local Python enumeration of the actual 12 unreviewed packets counted every ordered triple of distinct noncanonical renderings. Each triple uses the frozen style order and token-level Levenshtein distance normalized by the longer text's token count; pass requires at least two style successes and mean word edit >= 0.20. No synthetic native receipt or reviewed-source object is created.

| Modal | Families | Ordered triples | Passing | Failing |
| --- | ---: | ---: | ---: | ---: |
| will | 3 | 2970 | 1302 | 1668 |
| must | 3 | 630 | 246 | 384 |
| may | 3 | 2970 | 1302 | 1668 |
| must not | 3 | 180 | 84 | 96 |
| Total | 12 | 6750 | 2934 | 3816 |

All 12 families have a feasible triple with three style passes. Uniform unconstrained choice without replacement has exact expected pass probability 43.34776334776335% with equal weight per family; pooling triples instead gives 43.466666666666665% because families have different search-space sizes. These are enumerated probabilities, not sampled inference results.

The new baseline program retains every ordered triple and its metrics. It also computes first feasible, lexicographically style-then-edit optimal (ties broken by original plan index order), and uniform viable-next selection. The last policy samples each allowed next plan uniformly among prefixes with a passing continuation, not uniformly among feasible completed triples. Its path probability is the product of reciprocal branch counts; the program verifies exact rational probability mass and reports expected style/edit metrics. It necessarily passes the frozen gate whenever feasible. None of these is a human naturalness or memorability measure. The reported local counts and first/optimal feasibility results were calculated separately; new program output and upstream set equality remain pending CI.

Run the program against the frozen export:

```sh
python experiments/mnemonic/potbot-typed-rewrite-exhaustive.py typed-review-packets.json > typed-rewrite-exhaustive.json
```

Four integration tests check counts, scoring, optimality and frozen input, comparing the full feasible triple set and individual edits with the actual pinned upstream pure functions. The diagnostic source view is intentionally not a ReviewedRewriteSource. CI exports the full enumeration. This is solely a structural analysis of the existing unreviewed pilot. All 114 semantic decisions still pending; no source admission, inference, model training, human data, codec change or new qualification. Next: independent output naturalness/semantic adjudication and blind matched comparison with deterministic selection; actual model utility must exceed grammar guarantees on a meaningful external measure. Do not interpret optimization of edit distance as improved memorability.

Source register: internal primary code and artifact review only, 30 December 2026. Inspected the pinned upstream feasibility/score functions above and ByteFables [PR 213](https://github.com/kieransimkin/ByteFables/pull/213) merged at 3ac0738e4742e097ed9b5f94e9bab21e1248599c. No new literature claims. Previous #212 and #213 workflow runs were queued at inspection. Figure R89 is based on independently enumerated counts; visual rendering and new CI pending.
