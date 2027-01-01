# Persistent object context and compact resource references — 1 January 2027

Parent [#320](https://github.com/kieransimkin/ByteFables/pull/320) merged at d3e40c4fbe152c96b35b70d7e691a9612dcb0ea5. Its [variable-handoff qualification 53114986578](https://github.com/kieransimkin/ByteFables/actions/runs/53114986578) and [general Tests 53114986524](https://github.com/kieransimkin/ByteFables/actions/runs/53114986524) passed. Archived report contents were not independently retrieved.

## Construction

Retain the 16 original/alternate resource branches, actor and destination bindings, acquisition sentence, first progress choices, ordinary-action grammars, ending and state topology. The resource branch establishes a persistent object context through travel, destination entry and use. Replace the six-word explicit travel event with a five-word subject-elided event, and the eight-word resource-use event with a six-word past-tense action with an instrumental prepositional phrase. At both positions, either the exact resource noun or its grammatical-number pronoun is available. Oil is mass singular ("it"); the other fifteen resource labels are plural ("them"). The travel subject is recovered from the immediately preceding named acquisition. Use retains the explicit actor, all four action choices and eight manner choices. A pinned one-to-one base-to-past verb map ensures no action collapse. Example:

- Acquisition: The sheep returned and granny collected ropes.
- Travel: Carried them to london bridge.
- Destination goal: London bridge needed rebuilding.
- Use: Granny carefully hoisted beams with them.

Explicit noun alternatives ("Carried ropes …", "… with ropes") have identical word lengths. The two choices are distinct encoded surface forms, not interchangeable decoding synonyms. Swapping a noun and pronoun in an encoded story generally changes the rank and may fail the checksum; do not normalize these away. Both references are interpreted under the selected resource branch. The ordinary subject focus resets remain unchanged; travel elision is a separate bounded subject rule, not an unrestricted focus extension. Object context is not carried into the shared ordinary-action phase.

The decoder's binding is unambiguous by construction, but human reference is not necessarily unambiguous, particularly when the destination goal or action object introduces another plural noun. The use construction has an explicit instrumental "with" phrase; competing referents and the diary-style travel fragment require human assessment. The compact model is a separate research arm rather than a strict superset of the parent's wording. No human memorability or linguistic-optimality claim. Resource associations remain editorial fiction, not verified canon or practical recommendations.

No new grammar or state count: 152 grammars and 146 states within the existing large-schema ceiling of 160. Aggregate budgets, interpreter fuel, checksum and frozen codec identities remain unchanged.

## Exact capacity

Each branch now has two five-word travel choices and 64 six-word use choices (four actions × eight manners × two references). Independent object choices multiply capacity by four while shortening the fixed overhead from 40 to 37 words. With the same unbound ordinary action-sequence generating function U(x), the new language is 65536 x^37 U(x)^2. At each word length W, its cardinality is four times the parent's cardinality at W+3, providing two additional bits at the shifted length. Independent integer coefficient recurrence yields:

| Payload bytes | Variable handoffs | Object context |
|---:|---:|---:|
| 32 | 99 | 96 |
| 33 | 101 | 98 |
| 256 | 482 | 479 |
| 264 | 496 | 492 |

The 32-bit checksum is unchanged. These are exact capacity predictions, not completed codec execution results.

## Qualification

Four regression tests pin the count shift, unchanged topology and other grammars, 4,096 combinations of direction, resource branch, first route family, use action, manner and both reference forms (one representative first step and goal action per family), projection of representative cases back to the parent's explicit semantic event records, rejection of wrong resource names/number agreement, omission of mandatory events, cross-branch acquisition and unbound fragments, context-map guards and matched public fixtures. The separate Python auditor reconstructs all 152 languages and 146 states, checks literal-capacity bindings, disjoint roots and witness paths, resolves reference number and action indices independently of the JavaScript producer and reports actual object-pronoun counts and stories using them. The shared evaluator and 128 public recovery witnesses perform codec roundtrips; the independent auditor does not execute the decoder. Hosted qualification and rendering pending. No production selection.

## Dated source register

1 January 2027: pinned parent repository, handoff and variable-resource inventories, compiler and certificate implementation, parent workflow metadata, and prior creative-source register [139–144] as background. No new external source consulted; past-tense and number forms are authored English morphology. The capacity derivation is mathematical, not a new empirical or scientific-literature claim. No new canon, participant data or human evidence.
