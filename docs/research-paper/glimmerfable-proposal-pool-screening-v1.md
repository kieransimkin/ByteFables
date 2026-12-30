# GlimmerFable proposal-pool screening — 30 December 2026

## Verified preceding evidence

Merged #232 at 9691cb73ded3102fd2b044fc37218b7d56945e1d; its independent factorial audit was queued at initial inspection. Original #231 factorial run 52833613313 completed successfully during development. Downloaded artifact 18275821611, ZIP SHA-256 ef33f01d3387492a15cdae735fcad74abd67b0956112748d4f2629f5ceeead4b; report.json SHA-256 0d9571f50d44fcbcde00b69a9e2e07cde8fddc33456c84931c43072f7a015690. Read both locks and report. All 64 proposal opportunities recorded qualified; 12 distinct candidate genomes across seeds; seven of 16 final arm/seed choices moved from reference, but only two distinct nonreference final identities. Independent #232 audit not yet confirmed.

| Policy | Reference retentions / 2 | Mean target delta, 256 bits | Mean target delta, 264 bits |
|---|---:|---:|---:|
| Absurd strict worst | 2 | 0 | 0 |
| Absurd strict mean | 1 | -0.000703662 | +0.001605140 |
| Absurd bounded worst | 2 | 0 | 0 |
| Absurd bounded mean | 0 | -0.001826980 | +0.001747645 |
| Diligent strict worst | 2 | 0 | 0 |
| Diligent strict mean | 1 | +0.000052942 | +0.000499285 |
| Diligent bounded worst | 1 | -0.000349173 | -0.000140297 |
| Diligent bounded mean | 0 | -0.000296231 | +0.000358988 |

Mean-first moved six of eight choices versus one of eight worst-first. These counts share parents and selected identities, not independent trials. Bounded mean retained no reference in either goal, but its 256-bit target deltas were negative and 264-bit deltas positive. The result is mixed, not a winner or evidence of human recall.

Reinspected prior #229 artifact 18272676951 (ZIP digest a2d7a7892e6bf2163448a1196683ace8cc930abf03a7c7501eb0864989e31af8). Across the two seeds, the four proposal receipts per seed from the coherence arm (the same reference-parent receipts repeated across all three arms) contain eight batches of sixteen samples. Counting unique ordered (x,y) pairs within each batch gives 16,16,16,16,16,15,16,16 = 127 distinct within-batch sampled alternatives across 128 slots; only the original eight random choices were fully evaluated. This motivates using the existing sample pool rather than treating each random draw as a single candidate. It does not establish that unselected samples are qualified or high-quality.

## Declared new experiment

Two new seeds (0x4d464b01, 0x4d464b02), one existing sixteen-sample reciprocal exchange pool from the qualified frozen reference per seed. Reuse the existing random-exchange generator and candidateAt materializer; verify the original random index materializes the exact original candidate. No mutation of the historical operator or earlier protocols. Fixed reference-parent comparison, not multi-generation evolution. Four arms: random and development-screened for each of absurdity and diligence. Use identical bounded-mean policy from the factorial experiment, per-stratum coherence and target loss bounds 0.02 proxy units. Thresholds remain exploratory and not human validated; no selection of this policy as a winner.

Generate 104 new synthetic fixtures under BFL-glimmerfable-proposal-pool-screening/1. Check against all fixtures from the preceding two pilots, full-pool transfer and fixed synthetic boundaries, not every historical domain. For each seed, one gate split (two fixtures per width plus original boundaries), two development panels of four per width, two assessment panels of eight per width. All sixteen sample slots are materialized and duplicate genome IDs share one screen. Screening checks existing construction/capacity/checksum/word caps and exact byte recovery on public development fixtures, and records development scores or explicit rejection reason. This is a prequalification screen, not full qualification. No raw secrets, user data or holdout information used. Screened arms select the best eligible development candidate under the same reference-relative ordering; random arms retain the original random index irrespective of screen score. Each arm may submit at most one nonreference candidate to the full existing native qualification gate; same-ID gate results reused within seed. On screen rejection, gate rejection or no improvement, retain reference. No retry with the next candidate. Only successfully fully qualified and selected identities may reach assessment. No full-gate weakening, decoder change or deployment.

The full-gate budget is a matched cap, not equal actual calls or total compute: random selection needs only its own development score in isolation, screened selection examines up to 16 candidates, and the shared implementation performs the full pool once. Retain sample slots, distinct screen attempts, screen passes, distinct full-gate attempts, and logical full-gate attempts. Lock all samples, edits, development scores, shortlist decisions and final identities before assessment. Publish genome files only for the reference and full-gate-passing shortlists; all other sample identities/edits remain in lock. Assess selected final genomes on both holdout panels, both widths, all five prior proxies, exact story recovery and hashes. Report matched screened-minus-random deltas separately by seed, goal, panel and width, with same-identity comparisons retained. No unselected holdout outcome, population inference or human memorability claim.

Five synthetic tests, dedicated CI, and Figure R108. New screening results, tests and rendering pending. No frozen codec changes, model promotion or new qualification claim.
