# Development-score reuse in GlimmerFable screening — 30 December 2026

## Scope and status

PR #233 merged at 9a33fd093062315ce78b7ff335e8c6d0a024fd89. Its screening workflow 52835698145 and the #232 independent factorial audit workflow 52834443657 were queued at inspection. All four original #231 checks completed successfully; the previously reported factorial counts were rechecked from archive 18275821611 locally (ZIP SHA-256 ef33f01d3387492a15cdae735fcad74abd67b0956112748d4f2629f5ceeead4b; report SHA-256 0d9571f50d44fcbcde00b69a9e2e07cde8fddc33456c84931c43072f7a015690). No new native screening or audit outcomes are claimed.

This is a result-preserving engineering optimisation of the declared screening runner, not another search policy or a new scoring model. The original scientific report and lock schemas, seed domains, proposal budgets, objectives, thresholds, fixtures, full native qualification and assessment procedures are unchanged. The previous PR's experiment remains reproducible.

## Implementation

Compile each screened genome once per pair of development panels, rather than once per panel. For each individual public fixture, still encode with that genome, decode with that genome, require exact byte recovery and the existing width-specific word count. Only after those checks, look up the exact story text in a per-seed cache of the fixed, deterministic quality model's three development heads. A cache miss evaluates that same model; a hit reuses only the immutable coherent/absurd/diligent scores. Arithmetic and ordering of the per-width panel means remain unchanged. Invalid scores cannot enter the cache. The cache is bounded to 1024 entries by least-recently-used eviction, discarded between seeds, and never shared between models or used for full qualification or independent assessment. The cache's keys contain only public synthetic stories in memory; no raw stories are written to diagnostics. No cached encoder result, recovery result or construction certificate is substituted for a new check.

Once a seed's choices and lock have been written, retain only selected nonreference genomes for assessment; other screened genome objects become eligible for garbage collection. Preserve all required reference and fully qualified shortlist genome files and every lock's original score and edit evidence. The runtime's garbage-collection timing and actual peak memory are not claimed.

An additional development-compute.json artifact records the source report and lock hashes, attempted compiles/encodes/decodes, recovered stories, quality requests/evaluations/hits, evictions, cache entries and retained nonreference finalist count. These are development-only call counters (not wall-clock times or total full-gate cost). Actual native savings must be measured, rather than assumed.

## Local regression evidence

Node v22.16.0 executed all five tests successfully on exact files whose Git blob hashes were compared to the committed files:

- development-score-cache.mjs: f171ee7732c1ef2514cbb35930e658215a526f2c
- mnemonic-development-score-cache.test.mjs: e57f3fc44fa8e9494f054964a79d4972db5ca115

The test double intentionally repeats eight distinct public story strings across panels and two candidate evaluations. All 32 encodes and decodes are executed; 8 quality evaluations and 24 cache hits produce exactly the uncached means. This demonstrates the mechanism in a synthetic test, not a measured native 75% saving. Further tests reject failed recovery despite a warm cache, verify bounded eviction and model isolation, reject invalid quality values and invalid panel or story shape. The native screening CI reruns these tests and generates actual diagnostics. Full native replay, equality of the scientific reports against the prior screening run, end-to-end performance and manuscript figure rendering remain unverified. No codec change, human-memory claim, promotion, or new qualification.
