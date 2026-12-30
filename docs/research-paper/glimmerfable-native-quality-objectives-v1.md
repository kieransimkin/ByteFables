# Native GlimmerFable absurdity and diligence objectives — 30 December 2026

## Verified previous native integration

Merged #227 at fa2010bd4ac72c14145332bf8a93f49e10d372cc. The native statistical transfer workflow [52825731931](https://github.com/kieransimkin/ByteFables/actions/runs/52825731931) passed. Downloaded artifact 18272525347; verified ZIP SHA-256 aa61427c59250419f1f003672642d943fe2707ab51483ba06fcb27a3eb89dae6 and native-statistical-transfer.json SHA-256 1c3f63194d86d6eab837e1b299e499f45489562819f1ce8db8407706582b3047. All 272 native-story observations (16 candidates plus reference, 16 matched public fixtures), ten ranking arms and exact recovery/story commitments were present. Independently averaged the per-fixture correlations and selected-minus-reference proxy deltas. The coarse arm has 14 defined correlations per proxy; each actual-word arm has 16. Undefined values are not replaced by zero.

| Arm | Reference retentions /16 | Mean Spearman coherence | Mean Spearman recall proxy | Mean Spearman semantic proxy | Coherence delta | Recall proxy delta | Semantic proxy delta |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| coarse | 11 | 0.04585 | 0.10654 | -0.06671 | 0.001457 | -0.007813 | -0.003171 |
| char-1 | 2 | 0.19988 | -0.17212 | 0.08502 | -0.001594 | -0.013134 | -0.002144 |
| char-2 | 0 | 0.16441 | -0.17030 | 0.05744 | 0.000293 | -0.015738 | -0.002826 |
| char-3 | 0 | 0.15583 | -0.19302 | 0.01042 | 0.001182 | -0.013134 | -0.007641 |
| piece-0 | 2 | 0.19988 | -0.17212 | 0.08502 | -0.001594 | -0.013134 | -0.002144 |
| piece-64 | 1 | 0.19682 | -0.14930 | 0.05561 | -0.003238 | -0.010530 | 0.000350 |
| piece-128 | 0 | 0.16096 | -0.18693 | 0.03186 | -0.004316 | -0.015625 | -0.000592 |
| shuffled-context | 0 | 0.17751 | -0.19651 | 0.00337 | 0.001302 | -0.010530 | -0.007875 |
| observed-context | 0 | 0.15491 | -0.19679 | 0.01823 | 0.001196 | -0.013134 | -0.005143 |
| local-cache | 0 | 0.15238 | -0.23620 | 0.00674 | -0.002236 | -0.026155 | -0.007659 |

All ten arms have negative mean recall-distinctiveness proxy delta when using their per-fixture top choice instead of the reference. The magnitude ranges from approximately -0.007813 (coarse) to -0.026155 (local cache). Coherence and semantic effects are mixed and generally small on this finite sample. Figure R103 shows all ten recall deltas. These are not changes in human recall rates. This first-seed retrospective comparison is conditional on related genomes and shared previously assessed fixtures; no independent population inference, prospective optimisation or promotion. Perplexity is not a sufficient memory objective.

## Separate native quality objectives

The existing multi-head quality model already predicts absurd, diligent and coherent scores separately from illustrative assistant-authored ordinal labels, not independent human data. Reuse the existing frozen training label file (SHA-256 80a1fc51b252c3ff3ee3f104ab44418d3e1d4d3a2b76f92f2126dc8851daadd2) and default training method; no newly labelled data, retraining protocol changes, new scorer or new Fable family. The earlier human literature [6,7] motivates distinguishing contextual bizarreness and recall rather than equating surprise, nonsensicality or low fluency with memorability. Its results depend on the study context; they do not validate our model heads. No claim that high absurdity is intrinsically better or necessarily opposed to coherence.

Regenerate the exact prior stories through the native exporter, verifying byte recovery, 23/24-word limits, canonical genome and story digests. Train the same existing quality model, without semantic embeddings, as in the original full-pool assessment. Replay the coherence head to absolute tolerance 1e-12 against the pinned assessment before attaching absurd and diligent heads. Bind the new head rows to the pinned statistical report and original shard by genome, panel, width, fixture index and story hash. Preserve all ten prior statistical arm scores and three prior proxies, unchanged.

Compare six diagnostic choice rules on each complete matched fixture, including the reference:
- Maximise coherence, absurdity, or diligence individually.
- Maximise absurdity or diligence among candidates whose stored coherence proxy is at least the reference's coherence proxy for that same fixture. Reference remains eligible, so both rules are defined even if all alternatives regress.
- Maximise character-trigram mean word log probability as the statistical comparator.

Resolve ties by the original cohort order, with reference first. Report all five metric changes relative to reference, top-tie counts, eligible counts and reference retentions. Separately retain both complete nondominated identity sets for coherence versus absurdity and coherence versus diligence, including equal-score identities. Do not average unlike quality heads into a purported calibrated universal score. Report per-fixture Spearman rank correlations of all ten statistical arms with all five metrics, and coherence versus each newly replayed head; undefined correlations explicitly null. Report group means and defined counts for the statistical correlations, retaining both widths and both panels. The same story can be high on both coherence and absurdity. A coherence floor guarantees only non-regression of the stored proxy in this retrospective cohort, not actual semantic or grammatical validity.

These are per-fixture retrospective choices over already qualified public synthetic genomes, not a selector deployed on user data and not a new codec. Do not choose a model from these results or update existing locked study designs. A prospective genome-level selection experiment would need a separately declared proposal/selection lock and independent synthetic holdout fixtures; actual memorability and perceived absurdity need approved human evidence. Four synthetic regression tests and a dedicated CI job check floor/tie logic, Pareto identities, missing cohorts, undefined correlations, pinned report commitment and full-run replay. Only the scores and synthetic identities are uploaded, not story text. New head results, regression execution and figure rendering remain pending. See [dated source register](glimmerfable-native-quality-objectives-sources-2026-12-30.md).
