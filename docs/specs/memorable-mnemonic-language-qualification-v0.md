# Reference-language qualification and denser diligence

The BFL language remains purely functional and Turing-complete in its unbounded semantics. This introduces a configurable **research qualification policy**, not a restriction on the BFL language, nor changes to any existing decoder mapping. Public/synthetic data only.

## Exact finite-language inclusion

The default evolutionary policy is reference. Reference languages are five authored graphs: conditional absurdity, dense absurdity, conditional diligence, dense diligence, and cinematic imagery. Named absurd/diligent/imagery resources are checked against the corresponding reference family; unknown resource IDs are checked against their union. References are generated from immutable-in-version source lists; no runtime NLP model is used to decide graph containment. These are author-curated research hypotheses, not independent linguistic qualification.

Let G be the candidate deterministic acyclic word-labelled sentence graph, and R_1..R_m the reference graphs. Check L(G) subset of union L(R_i) by visiting product states (g, live reference states). For each candidate word transition, advance every still-live reference automaton on the same token; those without a transition drop out. A candidate accepting state is legal only if at least one remaining reference accepts the same prefix. Group words with identical candidate destination and identical reference-state tuple, and memoize successful product-state visits. Acyclicity gives termination; at most 50,000 product states and two million charged token/transition operations per check. Exceeding the budget rejects conservatively, not a proof of noncontainment. A failure on acceptance yields an actual counterexample path. For example, turning a subject-only prefix into an accepting state returns a fragment even if no fixture would generate it. Every path through each declared sentence resource is checked, including paths excluded by a particular story length cap; conservative by design.

The check proves membership in **declared reference languages**, not syntactic or semantic correctness in all of English. It does not establish human quality, general grammar validity, phonetic profile preservation, or stylistic ratios. The references themselves may contain awkward but structurally permitted combinations. For arbitrary BFL ASTs that synthesize output without a declared grammar, resource containment alone is insufficient. The validator separately checks every generated fixture story (and accepted altered story) against the reference union, including held-out fixtures and extra pilot examples. This is sampled output qualification, not universal correctness for arbitrary Turing-complete programs. Recognised grammar-based constructions derive outputs from the checked resources; they provide stronger evidence. Qualification is not proof of resource sufficiency or secret-backup security.

Use --language-policy open to investigate new constructions without the reference gate. Both modes still enforce the existing exact-byte recovery, canonical text, corruption and resource validation, and optional construction-verification requirement. The policy is in the checkpoint config. No automatic publication or approval.

## Grammar-aware genetic operators

In reference mode, the old unrestricted sentence graph mutation is replaced by safe language pruning (remove accepting status or branch, then remove unreachable/unproductive states) or exact union with a complete or vocabulary-pruned same-family reference language. Union is a deterministic product graph; it groups tokens by destination pair, supports overlapping prefixes without ambiguity, and preserves the exact set union rather than concatenating arbitrary edge lists. Its ordering can differ from the parent grammar. These are new experimental genome identities. Word deletion/reordering and full resource crossover remain available; all offspring are checked before scoring. A distinct story-automaton mutation changes story transitions, word caps or accepting states without altering individual sentence languages. It may violate capacity or story structure and is subject to the same rejection gate. A mutation may broaden a phonetic or alliterative constraint unless separately enforced; language policy alone does not assert those properties.

## Dense diligence vocabulary

Two new founding seeds (50 total) encode through three semantic domains: record handling, physical inspection, laboratory work. Subject sets are disjoint; each domain has explicit action and target sets. The flexible graph permits a subject modifier and/or target modifier. All paths contain a subject, action and target. New lists were authored and expanded with existing role-labelled nouns; no unreviewed corpus proposal is automatically promoted. Some broad action/object combinations may still be awkward. Counts:

| Domain | Subjects | Actions | Targets | Target modifiers |
|---|---:|---:|---:|---:|
| Records | 51 | 25 | 118 | 14 |
| Inspection | 59 | 20 | 190 | 10 |
| Laboratory | 23 | 20 | 49 | 8 |

18 shared subject modifiers; 397,190 distinct three-word sentences, 11,678,040 four-word sentences, 81,515,160 five-word sentences.

Development harness (substitute fixture hash for sampled roundtrips; actual SHA-256-backed CI tests separately):
| Seed | 32 B | 33 B | 256 B | 264 B |
|---|---:|---:|---:|---:|
| Previous diligent global spread | 51 | 52 | 360 | 371 |
| Dense diligent triples | 51 | 51 | 339 | 348 |
| Dense diligent flexible | 47 | 48 | 328 | 338 |
| Dense absurd flexible | 35 | 36 | 247 | 254 |

These are exact upper word bounds over each complete frame-integer interval, obtained by mapping its last integer through the known monotonic spread construction and counting cumulative rank capacity. Include 32-bit checksum space, so may overestimate the maximum over valid checksums alone. No external header words. All 50 founder resources qualified; 200 reference-preserving mutation trials; 112 sampled roundtrips across the four comparison seeds. The research benchmark independently reruns these checks with real SHA-256. This is not evidence that every accepted sentence is idiomatic or memorable.

Run:
```sh
node experiments/mnemonic/benchmark-language-policy.mjs
node experiments/mnemonic/run-evolution.mjs --checkpoint diligent-qualified.json --generations 1000 --mode diligent --objectives diligent,coherent --language-policy reference --require-construction
```

The existing matched semantic and surface pilots now use reference mode and verify extra example outputs against the references. Next: broaden and audit high-frequency vocabulary classes, evolve grammar through explicitly approved new reference constructions, add stronger valency and discourse constraints, and evaluate actual human recall. Current goals of 24 words and human-qualified secret backups remain unmet.
