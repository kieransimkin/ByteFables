# Persistent subject context across sentences — 1 January 2027

Parent [#309](https://github.com/kieransimkin/ByteFables/pull/309) merged at 03e11bb842e58c47f88f88183c297ce3167c9d8d. The dedicated [coordinated-object qualification 53107802697](https://github.com/kieransimkin/ByteFables/actions/runs/53107802697) and general Tests workflow 53107802555 passed. Prior archive contents were not independently retrieved.

## Construction

Retain all parent explicit sentences and narrative constraints, ten known characters and eight settings. Split each scene's ordinary actions into four named-subject grammars and four corresponding subject-elided grammars. Within either narrative phase (before or after recovery), an explicit ordinary-action subject establishes or switches focus; an elided action inherits exactly that subject. Entry and the mandatory compact recovery event reset focus to unbound; an elided action is unavailable until a subsequent named ordinary action. The matrix subject, rather than an object or embedded responder, controls the focus. For example, "Ben mixed basslines. Checked speakers." expands to "Ben mixed basslines. Ben checked speakers." Every elided sentence retains its predicate and arguments. This is a deterministic diary-style controlled language, not a claim that fragments are grammatical standalone prose, that human readers always track focus correctly, or that recall improves. All previous explicit paths remain representable. Expanded text can have multiple surface forms; the expansion is not itself an injective codec mapping. No new vocabulary or canon claim.

The machine has 82 states (entry, two phases × eight scenes × five focus values, terminal) and 88 sentence resources (24 fixed and 64 action grammars). Increase only the large-schema resource/state count ceilings from 32 to 96; existing ordinary/expanded limits, per-graph bounds, aggregate JSON/token budgets, transition limits and interpreter fuel remain unchanged. Update earlier upper-bound tests accordingly.

## Exact capacity

Define the named-action polynomial N(x)=912x³+7296x⁴+9472x⁵+151936x⁶+606208x⁷. All four actors in a scene have equal per-length counts; the focused implicit-action polynomial E(x)=N(x)/(4x). For action sequences with a known focus, F=1+(N+E)F, as any explicit or elided action leaves a focus. For unbound context U=1+NF, since an explicit action must precede elision. The full exact language generating function is 512x¹⁵U², with 15 words of fixed goal/recovery/ending overhead and 512 combinations of scene and recovery choices. The two phases independently restart with unbound focus. Integer recurrence predicts:

| Payload bytes | Parent | Persistent context |
|---:|---:|---:|
| 32 | 93 | 80 |
| 33 | 95 | 82 |
| 256 | 593 | 495 |
| 264 | 610 | 510 |

The same 32-bit checksum is included. Exact capacities are mathematical predictions, not completed hosted codec results.

## Fuel-aware spread mapping

Existing spread-mapping programs repeatedly invoke the story exact-capacity primitive, each call charging the full plan work even when cached. The larger machine risks exceeding the unchanged two-million-unit interpreter fuel budget. Introduce an optional literal-capacity table in the exact-length program builder: the four capacities are computed by the existing exact scheduler when building a new genome. The spread and inverse arithmetic remain identical, but use the table instead of repeated capacity primitives. The certificate recogniser extracts literal capacities, regenerates the entire AST and independently compares each literal with the compiled exact bound. A tampered value fails certification even if it still exceeds the framing target. Default builders produce the same ASTs as before; frozen identities are unchanged. Runtime fuel qualification is still required, since the mathematical certificate alone does not prove interpreter resource sufficiency.

## Qualification

Regression tests cover all scene/actor contexts, switching and reset, unbound rejection, preservation of explicit paths, predicted schedule, resource guard and literal-table tamper rejection, four-width public roundtrips and matched fixtures. The independent Python auditor reconstructs the 82-state machine, streams exact per-actor named/elided languages, verifies disjoint transition roots and counts, checks the four literal capacities against independent integer DP, expands witness text under an independently tracked context and checks expansion hashes and prior coverage. The shared qualifier and 128 matched public witnesses run codec recovery. No new local full-repository execution performed; hosted execution and figure rendering pending. Full universe inventory and human memorability remain unverified. No production promotion.

## Dated source register

1 January 2027: pinned parent repository, prior scene/role/dense inventories, counted-grammar and functional interpreter sources, exact-length founder and certificate sources, workflow metadata and independent integer recurrence. No new external research claim or human data. Existing manuscript references remain background and were not re-reviewed.
