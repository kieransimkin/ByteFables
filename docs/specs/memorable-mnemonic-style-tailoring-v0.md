# Requirement-driven style selection

The 24-word full-checksum hybrid milestone is achieved, but the user's requirements differ. Keep two research codebooks, rather than a single weighted compromise:

- Compact: minimise exact 32-byte word ceiling (initial cap 24), then weighted coherence/familiarity/phonetic/vividness.
- Quirky: maximise weighted absurdity/vividness/coolness/coherence with familiarity/phonetic tie contributions, under an initial cap of 36; shorter is a tie-breaker.

Both retain 32 checksum bits and all four supported sizes. A separate JSON configuration can set weights, priority, 32-byte word cap, and pruning fractions. The default configuration is in style-tailoring.mjs. Search frozen scene and compound profiles and deterministic lexical vocabulary pruning proposals. No runtime model, random grammar selection, checksum downgrade or change to old registered maps. The search is not exhaustive over all grammars. Exact prefix bounds are computed independently before certificate verification; selection samples use a fixed seed separate from fresh holdout scoring and boundary-inclusive validation. Score all surviving candidate constructions; report all selection scores, rejected capacity proposals, selected certificate and language qualification. Export each selected genome and archive. Human memory and linguistic precision are unvalidated; existing illustrative sentence-local scores may be out of distribution.

```sh
node experiments/mnemonic/search-style-codecs.mjs tailored specialist-ensemble.json default compound-packs.json compound-evidence.json scene-packs.json scene-evidence.json
```

Replace default with a JSON array of track objects such as:

```json
[
  {"id":"compact","priority":"length","maxWords32":24,"weights":{"coherent":3,"familiarity":3,"phonetic":3,"vivid":1},"pruneFractions":[0,0.025,0.05,0.1,0.15]},
  {"id":"quirky","priority":"quality","maxWords32":36,"weights":{"absurd":3,"vivid":3,"cool":2,"coherent":2,"familiarity":1,"phonetic":1},"pruneFractions":[0,0.1,0.2,0.35]}
]
```

The cap refers to the certified 32-byte full-frame ceiling, not arbitrary payload sizes. Missing eligible candidates fail closed. Source language inclusion, full-checksum construction and recovery are checked for the final selection. Different weights define different scores, not a common numerical scale. No user secrets or human ratings.
