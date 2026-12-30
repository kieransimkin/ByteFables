# Frozen typed review export publication audit — 30 December 2026

Source: [workflow run 52682166891](https://github.com/kieransimkin/ByteFables/actions/runs/52682166891), artifact 18212298011, head 0b56909b6234d18c3c757bf75ad20e4b7171be33. The downloaded 5,037-byte ZIP SHA-256 was independently computed as 79dbfb08d7ac8e513ce81c033dc88ad6c2dbb7c450d17b595f8fbb407e7584f4, matching GitHub's artifact metadata. Its sole member typed-review-packets.json has SHA-256 88725721657d05383aafd8f56b02a8028f96542f4cc2ee8aa1f6a78c4b42e285. A separate local Python check of the actual downloaded export recomputed all 12 source, 12 rendering-set and 12 packet commitments, independently enumerated all legal plan combinations, checked the canonical rows and the blank review decisions, and found 114 distinct normalized texts and 114 distinct packet/plan keys covering 12 actions. No model calls or semantic approval occurred.

| Modal | Families | Renderings |
| --- | ---: | ---: |
| will | 3 | 36 |
| must | 3 | 24 |
| may | 3 | 36 |
| must not | 3 | 18 |
| Total | 12 | 114 |

Of these, 12 are canonical and 102 are noncanonical. All 114 review decisions remain blank. No source is admitted. These are structural observations on synthetic material, not semantic accuracy, rewrite model quality or independent review results.

The new independent standard-library auditor in experiments/mnemonic/audit-potbot-typed-review-export.py pins the exact v1 export bytes and recomputes its commitments, expected plan coverage and blank decisions. The workflow now regenerates and checks the original artifact, writes a machine-readable audit and a CSV review worksheet containing stable packet/plan identities, source, frame, rendering, and blank decision/reason/reviewer/evidence columns. Four new tests cover original export, byte drift, structural tampering and prefilled review/family tampering. The worksheet is a convenience representation, not an admission record. The JSON packet remains authoritative. Any subsequent worksheet import must bind every row to the original packet, retain rejects and uncertain judgments, and separately verify reviewer provenance before creating an upstream ReviewedRewriteSource. Do not enter real credentials or secrets. No reviewer has been assigned or authenticated by this work.

The source author informally observed that the negated exact-quantity clauses deserve particular scrutiny: “must not complete exactly 8” is not a blanket prohibition on completing any orders. Fronted temporal clauses may also invite different condition-scope readings. These are review prompts, not independent decisions or a measured error rate. The full-rendering gate remains unchanged. No new literature claims, models, codecs, or qualification. New CI, worksheet generation and SVG rendering remain pending at authoring.
