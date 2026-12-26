# Contextual compatibility learning for mnemonic research

PR #16 generated 320 policy-labelled target contrasts (216 train, 104 held-out by verb surface, 57 verbs), after action-conditioned valency filtering. Its real CI run 51907160062 passed all three profiles. Exact upper frame bounds including 32 checksum bits moved from 29 to 35 words for wide absurdity, 33 to 41 for familiar absurdity and 41 to 49 for wide diligence. All five targeted previously observed unsuitable examples were excluded. These are explicit policy improvements, not proof of English acceptability.

## Data and features

This revision trains a separate compatibility objective, not a replacement for the six quality heads. The source is the exact /1 valency pack plus its checked contrast JSONL. The Python preparer verifies source digest and declared actor/verb/target membership. Original pairs share the same actor and verb, and differ only in target. The preparer reassigns splits by SHA256 of the WordNet verb lemma (modulo five), not spelling, preventing inflection-family overlap. It adds reciprocal blocks: two different verbs in one actor group and two targets, each accepted by one action and excluded by the other. Both verb lemmas must be in the same split. Each block reverses which target is preferred. A model independent of the verb cannot get both strict preferences right. Duplicate pairs are removed, orientation is independently randomized with a fixed Python seed. No human ratings are introduced, and the policy may exclude valid English combinations. The target/actor role vocabularies include both splits without target labels; this is transductive lexical generalisation, not domain-independent testing.

Represent nouns and verbs separately by 64-dimensional signed int8 vectors generated with the existing deterministic IDF-weighted random-indexing projection. Use the first WordNet sense for the relevant part of speech, lexical class, hypernyms/instance hypernyms to depth five and matching lemma's verb frames. No action IDs, per-verb target sets, label counts, preference split or membership flags enter model features. The model knows only the union of role vocabularies for parsing. WordNet first senses remain imperfect. These are compact corpus-derived features, not contextual transformer embeddings. A future pinned pretrained transformer should be independently compared, not assumed superior.

## Model and evaluation

For actor vector a, verb vector v, target vector t, context c = concat(a,v), score

    f(c,t) = b^T t + sum_{h=1..r} (u_h^T c)(w_h^T t)

where r=8, b has 64 coefficients, u_h has 128 and w_h has 64, totaling 1,600 learned parameters. Fit by shared pairwise logistic loss on f(c,t_left)-f(c,t_right), with L2 regularisation, deterministic full-batch Adam (220 epochs, learning rate 0.025, L2 0.002, fixed seed). Fit only training rows with covered role vectors. Evaluate the identical held-out rows with target-only (64 parameters), verb-target (1,088), and actor-verb-target (1,600). Hyperparameters and primary architecture are fixed in advance, no holdout model selection. Report exact covered counts, strict pair accuracy (ties not successes), log loss, margin, and both-directions-correct rate on fully covered reciprocal blocks, separately for original and reciprocal pairs. This is an engineering evaluation of policy prediction, not a human acceptability benchmark.

Inference supports the studied three-to-five-word SVO constructions with optional subject/target adjectives. The role vocabulary resolves the optional adjective positions; ambiguous, unknown or unsupported forms abstain. Adjective identities are used only to parse, not scored by this model. Centre f(c,t) against the score of the mean vector over covered public targets in the same context, then apply sigmoid. This preserves pair rankings while defining a common relative reference, not calibrated probability of correctness. Whole-story score averages sentence values with abstentions contributing zero and multiplies by the existing story quality factor (repetition/fragments). Separately report coverage and unadjusted score. The new compatibility objective is opt-in, with an explicit frozen model required. It cannot override grammar, all-size recovery, canonicality or construction gates. The model and corpus evidence are bound into checkpoint modelDigest. Existing standard mappings are unchanged.

## Reproduce

```sh
python experiments/mnemonic/prepare_contextual_data.py --packs valency-packs.json --contrasts valency-contrasts.jsonl --dataset contextual-contrasts.json --vectors contextual-vectors.json
node experiments/mnemonic/train-contextual-reward.mjs contextual-contrasts.json contextual-vectors.json contextual-model.json
node experiments/mnemonic/run-evolution.mjs --checkpoint contextual-run.json --generations 1000 --workers 8 --mode absurd --objectives cool,coherent,familiarity,phonetic,compatibility --contextual-model contextual-model.json --corpus-packs valency-packs.json --lexical-evidence lexical-evidence.json --language-policy valency --require-construction
```

Use identical model, evidence and pack files on resume. The source workflow trains the models, uploads provenance, contrasts, vectors, weights and evaluation, then runs two matched eight-generation valency-only experiments with and without compatibility in selection. Both are cross-scored using the same frozen model. Additional synthetic 32-byte examples are roundtrip-checked and scored. An increase in the learned score is not an independent improvement in natural language; actual human contrastive and memory data are still required. All research is public/synthetic. No production security claims, no secret inputs or runtime model dependency.
