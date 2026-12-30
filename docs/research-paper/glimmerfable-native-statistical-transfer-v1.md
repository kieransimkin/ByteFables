# GlimmerFable native statistical transfer — 30 December 2026

## Verified unified benchmark

Merged #226 at 28ab5c731f153ab93875825d87729f31c8cfe32b; all four workflows passed. Downloaded artifact 18268272734 from run 52813160344 and verified SHA-256 0f58a06bcde2263a37a8a19ad57ff6d83b147628897514d672e82229ad25c058. Unified report SHA-256 1fedc98a839124b993823d70f5461e8d8b74ef229f35561a3abf18963648d699. All eleven corpus arms and ten independent-candidate arms passed the recorded replay checks.

| Book | Global char-3 | Observed-context | Shuffled-context | Local-cache | Rolling-cache |
|---|---:|---:|---:|---:|---:|
| Dickens | 7.823989 | 7.820760 | 7.839968 | 7.795578 | 7.511971 |
| Doyle | 7.288253 | 7.300701 | 7.311562 | 7.288657 | 7.162938 |
| Wells | 8.125255 | 8.150502 | 8.167854 | 8.119361 | 7.994110 |

Word cross entropy in nats, on the same actual-word alphabet. Observed context improves over shuffled context but not consistently over global; rolling cache improves all three reused book results, not independent candidate predictions. Local cache is mixed. Timing remains shared-cache diagnostic only. No chosen winner or human outcome.

## Native candidate integration

This bounded retrospective screen connects the Python research ranker to the existing JavaScript functional genome compiler; it does not change native generation or decoding. Reuse the first locked seed 1296450817 from the published full-pool transfer, all 16 distinct qualified candidate IDs in lock order plus the reference. Take the first four previously assessed fixture indices for each of the two panels and each width (32/33 bytes, 256/264 bits). This yields 16 matched public fixtures, 272 observations including reference, and 10 independent-candidate statistical arms. Fixtures and genomes are not chosen using their measured quality; this fixed first-seed subset is not representative or independent of past work. Future prospective evaluation must use separate locks and fixtures.

Pin source report SHA-256 b35fb7439c7e9e511a3971f43b21a036d2b7122af9e687db3ae7cd3bdb9013a1, the report-bound proposal lock, canonical genome digest and first full-pool shard SHA-256 dc3ffdbaca8c48be03511450ec5c92a951b5adab639308add1e96e6bb15dd61f. Regenerate stories through compileGenome, require byte-exact decode, unchanged 23/24-word lengths and equality of each original story SHA-256; attach only the already recorded coherence, recall distinctiveness and semantic distinctiveness scores. These are existing proxy measurements, not recalculated human ratings. The Python reader verifies every row again against the pinned shard and checks full order, uniqueness, caps and proxy ranges. The four original corpus blobs and frozen typed export are validated through the existing loader.

All candidates are independently scored with empty caches. No rolling arm in this scope. Record per-story mean token log probability including EOS, token and rare counts and event-space labels. Compare each arm within the same public fixture: tied-rank Spearman correlation to each existing proxy, undefined for constant ranks, and descriptive top-scoring choice including reference, ties resolved by locked order. Report counts of defined correlations, top ties, reference retentions and matched deltas by panel and width. These are descriptive retrospective diagnostic choices, not deployed selection, genome evolution or promotion. Shared fixtures and related genomes are dependent; no population significance, inference of human recall, or selection of a universally strongest model. No absurdity metric exists in this attached ledger, so absurdity is explicitly unmeasured rather than fabricated. All original proxy definitions and previous sources remain unchanged.

CI checks synthetic tied ranks, reference retention, incomplete cohort rejection and pinned-receipt mismatch; runs native replay and the new scoring bridge. Only the aggregate and synthetic score/hash report is uploaded, not raw stories or corpus. New native benchmark results and tests pending. Figure R102 charts observed unified corpus results, not unmeasured candidate outcomes; rendering unverified. No new research algorithm, no new literature claim, no codec changes or model qualification.
