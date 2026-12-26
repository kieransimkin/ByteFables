# Compact23 vs Control24 delayed-recall study: preregistration dossier (draft)

**Document status:** working draft only — not registered, not approved for human research, and not an instruction to recruit.  
**Version:** 0.1-draft, 26 December 2026  
**Protocol owner:** [name and role to be confirmed]  
**Host institution / sponsor:** [to be confirmed]  
**Ethics review body and reference:** [not yet identified / not approved]  
**Registration platform and timestamp:** [to be selected after protocol lock]

## 1. Research question

Among consenting adult volunteers, does the frozen 23-word Compact23 representation produce delayed exact ordered-word recall that is not worse than the frozen 24-word Control24 representation by more than a pre-specified practically acceptable margin?

This compares two frozen synthetic mnemonic codecs. It is not a test of actual secret storage, wallet recovery, cryptographic security, or the safety of using either format for real backups.

## 2. Study status and hard stop

No human observations have been collected, no participant packets have been distributed, and no recruitment has started. The 8×8 expanded design is a simulation-derived candidate only. This dossier is not a preregistration and must not be represented as ethics approval.

Do not recruit, allocate participants, or distribute packets until all blocking decisions in the machine-readable readiness manifest are resolved, the final participant information and consent materials are approved, the data-management arrangements are in place, and the protocol and analysis code have been independently reviewed and registered.

## 3. Candidate design (not yet locked)

| Element | Candidate |
|---|---:|
| Independent content cohorts | 48 |
| Participants per content cohort | 8 |
| Planned participants | 384 |
| Distinct synthetic stories per cohort | 8 |
| Stories studied by each participant | 8 |
| Compact23 / Control24 stories per participant | 4 / 4 |
| Study time per story | 120 seconds |
| Learning time per participant | 16 minutes, plus ratings/instructions |
| Delayed recall | 22–26 hours after learning |

Within each cohort, all eight participants encounter the same eight synthetic payloads, each exactly once per participant. Four participants receive each payload under Compact23 and four under Control24. Each participant receives four items per codec. The schedule balances codec at each presentation position and assigns each story-position cell once to each codec. Participants never study both encodings of the same payload.

The packet generator's slot order is deterministic for reproducibility; it is not the participant-allocation procedure. The new allocation utility assigns opaque 128-bit participant codes to slots using Node's cryptographic random-number generator and a Fisher–Yates shuffle. The researcher-only manifest records the allocation and digests; participant folders contain only their own learning/recall files and code. Allocation is local-only and must not be committed or uploaded.

The design is not fully blinded: the formats differ in length and may be recognisable. Participant-facing materials should use neutral format labels and must not overstate blinding. Whether outcome scoring and the statistician can be blinded to codec labels remains unresolved.

## 4. Hypotheses and non-inferiority margin

Let Δ denote the Compact23-minus-Control24 difference in the mean probability of exact ordered-word recall.

- Null hypothesis: Δ ≤ -M.
- Alternative hypothesis: Δ > -M.

The one-sided type-I error target is 0.05. Non-inferiority would be concluded only if the one-sided 95% lower confidence bound is strictly greater than -M.

**The margin M is not selected.** A 10-percentage-point margin appears in the existing planning simulations, but it is not justified by human data, participant input, an external benchmark, or a documented practical argument. It must not be treated as an agreed or acceptable loss. A statistician and relevant stakeholders must justify and approve the margin before registration. If no defensible margin can be agreed, do not run a confirmatory non-inferiority study.

## 5. Outcomes

### Primary outcome candidate

For each assigned story, exact ordered-word recall is binary: 1 when the response contains the expected words in the expected order under the frozen scoring normalisation; otherwise 0. The metric ignores case and punctuation but not word order or substitutions. A submitted empty string is an attempted failure (0); a null response is missing.

The participant-level codec score is the mean of observed story outcomes for that codec. The participant contrast is Compact23 minus Control24. The content cohort, not the individual story response, is the independent inferential unit.

### Secondary outcomes

Report separately, without substituting them for the primary endpoint:

- exact canonical text;
- strict byte recovery;
- normalized words-only byte recovery;
- word-level edit distance / error rate;
- wrong-payload acceptance;
- coherence, familiarity and vividness ratings (0–4);
- response completion, timing, adherence and missingness by codec.

Successful recall or byte recovery in this experiment is not a cryptographic security proof.

## 6. Estimand and analysis population — blocking decision

The expanded design document currently defines an eligible, available-item paired analysis: include participants whose recall is within 22–26 hours and who report following the protocol, provided they have at least one observed item under each codec. Compute each participant's observed-item mean under each codec, form the paired difference, average participant differences within each content cohort, then calculate the across-cohort mean and one-sided 95% Student-t lower bound.

The missing-data tipping-point command has a different target: it includes every planned slot, including non-submitted and protocol-ineligible participants, and treats all their unobserved items as missing for pattern-mixture imputation. That is an all-assigned sensitivity estimand, not the same eligible-population primary estimand. The complete-case analysis (all eight items observed) is a further comparator.

