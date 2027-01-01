# Causal resource handoffs between episodes — 1 January 2027

Parent [#318](https://github.com/kieransimkin/ByteFables/pull/318) merged at 6c742d2b3db161735397872e04a7826ddb56da7c. Dedicated [two-location qualification 53113972585](https://github.com/kieransimkin/ByteFables/actions/runs/53113972585) passed. General Tests also passed. Previous archived outputs and individual witness measurements were not independently retrieved.

## Construction

This separate research arm adds an explicit resource dependency to each existing directed two-location journey. The same designated protagonist completes the first goal and acquires a specified resource in its resolution sentence; the travel sentence carries that resource to the destination; the second progress event must explicitly use that resource in a goal-contributing action. Missing or substituted acquisitions, travel or uses are rejected, as are foreign destinations and wrong progress actors. Subject focus resets at all existing boundaries. The destination entry and resolution, first progress choices and ordinary actions before progress in both legs remain unchanged. The second independent route language is replaced, not retained as an alternative within this arm. The prior two-location candidate remains available.

| From | To | Resource | Intended use |
|---|---|---|---|
| Kitchen disco | Snowy dance floor | Oil | Restore lighting |
| Snowy dance floor | Kitchen disco | Recipes | Prepare snacks |
| Drusillas Zoo | Pond | Pears | Attract missing ducks |
| Pond | Drusillas Zoo | Baskets | Transport fruit |
| Fish tank | Moon | Drums | Provide musical accompaniment |
| Moon | Fish tank | Fiddles | Play music |
| Farmyard | London Bridge | Ropes | Move building components |
| London Bridge | Farmyard | Bells | Call missing sheep |

These are invented fictional associations, not verified canon, real-world recommendations or validated causal plans. The dependency is structural: completing the second episode requires an explicitly acquired and carried resource. The resource is fixed per directed trip; the first goal need not logically cause acquisition in the wider fictional world, and ordinary actions are not subject to an inventory simulation. No claim of causal sufficiency, physical realism or human recall.

The source pack supplies four distinct two-word use actions and eight manner adverbs per direction, yielding 32 second progress choices. Each first resolution grows from three to seven words, travel from five to six, and the replacement second progress stays eight words. The grammar count becomes 120, with the same 114 states and existing 128 large-schema ceilings. No interpreter fuel, aggregate resource budgets or existing codec identities change.

## Exact capacity

The parent has 32 first progress choices per directed journey. The new resource-use event also has 32 choices, so the eight directed journeys still give 8192 combinations without optional ordinary actions. With U the parent's unbound ordinary-action sequence generating function, the new language is 8192 x^40 U² rather than 8192 x^35 U². Thus every exact word-length cardinality is shifted by five words, with no capacity loss after accounting for the shift.

| Payload bytes | Independent episodes | Resource handoffs |
|---:|---:|---:|
| 32 | 95 | 100 |
| 33 | 96 | 101 |
| 256 | 477 | 482 |
| 264 | 491 | 496 |

The 32-bit checksum is unchanged. These are calculated minimum schedules, not hosted qualification receipts. The five-word cost makes the narrative dependency explicit.

## Qualification

Four regression tests pin grammar counts, the exact cardinality shift, 512 route-family/use-action/manner combinations, required acquisition/transport/use, substitution and omission rejection, protagonist and context constraints, source guards and matched fixtures. A separate streaming Python audit reconstructs all 120 languages and the 114-state machine, checks exact capacities and literal-capacity bindings, independently parses the acquisition, transport and use events in each witness, and verifies resource coverage at each width. The shared evaluator and 128 public witnesses perform codec roundtrips. Hosted execution and rendering pending; the Python verifier audits the reported witness language and does not independently execute the decoder. No promotion, canon-completeness or human memorability claim.

## Dated source register

1 January 2027: pinned repository, existing journeys and episode inventories, parent workflow metadata, and earlier creative-source register [139–144] as background. No new external source consulted; resource associations and use actions are new editorial proposals. The capacity result is a direct derivation from the parent grammar and equal event counts. No new empirical or scientific-literature claim.
