# External linguistic acceptability diagnostic — 30 December 2026

## Completed coherence-correction evidence

PR #240 merged at 24c70670340a7860aa3cdd4050e8540ec8df2117. Its story-decomposition and native score-stability workflows, and the original #239 stability workflow, were queued at initial inspection. The #238 coherence-offset workflow 52847209380 succeeded. Downloaded artifact 18280507424; independently verified ZIP SHA-256 37bfea9a6f6b66de0877d5f9545a7932f71003f26c4af984f51c2a2b2ebaa4da and coherence-offset.json SHA-256 d38af2fa0b12813e718e590604168986c543fbe51685d9e0b90edecbccd190a2.

| Arm | Original macro MAE | Original group ordering | Cyclic macro MAE | Cyclic group ordering |
|---|---:|---:|---:|---:|
| Frozen | .190488 | .840000 | .237826 | .869231 |
| Bias | .190490 | .840000 | .237849 | .869231 |
| Symmetric | .187186 | .880000 | .237650 | .876923 |
| Directional | .186630 | .920000 | .236627 | .897436 |

The cyclic median MAE remains .211538, better than every arm. Directional correction beats frozen error in eight of thirteen cyclic groups, but does not solve the absolute-error problem. On the highly absurd/high-coherence subset, original holdout MAE is .152071 frozen versus .142787 directional (three observations); cyclic observation-weighted MAE is .150446 frozen versus .149874 directional (22 repeated observations). Original directional reversals: 8 preferred original, 4 reverse, 2 ties; cyclic: 47 original, 15 reverse, 20 ties. These are related illustrative observations and unlabelled reversals, not human validation. Figure R116 records the measured cyclic comparison.

## Independent language material

The Corpus of Linguistic Acceptability (CoLA) contains expert acceptability judgments originating in linguistics publications [117]. It supplies an external diagnostic of English linguistic acceptability, not of story coherence in its broader sense, absurdity, diligence or memorability. It is not a newly collected human study. Use only the publicly labelled development subsets, retaining their original split terminology; neither split is a training source for ByteFables. The source repository distinguishes its code licence from the underlying corpus text, whose applicable copyright remains with original authors/publishers. Do not commit or redistribute the raw corpus, or claim it is licensed under the code licence. The workflow retrieves the public files for research evaluation and publishes only labels, source identifiers, row indices, hashes and scores. The applicable rights and research-use limits remain; no blanket permission claim.

Pinned upstream repository nyu-mll/CoLA-baselines, commit dd095d3646ed05a315280aaa8ed4ec84ba435b3e, paths acceptability_corpus/cola_public/raw/in_domain_dev.tsv and out_of_domain_dev.tsv. The respective Git blob SHA-1 identities are c416c553db72e0e117e887037802431a8886140e and 7772750a3b19bd9c97f35647d34b041b2b34b447, inspected at the pinned commit. Expected counts: in-domain 527 rows (365 acceptable, 162 unacceptable; 17 source codes); out-of-domain 516 rows (354 acceptable, 162 unacceptable; six source codes). Parse exact four-column records with byte-level Git blob verification, validate counts and source separation. The split names refer to CoLA's original corpus construction, not ByteFables training exposure.

## Fixed external evaluation

Fit the frozen quality model and three existing coherence corrections only on the original illustrative training partition, reusing the existing fitting procedure and defaults. Also fit the existing class-direction comparator on the same original training rows, with its preexisting high-coherence filter. Include the constant score as a chance-ranking control. No external corpus row enters model fitting or threshold selection. No new scorer or model family. Flag normalized exact matches against all 72 illustrative sentences and report both complete and overlap-excluded summaries; absence of such a match is not proof against all possible prior exposure.

Compute AUROC as fraction of positive-negative pairs correctly ordered, giving half credit for ties; higher is better. Report pooled per-split AUC, equally weighted mean of defined within-source AUC values, counts of defined sources, pair denominators, class score means, all per-source results and row-level score/hash records. AUC is undefined for a source with only one label. No claim of probability calibration, classification accuracy at a chosen threshold, independent sampling, or human-quality equivalence. The constant score should yield .5 for any defined AUC. Report every arm and both splits; do not select a winner or promote a scorer from this exploratory external diagnostic.

Three regression tests and a dedicated CI workflow are committed. Tests, upstream download in CI, external scores and figure rendering remain pending; no frozen codec or scorer changes.
