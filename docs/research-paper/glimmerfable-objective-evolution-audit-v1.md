# Objective evolution: completed pilot and independent audit — 30 December 2026

Both #228 and #229 are merged; all nine PR workflows succeeded. Downloaded and verified the native quality-objective archive 18272094177 (SHA-256 2d2e4dbe1e3f3c63bd7634ac825c6f746a17f5cb613cdc98761ab7d683ff34a5; report SHA-256 14fc90004278addc581869153f886bb8127c57e814c96d9c07ce551c96ec3c81), and the objective evolution archive 18272676951 (SHA-256 a2d7a7892e6bf2163448a1196683ace8cc930abf03a7c7501eb0864989e31af8; report SHA-256 43ebf99d49e3b006fa465fe214c2a0284a90b9de79bc1110fe2faee31f201494).

## Retrospective native quality choices

Mean selected-minus-reference proxy deltas across the 16 previously assessed fixtures from #228 (all six policies retained in the report; no human data):

| Policy | Reference retentions | Absurd | Diligent | Coherence | Recall distinctiveness | Semantic distinctiveness |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Absurd | 0 | .012020 | .002593 | .010142 | .000113 | -.010211 |
| Absurd + coherence floor | 2 | .009787 | .002839 | .012261 | .000113 | -.009535 |
| Diligent | 1 | .008910 | .003889 | .010608 | -.013134 | -.005255 |
| Diligent + coherence floor | 2 | .008201 | .003593 | .012502 | -.005322 | -.005831 |
| Coherence | 0 | .006972 | .002756 | .014607 | -.007926 | -.003548 |
| Character trigram | 0 | .002708 | .000633 | .001182 | -.013134 | -.007641 |

These fixture-local choices do not define a single reversible genome. They are retrospective upper-bound-style diagnostics on the observed cohort, not deployment results. Coherence-preserving absurdity can increase the illustrative absurdity head without necessarily hurting the recall proxy; the semantic proxy still decreases on average. None of these results validates human memorability.

## Prospective evolution: reference retention

All 24 recorded proposal opportunities passed the existing construction and finite recovery/mutation gates. Because no arm moved away from its reference, common RNG streams produced the same four candidate identities per seed across all three arms. There were eight distinct candidates, not 24 independent successful candidates. None passed the four strict development coherence floors. All six final arm/seed choices retained the original reference. Assessment contained the same reference identity and identical recorded story scores across all three arms per seed; every holdout delta was exactly zero. This is reference retention, not an improvement or evidence that candidate holdout quality is poor: the eight unselected candidates were never assessed on those holdouts.

Independently checked both lock hashes, all nine canonical genome identities, regenerated development/gate/assessment fixture commitments, assessment identity equality and means from recorded rows. The committed standard-library auditor separately reconstructs selection from the stored development panels, verifies proposal RNG seeds and parent/slot coverage, checks recorded gate evidence and repeated-identity consistency, audits holdout arithmetic and exact artifact membership. It pins the completed report SHA-256. This is a stored-evidence audit, not native execution, construction-certificate regeneration, cryptographic proof of when locks were written, or regenerated proposal contents. A dedicated CI workflow runs the auditor and its three regression tests on the pinned artifact; those committed tests are pending.

## Retrospective constraint sensitivity

Use only the eight original reference-parent candidates and their stored development scores. Count candidates with worst coherence delta at least minus the indicated tolerance. Also count eligible candidates with strictly positive worst-stratum absurdity or diligence delta. All four development strata retained; no counterfactual evolution or unselected holdout inferred. The tolerance grid is exploratory, chosen after inspection, not a new selection rule.

| Allowed coherence loss | Eligible / 8 | Positive worst absurdity | Positive worst diligence |
| ---: | ---: | ---: | ---: |
| 0 | 0 | 0 | 0 |
| .0025 | 0 | 0 | 0 |
| .005 | 1 | 0 | 0 |
| .010 | 2 | 0 | 0 |
| .020 | 5 | 0 | 0 |
| .025 | 8 | 0 | 0 |

The least restrictive tested coherence floor admits every candidate, but none improves either target in every stratum. Relaxing coherence alone therefore cannot solve the stalled selection under the present positive worst-stratum target. Next prospective experiment should compare a predeclared bounded coherence tolerance and a mean-target improvement rule with explicit worst-stratum reporting against the original strict baseline, using fresh fixtures and separate locked assessment. Do not change historical results, tune on assessment, promote any genome, or remove native qualification gates. Figure R105 shows the observed retrospective sensitivity, not an estimate of future success.
