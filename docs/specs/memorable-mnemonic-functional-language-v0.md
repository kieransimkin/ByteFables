# BFL/0: a pure functional language for mnemonic algorithm evolution

## Scope and safety

An algorithm genome is a versioned JSON abstract syntax tree, not a list of tuning parameters. BFL/0 is a first-order, monomorphic, purely functional language with immutable values, lexical binding, algebraic data types and unrestricted mutually recursive named functions. There are no loops with mutable variables, host-language evaluation, I/O, network, clock, randomness, filesystem access or user-defined native calls. It is Turing complete in its ideal unbounded semantics: represent the two unbounded natural-number counters of a Minsky register machine as function parameters, each instruction as a named function, increment by add, decrement via saturating sub, branch on zero with if, and jump with a recursive call. Arbitrary finite register-machine executions can be represented; the bounded research interpreter deliberately cannot run unbounded programs. Higher-order functions are not necessary for this expressiveness and are not implemented in BFL/0.

Public/synthetic research only. Never supply wallet entropy, keys or other secrets. Existing BFM0 and BFM1 mappings are unchanged. A candidate genome is not a stable user-facing codebook; its canonical SHA-256 digest identifies its exact source and embedded resources. The selected genome must be known to this experimental decoder; self-identification across an open-ended genome population is not solved.

## Formal representation

The top-level record has exactly schema = "BFL/0", resources, program. JSON uses integer numbers for structural fields; arbitrary natural literals are canonical decimal strings. Canonical serialization recursively orders object keys by ASCII/JS lexicographic order and preserves array order, no whitespace; strings follow JSON escaping. Hash canonical UTF-8 bytes with SHA-256. Arrays and ordered word lists are semantically significant.

Types: nat | bool | text | bytes | ["list", T] | ["option", T] | ["pair", T, U]. Text contains ASCII bytes 0..127. Bytes are represented internally by even-length lowercase hex; natural numbers are mathematical nonnegative integers. List, option and pair are immutable values; option is none or some(value). Functions have name, params (name/type pairs), returns, body. All signatures are collected before checking bodies, allowing mutual recursion. No implicit coercions.

Expression forms (object field names are normative; op is the tag):
- nat/bool/text/bytes: value (canonical decimal string, boolean, ASCII string or hex string).
- var: name. let: name, value, body. Evaluate value first, then body in the extended lexical environment.
- if: test, then, else. Test bool; branch types equal; evaluate only selected branch.
- call/prim: name, args. Evaluate arguments left to right; named function body in fresh parameter environment, or fixed pure primitive. Arity and argument types must match.
- nil/none: item (element type). cons: head, tail. some: value. pair: first, second. fst/snd: value. The constructors and projections have the usual algebraic types.
- matchOption: value, none, name, some. Evaluate option, select none or bind contained value in some branch; branch result types equal.
- matchList: value, empty, head, tail, nonempty. Evaluate list, select empty or bind first item and remaining list; branch result types equal.

See functional-ir.mjs SIGNATURES for the complete executable primitive type table. Arithmetic is exact; sub saturates at zero; division and modulus by zero are faults; pow2 returns 2^n. Slices are zero-based start plus length, clamped to sequence length. bytesNat is unsigned big-endian (empty is zero); natBytes returns none if integer exceeds requested width and otherwise left-pads. parseNat rejects noncanonical decimal syntax. ASCII conversion is exact; SHA-256 operates on bytes. genomeId returns the canonical genome digest as lowercase hex text. Language semantics do not expose interpreter accounting or cache state.

## Resources and algorithm families

Resources contain ordered sentence DAGs (id, graph) and story DFAs (id, states; initial index 0). Sentence graph semantics use counted-grammar.mjs: one token per edge, disjoint outgoing word sets, acyclic paths. Story states carry accept and ordered edges (grammar, to, maxWords); each references a sentence language and its allowed length bound. Distinct first-word sets at a state are a conservative sufficient disjointness check. Reject unreachable or nonproductive states. Story counts D(s,0)=1 for accepting states else 0; D(s,w)=sum C(row) D(to,w-row.words). Exclude the empty story. For a capacity limit L, choose smallest W with cumulative counts >= L. Rank total word length then transition order, sentence rank and suffix rank. storyCapacity, storyRank and storyUnrank expose that exact bounded language as pure primitives; rank/unrank return options. Resources are embedded in the genome, not external mutable word lists.

