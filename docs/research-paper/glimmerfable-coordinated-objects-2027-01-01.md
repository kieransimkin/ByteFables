# Shared-verb coordinated objects — 1 January 2027

Parent [#308](https://github.com/kieransimkin/ByteFables/pull/308) merged at e09ff92b6af5b2e9d011375342f64464dd69806a. Its dedicated [dense-scene qualification 53107421989](https://github.com/kieransimkin/ByteFables/actions/runs/53107421989) passed. General tests and lexical research were still running at initial inspection. Archived results and individual coverage outcomes were not independently retrieved.

## Construction

Retain the ten known character IDs, eight inventoried settings, all previous single-object, interaction and cause-response clauses, goal, matched recovery and resolution. Extend each base scene noun frame, each character-specific noun frame and both dense scene frames with a shared-verb coordinated construction: actor / verb / optional modifier / object / and / optional modifier / distinct object. Both objects belong to the original frame, their order matters and modifiers are independently optional. For example, "Ben mixed funky basslines and groovy rhythms." Each object is recoverable; one actor and verb are shared. This is within-sentence subject/predicate sharing, not persistent cross-sentence coreference. The shared predicate and two noun phrases remain explicitly visible; a conjunction can still have scope ambiguities in ordinary language outside this controlled grammar. No claim of naturalness or memorability improvement.

Replace direct object edges with paths accepting the original clause and optionally extending through "and" to a distinct second object. Modified first-object paths use the same suffix nodes. Preserve disjoint outgoing tokens, acyclicity and single-object acceptance. Only ordinary action transition budgets increase to seven words; the existing 32 sentence grammars, 18 story states, large-schema compiler limits and other transitions remain unchanged. No new vocabulary or external corpus. Frozen codec IDs are unchanged; a new candidate has its own identity and rank order.

## Exact capacity

The shared base scene frame and four role-specific frames each contribute a total of 896 ordered actor/verb/object-pair choices across their participants (4 actors × 4 verbs × 8 × 7). Each of two dense frames contributes 3,840 (4 × 4 × 16 × 15). Thus 9,472 unmodified coordinated clauses per scene. Independent optional modifiers yield 16 single-modified alternatives and 64 double-modified alternatives per pair. New counts by word length: 9,472 at five, 151,552 at six, 606,208 at seven, or 767,232 additional clauses per scene. Together with the parent, total ordinary action cardinality is 775,824.

Define D(0)=1, D(w<0)=0 and D(w)=912D(w−3)+7296D(w−4)+9472D(w−5)+151936D(w−6)+606208D(w−7). Six-word counts include the original 384 cause-response clauses. At W≥15, exact story cardinality is 512 times the convolution sum of D(i)D(W−15−i), i=0 through W−15; zero otherwise. Independent integer arithmetic predicts:

| Payload bytes | Dense parent | Coordinated |
|---:|---:|---:|
| 32 | 94 | 93 |
| 33 | 96 | 95 |
| 256 | 600 | 593 |
| 264 | 619 | 610 |

Four checksum bytes retained. The gain is modest at target widths despite the large additional sentence language, because the longest clauses also use more words. These are exact capacity predictions, not codec execution receipts.

## Qualification

Three tests cover per-length counts, prior language and narrative guards, coordinated modifier choices, distinct-object rejection, frame/actor witnesses and matched fixtures. The independent Python audit streams every accepted path, checks graph reachability, local outgoing-token disjointness and acyclicity, verifies membership against separately constructed prior clause sets or an independent noun-frame predicate and checks equality of counts by length. Inclusion plus equal finite cardinality proves language equality; streaming avoids storing millions of tuples. The shared evaluator and 128 matched public witnesses check codec recovery; the separate auditor checks witness structure and coordination coverage without independently running the decoder. Coverage projection retains the first object for parent reporting, with coordinated-clause usage tracked separately. The projection is deliberately lossy and never part of encoding/decoding. Hosted execution and figure rendering pending; complete canon, semantic appropriateness and human recall remain unmeasured. No promotion.

## Dated source register

1 January 2027: pinned parent repository, scene/role/dense frame inventories, counted-grammar compiler, previous protocol and workflow metadata. Exact combinatorial derivation and new grammar construction authored here. No external research source consulted or new literature claim; existing references remain in manuscript. No human data.
