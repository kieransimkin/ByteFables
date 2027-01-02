# Source register — GlimmerFable held-out erasure results (2 January 2027)

**Study:** 2,048 deterministic held-out erasure trials across four checksum widths.  
**Report:** [Completed held-out erasure results](glimmerfable-heldout-erasure-results-2027-01-02.md)  
**Durable trial ledger:** Four per-width JSON files under `data/research/`, listed below.  
**Baseline frontier:** [Compact v1 frontier snapshot](../../data/research/glimmerfable-qualified-frontier-2027-01-01.json)  
**Aggregation code:** [GlimmerFable qualified frontier v2](../../experiments/mnemonic/glimmerfable-qualified-frontier.mjs)  
**Automated tests:** [Frontier and held-out panel tests](../../tests/glimmerfable-qualified-frontier.test.mjs)

## Provenance

| Evidence layer | Workflow run | Artifact | SHA-256 / identity |
|---|---:|---|---|
| Original grammar/witness source | 53150102812 | Four checksum-width grammar reports | Source report hashes are preserved in the v1 frontier provenance and each held-out per-width ledger |
| Prior qualified frontier v1 | 53157202576 | Artifact 18408398916, `glimmerfable-qualified-frontier` | ZIP SHA-256: `b9690d48174e2383f933ec4c584fc82cba32285ad8d8f927c893ac9d603a976c`; expanded JSON SHA-256: `7f73e4166cd6072edc3552d699f50978ab6f6032922fc310ea2b2efc41e49957`; committed compact JSON SHA-256: `dac0f4f89deb34b09d2ea4b1b1a7d498a4651de2dfe6b26c74e4ba88a495bb9a` |
| Held-out PR qualification | 53157815588 | PR #361 checks | PR head `a5331ff42d8b1acb4935abf2052af694699d1893` |
| Post-merge held-out qualification | 53158347785 | Four checksum-width artifacts | Commit `a9cacc158e5c481afc8f5347769a8002bbdd885b` |
| v2 frontier aggregation | 53239307230 | Artifact 18441907692, `glimmerfable-qualified-frontier-v2` | Generated JSON: 351,959 bytes; tests and digest checks passed |

### Post-merge held-out artifacts and durable files

| Checksum | Artifact ID | ZIP SHA-256 | Expanded report SHA-256 | Committed per-width JSON SHA-256 |
|---:|---:|---|---|---|
| 8-bit | 18408958066 | `5c89c8b5d74ec28c2d7cac9da96173f0c9947ef7269938b41da1c4087f2f1189` | `5eca2550d5c264f478d3448cd8a2db90e9e21cb6a6ee51a8738c95a0ab6b839f` | `a73b517d214fbd9f7ffa13218b866b728d2963b1fc0115309fb927b6c6ed23e3` |
| 16-bit | 18409905996 | `8d8ad59fb30ab5d9e10c47dc572c13a50270ab66769477123adefa96ac43ca89` | `adcc63d04d60b22a84b962b8176a3fb9ab2c08981cfef4414a0252af61f03b2c` | `9ad61ad1d0e8e44af8ee296d81ab48d9ff1612bb9a9a388f4e4f371774c6d790` |
| 24-bit | 18409057600 | `a064d2593f2c7ce6318b8162fc462a9723d27deffa388f6ce8fe130f49f04d33` | `c6a933306a8a412ce277ecd585425b5af07b47f9f0657e9647ee6e5120ed06de` | `30c9e0a4b5007a57654b7a806e5ee905ac7ff088cefe2df2a2231f37e1bc866c` |
| 32-bit | 18409566342 | `de4be0339fb6fc15c5a1f4fbfbd06bcca9f08127067ba31425f9f30a3623f4ec` | `f5c04eb9a7850a102773218ef3f6f391e07c3a294b55fa0e84f756c7c06a8f42` | `736b1b6c05c3bb278ec947c5193805db03011ef5bd667456bc5ecd421636d7c9` |

The independently completed PR-run artifacts used IDs 18409525904 (8-bit), 18409144056 (16-bit), 18410150127 (24-bit) and 18408373786 (32-bit). The post-merge run repeated the same deterministic panel.

### Durable data paths

- [8-bit held-out ledger](../../data/research/glimmerfable-heldout-erasure-8-2027-01-02.json)
- [16-bit held-out ledger](../../data/research/glimmerfable-heldout-erasure-16-2027-01-02.json)
- [24-bit held-out ledger](../../data/research/glimmerfable-heldout-erasure-24-2027-01-02.json)
- [32-bit held-out ledger](../../data/research/glimmerfable-heldout-erasure-32-2027-01-02.json)
- [Compact v1 qualified-frontier baseline](../../data/research/glimmerfable-qualified-frontier-2027-01-01.json)

## Durable ledger format

Each per-width file has schema `BFL-glimmerfable-heldout-erasure-width/1` and contains 512 trial rows grouped into four grammar arms. The row order is fixed: per arm, payload size 32 then 33 bytes; witness index 32–63; known-position then unknown-position.

Each trial row stores:
- candidate count or lower bound;
- exact/censored census flag;
- outcome code (0 = correct repair, 1 = payload ambiguous, 2 = budget-censored);
- canonical candidate-comparison count.

The enclosing per-width record preserves checksum width, source grammar run and report digest, candidate ceiling, witness indices, arm/policy/mode identity, genome ID and digest, word schedule, source artifact ID, artifact ZIP digest and expanded report digest.

Candidate count is exact when the census flag is true; otherwise it is the 100,001 lower bound. Examined candidates are derivable from those fields. The compact files do not include raw mnemonic sentence text or entropy payloads. Per-trial elapsed-time and cache diagnostics are deliberately omitted because they are runner-specific and are not used as qualification objectives. The source artifact ZIP and expanded report hashes remain pinned above.

The compact v1 frontier snapshot preserves the earlier 32-record aggregate and its five source-run/report digests. The v2 comparison therefore no longer depends on the original GitHub Actions artifacts remaining available. All five JSON inputs are SHA-256-pinned in the aggregator and verified by CI before the frontier is recomputed.

## Independent rerun check

The PR qualification run (53157815588) and post-merge push run (53158347785) matched for every one of the 2,048 trials on deterministic row outcomes, candidate census counts/exactness, examined-candidate counts, canonical candidate-comparison counts, witness digests, erased-input digests, deleted positions and first/second tail-word classification. Wall-clock timings and cache counters are not treated as deterministic or compared across runners.

## Interpretation safeguards

- The panel contains 512 trials per checksum width, not 2,048 independent samples from a population.
- Each width has four grammar arms, two payload sizes and matched known/unknown-position conditions.
- The candidate limit is 100,000. A 100,001 lower bound is censored; it is not a wrong repair and is not an exact count.
- Ambiguous outcomes and budget outcomes are separate. Neither is reported as a wrong payload.
- The 24-bit 512/512 result is finite synthetic evidence, not a universal guarantee. The 32-bit two-case budget result is not a failure classification.
- No human memorability, human recall, security or production-model qualification is established.
- The existing 32-bit production checksum decision, frozen codec/genome IDs, grammar and decoder are unchanged.
- The 21-word/22-word construction target remains open. The next experiments are a separately labelled search-ceiling sensitivity for the two censored 32-bit cases and continued word-count reduction under the existing lexical and full-cast qualification gates.

## External literature

No new external literature was consulted for this aggregation. This is a reproducibility and analysis pass over the project's own pinned synthetic experiments, not a new prior-art or novelty claim.
