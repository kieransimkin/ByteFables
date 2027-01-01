# Alternative goal-contributing episode routes — 1 January 2027

Parent [#316](https://github.com/kieransimkin/ByteFables/pull/316) merged at a34e12aef6d5efe501527792df22c38c4099f9c5. Dedicated [catalogue episode qualification 53110954956](https://github.com/kieransimkin/ByteFables/actions/runs/53110954956) and [general Tests 53110955042](https://github.com/kieransimkin/ByteFables/actions/runs/53110955042) passed. Archived outputs and individual witness measurements were not independently retrieved.

## Construction

Add an editorial alternate route to each of the eight existing source-inspired goals, retaining the original progress language as the first route. Each family contains four distinct three-word preparatory steps and four distinct two-word goal-contributing actions. The mandatory progress sentence selects one actor, one family, one step and one action in that same family. Distinct complete steps and actions are required across families. No cross-family step/action combination is accepted. The opening and ending remain fixed for each setting; these are alternative routes to a shared goal, not independent goal or ending choices. All previous accepted stories remain representable, although the new genome can assign different ranks.

| Setting | Added route |
|---|---|
| Kitchen disco | Prepare and bake fresh snacks |
| Drusillas Zoo | Harvest fruit from an orchard |
| Fish tank | Play live percussion |
| Farmyard | Lure the missing sheep with food or sound |
| Snowy dance floor | Restore illumination with candlelight |
| Pond | Call the missing ducks with music |
| Moon | Construct musical instruments |
| London Bridge | Rebuild with decorated materials |

The alternatives are newly authored fiction, not events newly verified in songs. The original episode's source establishes the inspiration for its shared goal, not the factual occurrence of the alternate route. Goal-contributing order is structurally enforced within the progress event; actual causal sufficiency and the quality of the intervening actions are not established. The entire ordinary action language and 82-state/96-grammar machine remain unchanged. No multi-location journeys are implemented in this arm.

## Exact capacity

Per setting there are 2 × 4 actors × 4 steps × 4 actions = 128 mandatory eight-word progress choices, up from 64. The full language cardinality at every word length is exactly twice the parent, because every story has exactly one progress event and the other grammars and state transitions are identical. Using the parent's named-action polynomial N(x), E(x)=N(x)/4+N(x)/(4x), and marked-interaction polynomial I(x), the unbound and focused recurrences remain U=1+NF+IU and F=1+(N+E)F+IU. The full generating function becomes 1024 x^15 U^2. Independent integer calculation yields:

| Payload bytes | Catalogue episodes | Alternate routes |
|---:|---:|---:|
| 32 | 75 | 75 |
| 33 | 77 | 77 |
| 256 | 458 | 458 |
| 264 | 472 | 471 |

The cardinality gain is one bit of capacity at fixed word length, not one extra payload bit guaranteed at every chosen width. The 32-bit checksum and compiler limits remain unchanged. No frozen identity changes.

## Qualification

Three regression tests pin the unchanged machine and ordinary grammar language, exact doubled count, all 1,024 mandatory events, previous route retention, mixed-family rejection, missing/duplicate progress rejection, collision guards and fixture identity. Separate Python streaming audit reconstructs all 96 grammars and 82 states, computes exact capacities and literal bindings, checks the 128 public recovery witnesses and independently identifies the route and step/action indices. Width-level coverage records original/alternate counts and actual setting-route pairs; reachability in the language does not guarantee all pairs are sampled. Legacy setback/repair fields retain the prior indexed projection, not descriptions of the new route. Source URL remains the shared episode's inspiration; route ID identifies the new authored branch. The projection is only for coverage and is not a codec transform. New hosted execution and figure rendering pending; no human memorability or canon-completeness claim.

## Source register

1 January 2027: pinned parent repository, catalogue-episode source pack and prior source register [139–144], compiler and certificate implementation, and parent workflow metadata. No new external source was consulted or newly verified this turn; all alternate action combinations are editorial. The exact cardinality proof follows from the existing mandatory progress gate and equal-length disjoint route families. No new scientific literature or participant data.