Before preregistration, the statistician must approve the primary estimand, the handling of non-submission and ineligibility, and the relationship between the primary and all-assigned sensitivity analyses. The code, protocol and manuscript must agree. Do not report the all-assigned tipping-point result as if it were the primary eligible-population analysis.

### Missing-data rules

- An explicitly submitted empty response is an observed failure, not missing.
- A null response is a skipped item and is missing.
- No submitted recall packet is missing for all assigned items.
- Recall outside the 22–26-hour window or self-reported protocol non-adherence makes a participant ineligible under the current scorer; the final estimand must decide whether such participants are excluded from the primary analysis and included only in sensitivity analyses.
- Report planned, submitted, eligible, complete-case and available-item denominators by cohort and codec.
- The pattern-mixture model's common and differential shifts are sensitivity assumptions, not estimates of the true missing outcomes. Report the full grid, not only a favourable cell.
- The current worst-case bound is a simulation comparator; a validated participant-data implementation and interpretation must be included before it is used in a registered analysis.

## 7. Candidate sample-size rationale (simulation only)

The 8-story-bank / 8-stories-per-participant design estimated 83.7% available-item power at 48 cohorts (384 participants) under a true Compact23 difference of -5 percentage points, a 10-point margin, baseline Control24 recall of 0.60, and the variance/missingness assumptions documented in the expanded-design specification. This estimate used 1,500 Monte Carlo replications; its approximate Monte Carlo standard error is about one percentage point. The 16-story bank / 8-per-person design was similar (82.5%), so the smaller 8-story bank is only a pragmatic candidate, not a proven optimum.

A separate 2,000-replication / 30-imputation calibration of the all-assigned pattern-mixture sensitivity estimator was run at 48 cohorts (384 planned participants), using the same 10-point margin scenario. At the boundary, false non-inferiority declaration rates were 3.70% under MCAR and 3.15% under codec-dependent MAR, with one-sided lower-bound coverage of 96.30% and 96.85%. At an interior -5-point difference, declaration rates were 74.8% and 70.2%, respectively. These results indicate mildly conservative inference in the tested MAR scenarios, but the power values belong to the all-assigned sensitivity estimator and are not interchangeable with the 83.7% available-item primary-estimator candidate.

Under differential outcome-dependent missingness, the zero-shift MAR reference falsely declared non-inferiority in 96.8% of trials at the -10-point boundary and had only 3.2% lower-bound coverage. With simulator-known oracle shifts, the false declaration rate was 2.0% and coverage 98.0%. The oracle shifts are not observable in real data. The result demonstrates that a passing MAR reference cannot be used alone: the full pre-specified common/differential sensitivity grid and its tipping intervals must be reported. The grid is a sensitivity analysis, not a way to infer the true missingness mechanism.

The earlier missingness stress test estimated a 4.9% non-inferiority pass rate at the 10-point boundary under 2% MCAR, but 7.2% when an incorrect latent response had an additional 25-percentage-point chance of being missing. Those results used 1,000 replications and showed that the available-item estimator can be optimistic under outcome-dependent missingness. The new calibration uses a different all-assigned estimator and must not be conflated with that primary-estimator analysis.

All these results are conditional synthetic simulations, not observed human variance, final power evidence, or a justification for the margin. The 384-participant design remains a candidate only. Before lock, rerun design simulations using the selected margin and final estimand, validate the primary and sensitivity estimators under MCAR, codec-dependent missingness, outcome-dependent missingness, differential attrition and plausible model departures, and obtain independent statistical review. No recruitment is authorised by these results.

## 8. Participants, recruitment and eligibility — unresolved

The earlier feasibility protocol assumes adult volunteers. The confirmatory study must specify and approve age threshold and verification, language/reading proficiency, inclusion and exclusion criteria, accessibility, recruitment channels, target population, compensation, consent recording, and how late, incomplete, duplicate or withdrawn participation is handled.

Do not collect real mnemonic phrases, wallet material, passwords, private keys, or genuine secrets. Ask participants not to enter names, contact details, or other personal information in free-text recall.

## 9. Procedure candidate

1. Obtain ethics/governance approval and informed consent before any study activity.
2. Prepare the frozen 8×8 study key from the reviewed codec input. Verify and record its SHA-256 digest and source revision.
3. Generate participant allocation locally using the allocation utility. Give each consenting participant only the folder corresponding to their opaque participant code. Keep the allocation manifest and study key in restricted researcher-only storage.
4. In a consistent, quiet setting, participants study eight numbered synthetic stories in assigned order for 120 seconds each. After each story, rate coherence, familiarity and vividness from 0 to 4, or leave a rating blank. Do not copy, photograph, save, rehearse, or revisit stories after learning.
5. Record the end of learning in UTC. At 22–26 hours, participants enter each remembered story in its original item order without the source text or decoder. Use an empty string if no words are recalled; use null only when skipping an item. Record recall start/end UTC and self-reported protocol adherence.
6. Score with the frozen codec and scorer version. Keep raw response files separate from the de-identified scored summary. Analyse only after the registered rules and exclusions have been applied.

