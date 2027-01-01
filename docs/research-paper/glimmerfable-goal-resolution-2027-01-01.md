# Scene-specific goal and resolution — 1 January 2027

Parent [#303](https://github.com/kieransimkin/ByteFables/pull/303) merged at 8bcc6d9f0691a31e3a309e25fef1e6298be3d7b4. All seven parent workflows completed successfully, including [cause-response qualification 53102507002](https://github.com/kieransimkin/ByteFables/actions/runs/53102507002). Archived artifact bytes and individual coverage outcomes were not retrieved independently.

## Construction and compatibility

Retain every scene-specific middle-action graph from the parent, with all ten known character IDs, eight settings and optional linked cause-response events. Replace the original four-word scene introduction with a fixed four-word scene-specific goal, then require the corresponding four-word resolution before accepting. The resolution starts with a token disjoint from every actor; each scene has only its own resolution edge, leading to a terminal state with no outgoing edges. A resolution for another scene, missing resolution or trailing action is rejected. The scene goal persists as the state identifier; the middle can still be unrelated to the goal. This is not causal world-state planning or validated canon. Zero middle actions are allowed in the abstract language at eight words but cannot occur at any supported payload schedule.

This arm uses 24 sentence grammars and ten story states. The existing large schema BFL/0-large previously admitted only 16 sentence grammars. Increase that ceiling to 32 for that schema only, retaining its existing aggregate token/JSON budgets, story count, state/edge bounds and all normal/expanded schema limits. The shared evaluator accepts an optional schema override; existing calls retain their original behavior and IDs. The open-research language qualifier needs no reference-language policy change; reference qualification retains its existing 16-grammar restriction. New research genome identity is expected to differ, as the source, grammar and schema differ.

## Independent exact prediction

Let D(0)=1, D(w<0)=0 and D(w)=400D(w−3)+3200D(w−4)+384D(w−6). There are eight fixed goal/ending pairs. Exact story cardinality is 8D(W−8) for W≥8; relative to parent, the count at W equals the parent count at W−4. With identical checksum framing and strictly increasing width schedules:

| Payload bytes | Parent | Goal-resolution prediction |
|---:|---:|---:|
| 32 | 95 | 99 |
| 33 | 97 | 101 |
| 256 | 657 | 661 |
| 264 | 677 | 681 |

Three regression tests cover identical action graphs, exact cardinality shift, all eight valid endings and 56 cross-scene rejection cases, absent/trailing resolution, old-schema resource rejection and large-schema upper bound, plus identical public fixtures. Dedicated workflow uses the existing construction evaluator and 128 matched public witnesses. Separate Python audit enumerates 24 languages, reconstructs the state machine, checks capacities and witness paths, and records resolutions and existing coverage. It does not independently execute the codec. No local or new hosted execution performed here; figure rendering pending. Full inventory, middle-action relevance and human memorability remain open; no frozen identity changes or promotion.

## Dated source register

1 January 2027: pinned repository source, parent PR/workflow metadata, newly authored goal/resolution inventory, exact integer recurrence. Search query: “Riedl Young narrative planning balancing plot character 2010 causal links goals intentions narrative planning JAIR”. Author-hosted extracts of Riedl, Mark Owen and Young, Robert Michael, Narrative Planning: Balancing Plot and Character, Journal of Artificial Intelligence Research 39 (2010), DOI 10.1613/jair.2989, https://faculty.cc.gatech.edu/~riedl/pubs/jair.pdf, existing reference [135]. Abstract and extracts, not full text, distinguish author-goal achievement from character intentions and causal progression. Duplicate abstract https://arxiv.org/abs/1401.3841 and ML Anthology metadata https://mlanthology.org/jair/2010/riedl2010jair-narrative/; UKY and SciSpace mirrors not independent evidence; 2004 AAMAS author-hosted excerpt a related lead not relied on. This finite-state goal pairing is not an implementation of IPOCL or evidence of causal progression. No new novelty claim or human data.
