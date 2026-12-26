# Compound imagery and design labels (v8)

The previous completed v6 benchmark has 8,057,965 two-word paths and 275.347053 bits through 24 words, with a full-frame ceiling of 26 words at 32 checksum bits. PR #27's overlapping-prefix research was still queued when this independent experiment began. Use the verified v6 hybrid as the control, and reuse the exact two-word union compiler from v7 without assuming the v7 corpus result. This is a parallel linguistic ablation, not a cumulative v7 expansion.

Each wide/familiar tier preserves its original v6 graph and adds three separately versioned profiles:

1. Productive noun compounds: explicit material modifiers and named setting/food/nature noun categories with restricted head subtrees or head word allowlists.
2. Thematic visual labels: nature/place/food/phenomenon nouns as potential design themes for concrete artifact/object heads (e.g. "Dragon statues"). This is a proposed visual label genre, not a claim of attested collocation.
3. Fused-object concepts: concrete artifact/object noun modifiers applied to artifact/object heads (e.g. "Kettle bicycle"). Deliberate imaginative combinations, not ordinary prose, and possibly awkward or repetitive. The category is intentionally broad, but does not allow arbitrary parts of speech.

Modifier surfaces must be dictionary noun lemmas, while head labels can have singular or verified plural forms. Use primary WordNet noun sense, explicit categories and roots, pronunciation and frequency thresholds, prior exclusions and exact audit evidence; no missing roots are silently broadened. Per-list deterministic cap 6000, no new decoder primitive. Each group contributes the exact surface union, not a naive sum of pair counts. Preserve all old paths, including all longer accepted strings. Earlier rank orders are unchanged in their original versions.

The benchmark independently counts duplicates and accepted paths, tests containment and unchanged longer length classes, validates all four byte sizes with 32 and separately 8 checksum bits and compares the frozen quality proxy and fresh blind-review tasks. It additionally solves by integer binary search for the minimum two-word cardinality that achieves 288 or 264 cumulative bits through 24 words, holding other length counts fixed. This is a combinatorial target, not a linguistic feasibility or safety claim. No genuine secrets, new human ratings, security review, or automatic promotion. A result from the design-label genre cannot establish 24-word complete-sentence encoding.