The language permits expressing alternative integer, mixed-radix, enumerative, fixed-point arithmetic/range, dictionary, recursive grammar, permutation, redundancy and framing algorithms in ordinary functions. Only the counted story primitive and general computational primitives are supplied in this version; no pretense that every conceivable algorithm has been implemented. The executable seed family constructs BFL programs for direct/reversed rank mapping, spread/reversed-spread mapping, multiple grammar filters, style DFA and checksum widths 1/2/4/8 bytes. Mapping and inverse are explicit ASTs. Frame integers use disjoint size bands for 32/33/256/264 bytes and SHA-256 truncated to the selected width, bound to genome ID. The inverse validates the mapped rank and checksum. Future seeds should encode BFM0/BFM1 exactly and implement phrase/range-code alternatives as BFL functions or versioned, specified primitives with independent proofs.

## Validation and evolutionary operations

The entrypoint contract is encode(bytes) -> option<text>, decode(text) -> option<bytes>. All four sizes required; unsupported lengths return none. Outputs must be canonical ASCII sentences. The validator rejects schema/type errors, ambiguous grammar/DFA, insufficient capacity, resource/domain faults, missing output, wrong bytes, observed collisions, nondeterminism, malformed-input acceptance, or accepted mutation outside the encoder image. Legitimate alternative valid mnemonics are not assumed impossible; mutation accepts are counted. It tests all sizes with zero, all-one, incremental and reproducible synthetic fixtures. It does not use the user's data. A finite test pass is status **tested**, never certified.

Turing completeness makes universal termination, semantic equivalence and inverse correctness undecidable in general. No automatic validator can reject every mathematically invalid arbitrary program. Promotion requires independently verified construction invariants or machine-checked proof for the restricted certified subset, independent implementations and security/human evaluation. Do not confuse tested roundtrips with proof of injectivity, checksum strength, entropy secrecy or memory quality.

Evaluation is deterministic with bounded fuel, depth, natural bit length, text/byte/list sizes, AST nodes, resource sizes and story budget. Resource compilation and exact-count host operations are bounded and metered; caching charges the same count work. These are logical resource bounds, not a hardened OS sandbox or a guarantee of real-time memory use; run hostile populations in isolated processes with wall-clock/RSS caps. CandidateFault codes are structured rejection reasons. No candidate supplies native code.

evolve-functional.mjs implements linked gene mutations (preserving paired construction), grammar word deletion/reordering, generic AST literal/operator mutation and subtree crossover. Every child goes through the compiler and validation before it can enter the population. The initial selection uses nondominated fronts of sampled 32-byte max words, mean characters and interpreter fuel; tie-breaking is deterministic. Run separately by mode; stylistic objectives, actual syllables, phonetic confusion, word frequency, human recall and checksum strength need richer evaluators. Linked mutations hold the 32-bit check fixed, but arbitrary AST mutation can change security properties; those candidates remain uncertified. Held-out fixtures use a different seed. With zero random samples the boundary fixtures necessarily coincide. This is a minimal evolutionary baseline, not a full NSGA-II implementation; no claim of improving the current mnemonic standard.

Run:
```sh
node experiments/mnemonic/evolve-functional-cli.mjs 3 6 12345 absurd > evolution.json
npm test
```
Reports retain exact finalist genomes, digest, operators, rejection counts, fitness and held-out results. Never auto-publish a candidate. Next: typed subtree-aware crossover with scope repair, grammar structure mutations, fixed-length and alternative framing seeds, formal proof combinators, adversarial test generation, independent decoder, and objective-specific semantic/human scoring.
