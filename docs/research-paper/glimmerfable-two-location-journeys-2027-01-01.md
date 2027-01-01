# Two-location journeys with a shared protagonist — 1 January 2027

Parent [#317](https://github.com/kieransimkin/ByteFables/pull/317) merged at 3ce59bed3309b048b72089500e8afb508744c3be. Dedicated [episode-routes qualification 53113374414](https://github.com/kieransimkin/ByteFables/actions/runs/53113374414) and [general Tests 53113374292](https://github.com/kieransimkin/ByteFables/actions/runs/53113374292) passed. Archived reports and individual witness measurements were not independently retrieved.

## Construction

Introduce a separate two-location research arm. Eight directed journeys form four bidirectional setting pairs. A designated protagonist belongs to both original scene rosters, completes both episodes' mandatory progress events and explicitly travels between them.

| Setting pair | Shared protagonist |
|---|---|
| Kitchen disco — snowy dance floor | Kandi Boom |
| Drusillas Zoo — pond | Carlos the Bat |
| Fish tank — moon | Wob Wob the Robot |
| Farmyard — London Bridge | Granny Boom |

Both legs begin with their existing four-word goal, allow an arbitrary sequence of the scene's previous ordinary actions and marked interactions, require an eight-word progress event from one of its two matched route families, then immediately resolve with the existing three-word ending. A fixed five-word travel sentence follows the first ending and leads to the designated second scene's opening. Subject focus is cleared before the second episode, and the new scene's own four-character roster applies. The same protagonist is required in both progress events; other actors may participate in ordinary actions, and all ten known characters remain available across the eight settings. No implicit continuation can cross the scene boundary. There are exactly two completed episodes and no third leg. The shared character and explicit journey establish continuity, but not an overarching causal dependency between the two goals.

This arm preserves ordinary action grammar resources but restricts them to the pre-progress phase of each leg, and restricts the progress actor to the shared protagonist. Consequently it is not a superset of the single-location parent, which remains available unchanged. Pair selection, travel wording and protagonist assignments are invented editorial devices, not confirmed canon, real-world geography or travel advice.

The machine uses 114 states (root, 80 pre-progress scene/focus/leg states, 32 boundary states, terminal) and 104 grammar resources. Increase only large-schema resource and state count ceilings from 96 to 128, leaving normal and expanded ceilings, JSON/token aggregate bounds, per-graph bounds, transition limits and interpreter fuel unchanged. Update prior upper-bound tests to 129. Literal-capacity spread mapping remains unchanged. Runtime fuel still needs hosted qualification.

## Exact capacity

For each directed journey there are 32 progress choices per leg (two routes, four preparatory steps, four actions and one fixed protagonist), hence 32² choices per journey. Every leg has 15 fixed words including its goal, progress and ending, and the travel sentence adds five words. The ordinary-action generating function U is the same unbound pre-progress function defined in the parent; named and focused ordinary-action cardinalities remain actor-balanced, with interactions clearing focus. The full journey language is therefore 8 × 32² × x^35 × U² = 8192 x^35 U². No stories exist below 35 words; exactly 8,192 exist at 35 words. Relative to the single-location parent's 1024 x^15 U², cardinality at W+20 words is exactly eight times the parent's cardinality at W. Independent integer coefficient recurrence predicts:

| Payload bytes | Single-location parent | Two-location journeys |
|---:|---:|---:|
| 32 | 75 | 95 |
| 33 | 77 | 96 |
| 256 | 458 | 477 |
| 264 | 471 | 491 |

Four checksum bytes are retained. This is an intentional narrative-complexity trade-off, not a compression improvement; human recall at these lengths is not established. New codec identity only.

## Qualification

Regression tests pin resource counts, exact minimum and schedule, unchanged ordinary grammar graphs, all eight directed journey pairs with both route families in each leg, shared protagonist binding, destination label binding, mandatory completion, refusal of a third leg and focus reset. Test fixtures remain matched with the prior arm. The independent Python auditor reconstructs all 104 sentence languages and the 114-state automaton, streams accepted paths, proves exact counts and literal-capacity binding, independently parses each witness against the reconstructed state machine and reports both completed episodes, directed journey, protagonist and observed cast/settings. The shared evaluator and 128 matched public witnesses perform codec recovery. Hosted execution, fuel behaviour and figure rendering pending; the verifier does not independently execute the decoder. No model selection, human study, canon-completeness or promotion claim.

## Dated source register

1 January 2027: pinned repository, existing scene/episode/route source inventories and official catalogue references [139–144] as prior provenance, exact compiler/certificate code and workflow metadata. No new external source consulted; new pairings and travel actions are editorial. No new scientific literature or human data. Exact count is a derivation from the existing action polynomials and bounded journey automaton.
