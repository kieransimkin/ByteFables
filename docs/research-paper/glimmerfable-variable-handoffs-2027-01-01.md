# Variable resource handoffs between episodes — 1 January 2027

Parent [#319](https://github.com/kieransimkin/ByteFables/pull/319) merged at 46b01ee019a1b6c55cf928576ba616ecc33bb0dc. Its [causal-handoff qualification 53114423178](https://github.com/kieransimkin/ByteFables/actions/runs/53114423178) and [general Tests 53114422808](https://github.com/kieransimkin/ByteFables/actions/runs/53114422808) completed successfully. Archived reports and individual measurements were not independently retrieved.

## Construction

Add a second resource for each existing directed trip, with four corresponding two-word use actions and the original eight manner adverbs. The original resource remains available. The first progress sentence selects the original resource with the word "then" or the alternate resource with "next". Both markers have the same length and distinct initial tokens, satisfying the compiler's conservative outgoing-language disjointness rule. Each branch retains both original route families and all 32 first progress choices. After the selected branch, only its matching acquisition, travel and use sentences are accepted. Selection persists through the destination entry; the same protagonist, resource and destination are required. The optional destination actions occur after the resource-use event, with focus reset, rather than before it as in the parent. This permits both branches to rejoin the same ordinary-action states after use, instead of duplicating the expensive action-state graph. The original fixed-resource candidate remains available; this arm is not a strict superset of its surface language. No inventory simulation of optional actions or human causal-interpretation claim.

| Directed trip | Original | Alternate |
|---|---|---|
| Kitchen disco → Snowy dance floor | Oil | Candles |
| Snowy dance floor → Kitchen disco | Recipes | Cookbooks |
| Drusillas Zoo → Pond | Pears | Mangoes |
| Pond → Drusillas Zoo | Baskets | Crates |
| Fish tank → Moon | Drums | Tambourines |
| Moon → Fish tank | Fiddles | Keyboards |
| Farmyard → London Bridge | Ropes | Pulleys |
| London Bridge → Farmyard | Bells | Whistles |

All associations and alternate actions are editorial fiction, not verified song events or real-world recommendations. The existing episode and source provenance are retained. No new source or canon-completeness claim.

The construction uses 152 sentence grammars and 146 story states, including 32 additional boundary states. Only the large-schema resource and state count ceilings are increased from 128 to 160, with previous upper-bound tests updated to 161. Normal and expanded schemas, aggregate resource and per-grammar guards, transition bounds, interpreter fuel and frozen codec identities are unchanged. Sharing the destination action states limits additional interpreter work; actual runtime fuel behaviour remains to be tested.

## Exact capacity

Each directed journey has two disjoint resource branches, with 32 first progress and 32 resource-use choices each. The fixed overhead remains 40 words. The named and focused ordinary-action polynomials remain unchanged and each leg has one unbound ordinary-action sequence, although the second sequence follows use in the new arm. For the parent's unbound action-sequence generating function U(x), the complete language is 16384 x^40 U(x)^2, exactly twice the parent cardinality at every word length. Independent integer coefficient arithmetic yields:

| Payload bytes | Fixed resource | Variable resource |
|---:|---:|---:|
| 32 | 100 | 99 |
| 33 | 101 | 101 |
| 256 | 482 | 482 |
| 264 | 496 | 496 |

The 32-bit checksum is unchanged. Capacity doubles (one additional bit at fixed length), but the discrete minimum schedule need not decrease by one word at each width. These are mathematical predictions, not execution receipts.

## Qualification

Four regression tests cover grammar counts, exact doubled cardinality, 1,024 combinations of directed trip, resource variant, route family, use action and manner (one representative first preparatory step and goal action per route family), rejection of branch mixing, missing events and unbound fragments, phase ordering, source guards and fixture identity. The independent streaming Python audit reconstructs the 152 grammars and 146-state machine, checks disjoint roots, exact languages, capacity literals and the resource selection of every reported witness. The shared evaluator and 128 matched public fixtures perform codec recovery; the independent auditor checks reported paths and source identity but does not separately execute the decoder. Width summaries record observed alternate-resource counts and the actual resources represented, not merely reachability. Hosted qualification, runtime fuel checks and figure rendering remain pending. No production selection or human memorability claim.

## Dated source register

1 January 2027: pinned repository, original handoff pack, journey and episode inventories, compiler limits, prior source register [139–144] as background, and parent workflow metadata. No new external source consulted. Alternate resource associations and actions are editorial; exact capacity is a direct mathematical extension of the parent. No new scientific literature or participant data.
