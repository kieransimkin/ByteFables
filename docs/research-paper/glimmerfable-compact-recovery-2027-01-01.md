# Compact matched recovery and resolution — 1 January 2027

Parent [#306](https://github.com/kieransimkin/ByteFables/pull/306) merged at 46746574fe02a1238c561bcbc7362e20f193932b; dedicated [setback-recovery qualification 53104257214](https://github.com/kieransimkin/ByteFables/actions/runs/53104257214) passed. General tests were queued on inspection; archived report bytes and individual coverage counts were not independently retrieved.

## Construction

Preserve all ten currently inventoried characters, eight settings, ordinary action graphs, opening goals, mandatory progress gate and terminal resolution. Compress the ten-word recovery sentence into eight words by expressing the failed object once using a matched adjective, for example "Then ben repaired failed speakers and played music." Replace the fixed four-word ending with its three-word suffix, e.g. "The music played." Its position and scene binding already follow from the state machine. The adjective mapping is explicit, editorial and one-to-one over the actual scene-specific event choices. Each compact event expands back into precisely one prior obstacle/failure/repair/actor/progress event, and each short ending restores its prior ending. This is a surface-language bijection, not a promise of identical rank order, encoded output, genome identity, semantic equivalence outside the controlled language or human recall. All 512 prior linked-event choices remain represented.

Use a deterministic trie for the rewritten sentences, rejecting duplicate terminal paths, and retain the existing 32 resources, 18 states and large-schema guards without changing the compiler. Resolution root tokens remain disjoint from action roots within each scene. Other sentences are unchanged. No frozen codec identities are modified.

## Exact capacity

Each story contains exactly one rewritten recovery event and one rewritten ending; every other sentence is unchanged. For all nonnegative W, the compact story cardinality at W words equals the parent cardinality at W+3. This follows from the scene-local bijection and the fixed length difference, independent of the number of middle actions. Let D(0)=1, D(w<0)=0 and D(w)=400D(w−3)+3200D(w−4)+384D(w−6). For W≥15, exact compact cardinality is 512 times the convolution sum of D(i)D(W−15−i) over i=0 through W−15; zero otherwise. The independent exact schedule is:

| Payload bytes | Parent | Compact |
|---:|---:|---:|
| 32 | 105 | 102 |
| 33 | 108 | 105 |
| 256 | 667 | 664 |
| 264 | 687 | 684 |

Three words saved at every supported width, with the same four checksum bytes. No increase in language cardinality or claim of higher entropy capacity at the corresponding shifted length.

## Qualification

Three regression tests cover all 512 compact events with unique restoration, matched repairs, mandatory single recovery, matching terminal ending, unchanged action graphs, shifted cardinality and matched public fixtures. Independent Python enumeration verifies all 32 sentence languages and the 18-state machine, exact capacities and witness texts; it reconstructs the parent text independently and verifies its digest against the producer's expansion. The shared evaluator and 128 matched public-fixture witnesses perform codec encode/decode; the auditor does not independently execute the codec. New execution and rendering pending. Complete universe inventory, editorial language quality, causal sufficiency and human memorability remain unmeasured. No production promotion.

## Dated source register

1 January 2027: parent repository at pinned commit, source inventories, workflow metadata and new authored adjective mapping. Exact integer arithmetic and controlled-language bijection derived here. Existing manuscript reference [135], Riedl and Young (2010), Narrative Planning: Balancing Plot and Character, https://doi.org/10.1613/jair.2989, remains background only; not re-reviewed. No new external research claim or participant data.
