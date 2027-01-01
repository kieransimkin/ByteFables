# Lexically grounded compact GlimmerFable evolution — 1 January 2027

## Observed previous qualification

Merged [#329](https://github.com/kieransimkin/ByteFables/pull/329), 8d495e85ecc5042d587de864dc483d4de21a18bc. All three inspected runs succeeded: [checksum matrix 53126036957](https://github.com/kieransimkin/ByteFables/actions/runs/53126036957), [density matrix 53126036690](https://github.com/kieransimkin/ByteFables/actions/runs/53126036690), and [Tests 53126036648](https://github.com/kieransimkin/ByteFables/actions/runs/53126036648). The logged JSON reports were inspected; archive bytes were not retrieved independently.

| Checksum | NubFable compact words (32/33 bytes) | Hybrid words (32/33 bytes) | Fully themed Structures (32/33 bytes) | Aligned independently sampled tags accepted (32/33 bytes; 512 each) |
|---:|---:|---:|---:|---:|
| 8 | 22/23 | 22/23 | 42/43 | 5/0 |
| 16 | 22/23 | 23/24 | 43/44 | 0/0 |
| 24 | 22/23 | 24/25 | 44/45 | 0/0 |
| 32 | 23/24 | 24/25 | 45/47 | 0/0 |

Each checksum width recovered all 256 matched compact flattened fixtures at each primary width. In these panels maximum grammatical parse count was one. No wrong payloads were accepted in the logged structured mutation panels. Finite zero counts do not establish safety; these panels did not meaningfully stress ambiguous parses. The 8-bit aligned tag matches demonstrate checksum collision risk, not a measure of human recall. No new checksum width promoted.

At 32 bits the 24/25-word hybrid observed only 1/1 named character and 2/3 explicit settings (32/33 bytes, 64 fixtures per width); it is inadequate as a full-universe model. Structures observed all ten known roles and eight setting cues at both widths but was too long.

## Grounded vocabulary and exact construction

Use frozen Compact23 as a dense lexical reservoir without modifying its identity. Derive noun surface candidates from eight setting-related categories using WordNet [8,9]. First listed noun sense is narrow, any matching noun sense broad. Explicit authored setting cues and world-subject seeds present in the frozen vocabulary remain in both. Record actual category roots and unresolved labels. This is lexical surface grounding, not sense disambiguation or canon. Broad policy especially risks polysemy. Use the existing checksum-pinned WordNet 3.0 and NLTK 3.9.2; the decoder embeds the resulting graph and needs neither WordNet nor network access.

Every story begins with setting cue + one of four personifying actions + one of the four permitted characters, e.g. "Zoo welcomed carlos." Exactly 128 choices (7 grammar-level bits), all ten roles and eight settings reachable in the opening language. Subsequent clauses are legal frozen two/three-word strings containing a selected setting-related noun surface. Tail vocabulary is globally pooled, not constrained to the opening setting. Personification, captions and independent clauses do not prove naturalness or connected narrative.

Filter the DAG by hit/no-hit and remaining length, intern equivalent suffix states, merge disjoint edges. Independently count anchored clauses as total paths minus paths avoiding every anchor; compare compiled counts. For A two-word and B three-word clauses, C(0)=1 and C(w)=A C(w-2)+B C(w-3); whole-story count is 128 C(W-3). Compare graph DP and literal-capacity schedules. Preserve distinct payload width schedules and frozen identities. Grammar-level reachability is not proof of coverage in the mapped payload interval.

## Bounded genetic search

Eight binary genes independently select narrow/broad policy per setting plus a three-valued clause width policy. Seeded crossover, single-bit mutation, population 12, eight rounds; cache all unique candidates. Preserve endpoints for every width policy. Nondominated objectives: minimize exact 32- and 33-byte word lengths, minimize broad groups (specificity proxy), maximize available widths (structure proxy). Inspired by Pareto evolutionary methods [68], not NSGA-II itself or a trained quality metric. Qualify strict/broad both-width controls and the best near-ceiling frontier member prioritising fewer broad groups; if no 30/31-word candidate, retain shortest as nonqualifying research. Record all candidate rows, history and frontier. No global optimum claim. Four-width CI uses 64+64 primary synthetic witnesses and boundary/smoke checks at all supported widths, exact certificate and path inspection for each unique finalist. Record actual coverage and failures. No automatic promotion. Punctuation-free recovery and human recall remain unqualified.

## Dated source register

2027-01-01. Pinned repository 8d495e85ecc5042d587de864dc483d4de21a18bc, existing source inventories, Compact23 genome/ID and lineage run 51981473040, prior creative-source register [139–144], parent workflow logs above. Existing scene-compact workflow WordNet 3.0 download: NLTK data commit 550b6625bcef1f2abff2ff770a5a0d272c9c6b2a, SHA-256 cbda5ea6eef7f36a97a43d4a75f85e07fccbb4f23657d27b4ccbc93e2646ab59, NLTK 3.9.2. New download pending hosted execution; original vocabulary attribution and lineage retained, not newly licensed/reviewed. Scoping queries: "Princeton WordNet 3.0 lexical database hyponymy noun semantic relations Fellbaum 1998" and "Deb Pratap Agarwal Meyarivan 2002 NSGA II multiobjective genetic algorithm DOI". Princeton WordNet homepage https://wordnet.princeton.edu/front (search extract, synsets and semantic links); https://wordnetcode.princeton.edu/5papers.pdf (search extract only, hyponymy, existing [8,9]). Deb et al. (2002), A fast and elitist multiobjective genetic algorithm: NSGA-II, IEEE Transactions on Evolutionary Computation 6(2), 182–197, DOI 10.1109/4235.996017; https://research.birmingham.ac.uk/en/publications/a-fast-and-elitist-multi-objective-genetic-algorithm-nsga-ii/ (metadata/abstract extract; nondominance motivation), existing [68]. Rank-limited search, not systematic review; mirrors not independent evidence. Existing references unchanged. New lexical counts, schedules, genetic results, hosted recovery and figure rendering pending. No human study, production or novelty claim.
