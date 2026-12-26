# Parallel evaluation and full-radix sentence blocks

Public/synthetic BFL research only. No secret material, production promotion or changes to existing BFM0/BFM1 codebooks.

## Parallel deterministic evolution

The coordinator proposes all children in deterministic PRNG order, builds their immutable candidate ASTs and records unique genome digests. Candidate validation (all four sizes and mandatory boundary/mutation checks), optional construction qualification and learned quality scoring are independent jobs. The same evaluator module serves both serial execution and persistent Node worker threads. The coordinator commits results in original proposal order, then updates the lineage archive and Pareto population. Worker completion order, worker count and measured elapsed time do not enter the fitness or PRNG. Founder initialization, checkpoint revalidation, mutation/building, selection and final held-out evaluation are still serial. The parallel worker pool is bounded to 1–32 threads, with a default per-job wall-clock timeout of 120 seconds and worker heap/stack limits. Worker threads are not an OS sandbox. Infrastructure failure aborts the generation; no partially evaluated state can be saved or used for selection. Resume from the last committed checkpoint. A worker timeout is not evidence of mathematical invalidity. Existing engine fingerprints intentionally reject older incompatible checkpoints; start a new experiment for this revision.

```sh
node experiments/mnemonic/run-evolution.mjs --checkpoint cool-run.json --generations 1000 --population 24 --workers 8 --objectives cool,coherent,vivid
node experiments/mnemonic/run-evolution.mjs --resume --checkpoint cool-run.json --generations 2000 --workers 4
node experiments/mnemonic/benchmark-parallel.mjs 4 3 8
```

Use --workers 1 for serial evaluation. Default is min(8, max(1, availableParallelism-1)). Worker count may change between resumes without changing the experiment configuration. Tests compare exact checkpoint and final report equality for serial evaluation, real workers and deliberately reversed completion order. The benchmark reports host-local timings and asserts identical state/report; actual speedup depends on CPU, memory, task size and worker overhead. No GPU acceleration is claimed.

## Full-radix positional sentence blocks

Six additional executable seeds, for absurd, diligent and mixed grammars with exactly four or five words per sentence. Unlike the power-of-two chunk family, a digit spans **all** sentences of the exact declared length. Let C=D(0,W) be the number of accepted one-sentence stories of exactly W words. C must be at least 2. For payload size n, T=2^(8(n+4)). Choose the smallest digit count L strictly greater than the preceding supported size's count with C^L >= T. Encode the payload and domain-bound SHA-256/32 checksum as unsigned big-endian frame integer x in [0,T). Express x as exactly L base-C digits, with leading zero digits preserved. Map each digit to the corresponding exact-length sentence. Split and join recursively using division/remainder by C^k, with balanced recursion and exponentiation by squaring implemented in the BFL AST. Decode sentence count to size, exact-rank each sentence, combine digits, recover the exact padded frame width, verify checksum and exact re-encoding. C is dynamically computed from the embedded grammar, while the distinct width schedule is stored in the program. Grammar mutation can invalidate that schedule and must be rejected by the construction verifier or experimental validation. Word count is fixed within each size, but this is not a side-channel-resistance proof. The repeated zero digit may produce repeated sentences; no claim of memory superiority. No neural arithmetic/range coding yet: this is exact positional radix conversion.

| Seed | Exact sentence radix | 32 B | 33 B | 256 B | 264 B |
|---|---:|---:|---:|---:|---:|
| absurd-radix-four | 119362112 | 44 | 48 | 312 | 320 |
| absurd-radix-five | 5134121608 | 45 | 50 | 325 | 335 |
| diligent-radix-four | 3790906 | 56 | 60 | 384 | 396 |
| diligent-radix-five | 77987784 | 55 | 60 | 400 | 410 |
| mixed-radix-four | 123153018 | 44 | 48 | 312 | 320 |
| mixed-radix-five | 5212109392 | 45 | 50 | 325 | 335 |

Counts include the 32-bit checksum and size identification by sentence count, no external header words. 72 boundary fixture roundtrips passed in a development harness using a substitute hash. Node CI tests the real SHA-256 path. All 39 founders have a recognised inverse construction.

## Construction qualification

The recogniser now identifies exact known founding program ASTs for global-band, fixed-length affine, power-of-two chunks and full-radix positional blocks. It recompiles actual candidate resources rather than trusting the seed name or lineage. Fixed-length programs require distinct word counts with adequate exact capacity and conservative arithmetic/text bounds. Chunked and radix programs must have a one-sentence-only automaton, adequate capacity and safe conservative output bounds. Full-radix schedules require distinct digit counts, C^L >= T and compatible size mapping. The inverse proof follows from the bijection between fixed-width radix digits and integers in [0,C^L), injective framing and exact sentence ranking. This is a mathematical construction recogniser, not a general proof checker, proof of interpreter fuel sufficiency, or production security qualification. Novel or modified program ASTs outside the recognised patterns remain unproved. All candidates still need sampled validation; no automatic promotion. No human recall data yet.

Next: extend the semantic reward model beyond surface features, evaluate larger reviewed grammars, support proof-carrying composition of novel reversible operations and explore frozen integer range coding independently.
