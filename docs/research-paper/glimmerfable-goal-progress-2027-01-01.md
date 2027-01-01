# Mandatory goal-contributing progress — 1 January 2027

Parent [#304](https://github.com/kieransimkin/ByteFables/pull/304) merged at 263370b09a528fbf95a810dea1f38a50da2fd5f0; dedicated [goal-resolution qualification 53103610403](https://github.com/kieransimkin/ByteFables/actions/runs/53103610403) passed. Other workflows were not all completed at inspection; archived results were not independently retrieved.

## Construction

Retain the 24 goal, action and resolution grammars, the ten known characters and eight inventoried settings. Add one progress grammar per setting: "then", a participating actor, and one of four authored verb-object pairs relevant to the scene goal. Each story has exactly one progress action, at an arbitrary middle position. Before that action, resolution is unavailable; afterwards, the progress edge is unavailable and the matching terminal resolution is enabled. Ordinary scene actions may occur on either side. There are 16 progress options per setting, 128 across the inventory. Pond rain invocation is explicitly a fictional premise. These templates are proposed goal contributions, not established canon or independently verified causal sufficiency; incidental actions still need not contribute to the goal.

The finite automaton uses 18 states and 32 sentence resources. Increase only the large-schema state limit from 16 to 32, retaining previous ordinary/expanded limits and all existing resource, edge and story-count guards. Prior genome IDs and behavior unchanged.

## Exact capacity

Let D(0)=1, D(w<0)=0 and D(w)=400D(w−3)+3200D(w−4)+384D(w−6). The new exact story count is 128 times the convolution sum of D(i)D(W−12−i) for i=0 through W−12 (zero for W<12). Four words each for the goal, progress and resolution, with independent ordinary-action sequences on each side. Distinct progress marker and scene entries give unique paths, so no overcount. Independent integer DP predicts:

| Payload bytes | Parent | Progress arm |
|---:|---:|---:|
| 32 | 99 | 100 |
| 33 | 101 | 102 |
| 256 | 661 | 662 |
| 264 | 681 | 682 |

Four checksum bytes retained. The progress choice and position partly offset the cost of the new four-word clause.

## Qualification

Three regression tests pin exact counts, all 128 progress choices, progress at different positions, missing/duplicate/late and foreign progress rejection, large-only state bound and matched public fixtures. The construction evaluator and matched 128-fixture witness panel check recovery, progress identity and position; independent Python enumeration reconstructs all 32 grammars, the 18-state machine, exact counts, scene/actor/pair/linked-event and progress coverage. The audit checks witness texts rather than independently running the decoder. Source inventory incomplete; human recall unmeasured. New hosted execution and rendering pending; no frozen identity changes or promotion.

## Dated source register

1 January 2027: parent repository, pinned source files and hosted workflow metadata above; new editorial progress inventory; integer DP. Existing manuscript reference [135], Riedl and Young, Narrative Planning: Balancing Plot and Character (2010), https://doi.org/10.1613/jair.2989, remains the background distinction between actual causal planning and this narrower state-gated language; not re-reviewed this turn. No new external research claim, human data or novelty claim.