Recall-session duration, rating burden, permitted device types, environmental controls, and whether participants may complete the two sessions remotely remain to be specified.

## 10. Randomization, allocation concealment and blinding

Use the cryptographic allocation utility to assign generated 128-bit participant codes to all planned slot IDs with a Fisher–Yates shuffle driven by crypto.randomInt. Record the allocation manifest, study-key digest, timestamp, and allocation digest in restricted storage. Do not regenerate or reshuffle after allocation begins. The utility does not recruit participants, verify consent, contact volunteers, or distribute files.

The allocation manifest is researcher-only. Participant folders contain one participant's learning file, recall file, and code. The participant sees no explicit codec field or payload identifier; however, word count and style may reveal the condition. Full participant blinding is therefore not claimed. Whether analysts can receive A/B-masked outcomes until the analysis code is locked is unresolved.

## 11. Statistical analysis plan — draft

- Use the frozen scoring normalisation and preserve the empty-versus-null distinction.
- Report item-level outcomes descriptively by codec, position, story, cohort and missingness status.
- Use the registered participant-paired contrast and content-cohort aggregation for the primary analysis, once the estimand is resolved.
- Report the one-sided 95% lower confidence bound and compare it with the preselected margin. Do not substitute a two-sided superiority test.
- Report complete-case and available-item results as separately labelled sensitivity/comparator analyses.
- Run the all-assigned pattern-mixture tipping-point grid with the frozen seed, imputation count, prior strength and grid specified in the registration. Report all cells, the tipping intervals and whether any pre-specified adverse cell fails. A passing MAR reference alone is not evidence of robustness.
- Report a validated worst-case sensitivity bound if its implementation and estimand are approved.
- Report all denominators and protocol deviations. No post-hoc exclusion or margin change.
- No interim efficacy analysis or optional stopping. Any early termination for safety, feasibility or recruitment reasons must be documented and reported as a deviation.
- Secondary outcomes are descriptive unless a multiplicity strategy is specified before registration.

The statistical reviewer must approve the cohort-level inference, Rubin pooling, degrees-of-freedom handling, missingness model, and the simulation validation plan.

## 12. Ethics, participant welfare and governance

This is a low-intensity memory task, but it is still human-participant research. The researcher must identify the appropriate host/sponsor and ethics review route and obtain a written decision before recruitment. No assumption of exemption is made here. Review participant burden, voluntary participation, withdrawal, potential frustration/fatigue, data protection, and how incidental personal information in free text will be handled.

The participant information sheet, consent form and data-management plan are companion drafts and contain placeholders that must be completed and reviewed. The study owner must confirm the data controller, lawful basis, storage location, access roles, retention period, deletion process, breach procedure, and institutional requirements. This dossier does not make a legal determination.

## 13. Data and reproducibility

Use synthetic payloads only. The researcher-only study key contains codec labels, payloads and expected texts. The allocation manifest maps opaque participant codes to slots. Raw recall packets contain free-text responses. The de-identified summary excludes free text and payloads but retains pseudonymous slot/item IDs, cohort, codec, position, delay, eligibility, ratings and scoring outcomes.

Treat the dataset as coded/pseudonymised, not automatically anonymous. Store the study key, allocation manifest, raw responses and any consent records separately with access controls. Never commit or upload participant data, allocation manifests, participant packages, consent records, or real personal information to GitHub or CI. CI must continue to use synthetic fixtures only.

The frozen codec input, study key, allocation manifest, scorer version, analysis code commit, preregistration record and aggregate results should be retained according to the approved data-management plan. Do not publish raw free-text responses by default. The final retention and sharing arrangements remain unresolved.

## 14. Deviations, reporting and publication

Record deviations before inspecting comparative outcomes where practicable. Report recruitment flow, allocated slots, submitted packets, exclusions, missingness by codec, protocol adherence, all prespecified outcomes, and all sensitivity analyses. Distinguish registered analyses from exploratory work. Publish aggregate findings and uncertainty, including inconclusive or adverse results. Do not claim that a short mnemonic is safe for real-world secrets or that the study establishes cryptographic security.

## 15. Required sign-off before registration

The readiness manifest lists the blocking decisions. At minimum, obtain an agreed and justified margin; an approved primary estimand and aligned missing-data analysis; independent statistical review and calibrated simulation evidence; approved recruitment, participant information and consent; a completed data-management plan and withdrawal procedure; the appropriate ethics/governance decision; a frozen codec/key-generation revision, allocation method and analysis-code commit; and a named registration platform with a timestamped registration record.

Only after these decisions are complete should this draft be promoted to a versioned preregistration. Until then, it remains a planning document.
