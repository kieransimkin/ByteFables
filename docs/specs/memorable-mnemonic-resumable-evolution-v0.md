# Resumable evolution and preference learning (BFL research)

This extends the existing 33 executable seed algorithms and six-axis quality model. All workloads use public/synthetic fixture data only; no real mnemonic entropy or secrets. No existing BFM0/BFM1/BFL program semantics or published codebook mappings are changed.

## Long-running deterministic search

```sh
node experiments/mnemonic/run-evolution.mjs --checkpoint cool-run.json --generations 1000 --population 24 --samples 2 --seed 12345 --objectives cool,coherent,vivid --every 5 --report cool-results.json
node experiments/mnemonic/run-evolution.mjs --resume --checkpoint cool-run.json --generations 2000 --report cool-results.json
```

Generations means the total target, not an additional count. Maximum 10,000 generations and 32 population members per run, plus at most two retained champions per founding family. The runner uses deterministic nondominated selection and crowding distance. A separate small per-family archive is updated from all tested candidates; archive representatives remain eligible for mating even if they fall outside the global population. This is a lineage-preservation heuristic, not proof of algorithmic novelty (a descendant may no longer implement its ancestral family). Final reports include both global Pareto finalists and held-out-tested lineage finalists. All candidates must pass the existing hard rejection gate before any learned fitness or archive entry.

The session checkpoint stores the exact PRNG state, generation, configuration, digest-only visited set, ancestry, active genomes and per-family archive. Recomputes validity and quality for every restored active candidate, checks source genome digests, and refuses a changed model or configuration. An envelope includes SHA-256 of the serialized state and a fingerprint of the experiment modules, pinned input manifests and Node/V8 version and architecture. This guards against accidental corruption or incompatible resumes, not malicious checkpoint authentication. JSON checkpoints are limited to 128 MiB and at most 700,000 unique visited digests. Atomic temporary-file write, file fsync and rename preserve the previous checkpoint on an interrupted write; filesystem crash durability is not guaranteed. Periodic writes at configured generation boundaries, plus explicit SIGINT/SIGTERM handling at boundaries. Hard termination can lose work since the last saved generation. New run refuses an existing path. Resume must be explicit, and custom label/preference inputs must be supplied again to reproduce the exact model. Changing objectives/model means a new experiment, not silently resuming with inconsistent fitness.

Search is still single-process and CPU-bound. Budget is in generations and candidates, not a promise about elapsed time. The interpreter uses bounded execution and exact integer operations; an OS sandbox for hostile untrusted genomes remains a separate requirement. The change to RNG uses full-output equal-width intervals with rejection of the incomplete interval, avoiding modulo selection using only the low bits of the LCG. Not a cryptographic RNG.

## Pairwise reward model

```sh
node experiments/mnemonic/train-preferences.mjs - pair-model.json
node experiments/mnemonic/preferences-cli.mjs generate cool-tasks.json cool 24 123
node experiments/mnemonic/preferences-cli.mjs label cool-tasks.json cool-votes.json reviewer1
node experiments/mnemonic/train-preferences.mjs cool-votes.json personal-model.json
node experiments/mnemonic/run-evolution.mjs --checkpoint personal-run.json --generations 1000 --objectives cool,coherent --preferences cool-votes.json
```

The first command fine-tunes on pairwise comparisons derived from the existing illustrative ordinal dataset; these are not independent human votes. The collector selects distinct sentences from valid founding algorithms using only synthetic fixtures. Training and held-out pools are disjoint by normalized sentence text, including existing labels/votes. Pairs are randomly oriented; approximately half use nearest-score cross-family candidates to seek potentially informative comparisons, the rest random. Raters see only the criterion and sentence A/B, not algorithm identity or scores; choose A, B, tie, skip or quit. The local CLI writes choices after each response and can resume a task file for the same rater pseudonym. It may generate fewer tasks if the unique pool is exhausted, and must report the actual count. It is not a formal blinded clinical or recall study. New rounds may be generated with a different seed and an existing vote file to avoid previously used sentences.

Preferences are explicit JSON records (group, split, criterion, left, right, choice, source). A text or group cannot appear on both train and held-out sides, including absolute training examples. Reversed duplicate comparisons from the same source are rejected, but votes from distinct raters can disagree. The trainer starts from the absolute six-head model, uses lexical/surface features and a pairwise logistic loss over score differences, with a quadratic anchor to the initial coefficients. Ties target 0.5. New word features are selected only from the training text. Fit independent criterion heads and leave unlabelled heads unchanged. Evaluate held-out decisive pair accuracy, log loss and Brier score before and after fine-tuning; absence of held-out labels is reported as null, not a successful evaluation. The derived train/holdout sets are 468/180 pair records across six criteria, not 648 independent observations: they are constructed from 52/20 illustrative source sentences. True human generalisation remains unestablished. Scores are relative quality proxies, not calibrated human preference probabilities or actual memory performance. Human feedback may improve the model, but it is never used to determine byte-level validity.

The next steps are independent human ratings and recall trials, a semantic embedding-based reward model, parallel worker evaluation, checkpoint migration as explicit new experiments, and additional coding families/proof rules. Never automatically publish a discovered genome or use an experimental mnemonic to protect real assets.
