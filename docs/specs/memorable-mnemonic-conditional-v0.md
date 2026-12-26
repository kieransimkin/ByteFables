# Conditional semantic mnemonic grammar (BFM0 research)

This milestone restores the absurd, diligent and contrast profiles from the previous branch and adds three new, separately identified codebooks. All old BFM0 mappings remain unchanged. Public/synthetic research only: no live keys, no hosted scoring, no claim of independent security, language or memorability qualification.

## Counted deterministic acyclic grammar

A sentence is a path through a deterministic acyclic graph. Every edge consumes one lowercase ASCII word drawn from an ordered list; outgoing lists at each state MUST be disjoint. A state may accept the sentence and/or permit extensions. Empty sentences, ambiguous edges, cycles, dead states, unreachable states and sentences exceeding 64 words are rejected. Exact length counts use arbitrary-precision integers: F(s,0) is 1 for an accepting state and 0 otherwise; F(s,k)=sum over edges e of |words(e)| times F(target(e),k-1). This counts distinct surface forms (not derivations), since outgoing token sets are disjoint and the graph is deterministic. A row of length k has capacity F(start,k). Its rank order is edge order, then word order, then suffix rank. For each state and remaining length, the edge contributes |words(e)|*F(target,remaining-1) ranks; subtract blocks, divide by suffix count and recurse. The inverse finds the edge and exact token index and adds preceding block sizes. Reject if the suffix count is zero. Terminal acceptance is mandatory.

The existing story-level enumerator receives one row for each supported sentence length in ascending order. It uses the existing exact minimum maximum word-budget recurrence and frame mapping. No floating-point capacity, per-slot rounding or rejection of input entropy. This is a proof of reversibility and optimal maximum words *within each declared language*, not a claim about all English.

## New codebooks

- absurd-conditional-en-gb: personification, social actions and animate targets, reaction clauses, intentional absurdity with syntactically constrained word roles.
- diligent-conditional-en-gb: six domains (documents, technical equipment, laboratory, construction, logistics and safety); actors determine admissible verbs; verbs determine object classes and modifiers; optional manner and follow-up clauses.
- balanced-conditional-en-gb: union of the disjoint style paths. The style at each sentence is encoded, but proportions are NOT guaranteed; the denser sublanguage can dominate. A later story-level state machine should enforce contrast or a required style quota if wanted.

Actor membership in overlapping domains is assigned to the first declared group. This is a deterministic pilot policy, not a universal linguistic classification. Semantic constraints are hand-authored; some combinations are still awkward, and a follow-up clause does not guarantee real-world procedural order. Do not use the generated sentences as actual instructions. Word lists and graph order are fixed within each experimental ID. Future changes require new IDs.

## Offline vocabulary audit

Run `node experiments/mnemonic/audit-lexicons.mjs` for per-role coverage and source SHA-256, or `node experiments/mnemonic/audit-lexicons.mjs --jsonl > lexical-seeds.jsonl` for indexed public legacy entries plus new pilot seed words. Tags are explicit, manually curated starting labels, not AI predictions or independently audited truth. Unclassified means no matching label, NOT unsuitable. No external resources were downloaded or bundled. Use WordNet (https://wordnet.princeton.edu/ and https://wordnet.princeton.edu/license-and-commercial-use), VerbNet (https://verbs.colorado.edu/verbnet/), and CMUdict (https://www.speech.cs.cmu.edu/cgi-bin/cmudict) as optional offline annotation sources after checking version, licence and provenance; supplement North American pronunciations for en-GB. Human review and calibration are required before approving inferred labels. In later training, split by lemma/family and semantic class to avoid leakage; evaluate per-class precision and recall, exact capacity, quality and human ordered recall.

Current measured exact-match coverage of the existing British source lists:

| Role | Total | Pilot tagged | Unclassified |
|---|---:|---:|---:|
| nouns | 16396 | 28 | 16368 |
| adjectives | 10569 | 106 | 10463 |
| verbs | 3554 | 134 | 3420 |

Total unique role/surface seed annotations: 917 (including new forms and adverbs/gerunds outside the three legacy lists).

## Capacity and test results

256 synthetic frame integers per profile and size, including both boundaries; 3072 successful rank/unrank checks in development. These are not full checksum tests or human recall tests. Story words exclude the BFM0 header, checksum is 32 bits.

| Profile | Bytes | Maximum words | Sample mean |
|---|---:|---:|---:|
| absurd-conditional-en-gb | 32 | 41 | 40.84 |
| absurd-conditional-en-gb | 33 | 42 | 41.84 |
| absurd-conditional-en-gb | 256 | 290 | 288.88 |
| absurd-conditional-en-gb | 264 | 299 | 297.84 |
| diligent-conditional-en-gb | 32 | 51 | 50.79 |
| diligent-conditional-en-gb | 33 | 52 | 51.79 |
| diligent-conditional-en-gb | 256 | 360 | 358.57 |
| diligent-conditional-en-gb | 264 | 371 | 369.55 |
| balanced-conditional-en-gb | 32 | 41 | 40.84 |
| balanced-conditional-en-gb | 33 | 42 | 41.84 |
| balanced-conditional-en-gb | 256 | 290 | 288.86 |
| balanced-conditional-en-gb | 264 | 299 | 297.84 |

Existing test suite covers checksum and roundtrip for all supported packs. New tests exhaust tiny unequal-branch graphs, reject invalid automata and incompatible lexical combinations, check bounds, and ensure independent copies of source data. Run npm test and node experiments/mnemonic/benchmark.mjs. Next: expand labels using reproducible offline resource adapters, add a true multi-objective optimisation/search pipeline, then evaluate held-out synthetic input and exact delayed recall. Freeze no final codebook before independent qualification.
