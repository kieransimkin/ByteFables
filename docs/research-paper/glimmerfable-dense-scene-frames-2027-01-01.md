# Denser scene-specific action frames — 1 January 2027

Parent [#307](https://github.com/kieransimkin/ByteFables/pull/307) merged at f488e4f9baac456340e5a5387bbf8906e8ede509. Its dedicated [compact-recovery qualification 53107067971](https://github.com/kieransimkin/ByteFables/actions/runs/53107067971) passed. General tests and several other workflows were running at inspection; archived results and individual coverage counts were not independently retrieved.

## Construction

Retain all ten currently inventoried characters, eight settings, openings, compact matched recovery and terminal resolutions, all previous ordinary action graphs and state gates. Add two scene-specific ordinary-action frames per setting: four verbs, sixteen objects, eight modifiers, four existing participants. Each frame contributes 256 three-word and 2,048 four-word clauses. The new verb sets are disjoint from all prior action verbs for each actor and each other, and object/modifier sets within each frame are disjoint. Reject collisions before compilation. The new frames are editorial proposals, not verified canon or individually reviewed grammatical/semantic combinations. All four participants in each scene share these additional frames; character-specific existing frames remain available. No new compiler limits or changes to prior identities.

Per scene, the original 400 triples, 3,200 quadruples and 384 six-word clauses become 912 triples, 7,296 quadruples and 384 six-word clauses. Total ordinary action cardinality increases from 3,984 to 8,592. The mandatory recovery/resolution remains unchanged.

## Exact capacity

Let D(0)=1, D(w<0)=0 and D(w)=912D(w−3)+7296D(w−4)+384D(w−6). At W≥15 the exact story count is 512 times the convolution sum of D(i)D(W−15−i) over i=0 through W−15, and zero otherwise. Independent integer recurrence predicts:

| Payload bytes | Compact recovery | Dense scene frames |
|---:|---:|---:|
| 32 | 102 | 94 |
| 33 | 105 | 96 |
| 256 | 664 | 600 |
| 264 | 684 | 619 |

The unchanged four-byte checksum is included. These are capacity predictions, not executed codec results or human memorability measurements.

## Qualification

Regression tests pin exact clause counts and schedules, preservation of narrative gates, witnesses for each frame/actor combination and fail-closed source collisions. The shared evaluator and 128 matched public witnesses check encode/decode. The independent Python auditor enumerates the 32 grammars, reconstructs the 18-state machine and exact capacity, checks actual dense-clause use and all existing narrative coverage. The producer reuses parent coverage through an explicitly lossy projection of each new ordinary action onto a known ordinary action with the same actor; the Python auditor reconstructs this projection independently and compares the projected expanded-parent digest. This projection is a coverage instrument only, not a reversible mapping or part of the codec. Human memorability, vocabulary quality, causal coherence and completeness of the wider canon remain unresolved. New hosted execution and figure rendering pending. No production promotion.

## Dated source register

1 January 2027: pinned repository parent, prior scene and role inventories, interaction and response frames, compact recovery implementation and workflow metadata; new editorial dense-scene inventory; exact integer recurrence derived here. No external source consulted or new literature claim. Existing manuscript reference [135], Riedl and Young (2010), Narrative Planning: Balancing Plot and Character, https://doi.org/10.1613/jair.2989, remains background only and was not re-reviewed. No human data or claim of novelty.
