# GlimmerFable matched ranking ablation protocol (1 January 2027)

## Research question

Does adding the two described actor-triple insertion gains to the existing pair-capacity candidate score improve the bounded conflict-exchange search, compared with pair-only insertion ranking, when every other selection rule and acceptance guard is held fixed?

## Arms

- **Control — pair-only ranking:** calculate the exact sweep-start insertion gains for the two group-pair capacity measures using `PairMass`.
- **Treatment — four-dimensional ranking:** calculate the same two pair gains plus both described actor-triple gains using `ActorPairMass`.

Crucially, both arms use the same `ActorPairMass` instance for the initial portfolio candidate scoring and for every live acceptance check. The four-dimensional nondecreasing-capacity guard is therefore active in the control as well as the treatment. The control changes only the exchange candidate-ordering signal; it does not revert to the earlier pair-only acceptance guard. The same selected baseline, occupied-role requirements, lexical hard screen, protected alias handling, refill and final lexical recheck apply to both arms.

The candidate insertion score is the product of (gain+1) across the selected ranking dimensions. The existing per-blocker candidate cap (24), global candidate-check budget (200,000), full mass-evaluation budget (128), maximum sweeps (3), and substitution policy are unchanged. A fixed-set one-insertion score is only a ranking heuristic; the live four-dimensional recount remains authoritative.

## Matched inputs and qualification

The CI preparation job builds both palettes sequentially from the same checksum-verified evidence, broad-tail manifest, frozen genome, role-capacity policy, scene policy, opening genomes, WordNet release and owner-confirmed alias-pronunciation evidence. The control and treatment palettes record hashes for the shared evidence, manifest, frozen genome, role policy, scene policy and opening inputs. The qualification matrix runs both ranking arms under both exact and near-phone lexical policies. Each actor-adaptive compiler run evaluates the same cap/frequency settings (6 syllables / 250 centi-Zipf and 5 syllables / 253 centi-Zipf) and the same entropy-width qualification path.

The post-census summary refuses to compare runs unless input fingerprints, initial baseline vocabulary hashes, baseline role requirements, initial portfolio ordering, baseline pair and actor masses, portfolio candidate receipts, candidate cap, and search budgets agree. It also asserts that both arms use a four-dimensional live guard and that the recorded insertion-ranking dimensions are two for the control and four for the treatment.

## Measurements

Record, separately for exact and near-phone policies:

- candidate checks, full mass evaluations, rejected proposals, sweep exchanges, substitutions, truncation and budget exhaustion;
- palette build wall time and peak resident memory, plus full qualification resource use;
- baseline and selected palette sizes and stable vocabulary hashes;
- both pair masses and both actor-triple masses before and after selection;
- qualified word schedules at 256- and 264-bit payloads, vocabulary size and target status;
- any representation refusal or qualification failure.

The summary artifact includes machine-readable JSON and a Markdown comparison for the research record.

## Interpretation and limitations

This is a matched ablation of the exchange ranking signal, not of the live capacity guard or initial portfolio ordering. A lower rejection count or higher proxy mass is not by itself evidence of a shorter mnemonic schedule. Candidate-check and mass-evaluation counts are direct search-effort measures; wall-clock and memory measurements are environment-dependent. Pair and actor-triple masses are deterministic pre-grounding Cartesian proxies and do not establish contextual semantic quality, compiled phrase capacity, recall or human memorability. The experiment uses one pinned corpus/input snapshot and deterministic search settings; any result should be described as evidence for this bounded setting, not a universal optimum. No frozen codec/genome identifiers, checksum width, vocabulary rules or model-family names change. No new external literature was consulted for this engineering ablation.
