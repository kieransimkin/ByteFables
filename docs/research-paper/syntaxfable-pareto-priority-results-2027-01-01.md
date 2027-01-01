# Finite-panel Pareto results and explicit GlimmerFable priority profiles — 1 January 2027

## Verified hosted Pareto results

PR #287 merged at 6b0457d024cec3632820c8ca27382a2797e72b9c. All seven workflows passed, including [Pareto 53093771056](https://github.com/kieransimkin/ByteFables/actions/runs/53093771056), feature coverage 53093770987, panel 53093771002, Tests 53093770985, charts 53093771148, lexical 53093771049 and namespace contributions 53093771032. Downloaded artifact 18382947828 (15,269 bytes); locally recomputed ZIP SHA-256 74b38aba6e7ec00a810d9bf29b6a29c868546fb1e14b73a261fdb3e29d1b5bb3. Report (514,523 bytes) a3c0a7938436a20b4c4d129c2744643cde8389789efff0b9847c142a1bbefbb5; audit 936b4721783aba811db6c320ddce2d4cd90ab8cb89d62ca22844adbbc5b67207; canonical summary 88b17c72f1b42c02ee1cc1943c78bd373e9c7335364395553b1616b3d0cf8d15. Original score and tradeoff ZIPs and report bytes independently matched pinned identities.

Separate local NumPy broadcast pair matrices and layer peeling, followed by Python Fraction arithmetic, independently checked all 64 fixtures, 2,880 dominance pairs, 640 layer slots, 1,536 arm/fixture top sets and 48 arm/width summaries, including directed baseline counts and tolerance comparisons. All matched; zero exact-versus-tolerance direction disagreements. See [hosted ledger](syntaxfable-proxy-pareto-fronts-hosted-v1.json).

| First-front size | 256-bit fixtures | 264-bit fixtures |
|---:|---:|---:|
| 1 | 0 | 2 |
| 2 | 7 | 3 |
| 3 | 3 | 10 |
| 4 | 9 | 3 |
| 5 | 10 | 10 |
| 6 | 1 | 2 |
| 7 | 1 | 2 |
| 8 | 1 | 0 |
| 9 | 0 | 0 |
| 10 | 0 | 0 |

Front memberships total 130/320 and 126/320, equivalent to uniform-choice reference fractions .40625 and .39375. Highest observed mean top-set front fractions are .59375 for dependency-edges at 256 bits and .59375 for coarse-pos at 264 bits (19/32 unique top outputs each); factor-morph-edge achieves 16/32 and 18/32, combined 15/32 and 13/32. These are descriptive comparisons, not superiority tests. All twenty-four arms and complete per-fixture layers remain in the report. No promotion.

## Explicit priority profiles

Instead of weighting unvalidated proxies, explore all 24 lexicographic orders of four recorded objectives: coherence, recall distinctiveness, semantic distinctiveness (maximize), and encoded word count (minimize). Exact comparisons and full tie sets; no tolerance-based preference order. Evaluate the original ten-candidate roster and the eight GlimmerFable finalists separately, each on all 32 shared fixtures at both widths. Compute three- and four-objective nondominated sets, retain all exact lexicographic top ties, verify every winner is on its four-objective front, preserve stable IDs, and record objective values and winner memberships. Per-profile summaries average over fixtures; first-objective summaries average over all six orders beginning with that objective and all fixtures. They are arithmetic summaries of explicit priority scenarios, not a distribution of human preferences. Compare the full-pool three-objective front to the archived Pareto report. Four tests, separate direct tuple-comparison auditor, and hosted CI added. No production selector or codec change.

### Preliminary local calculation

Separate exploratory NumPy calculation on the checksum-verified archived score bytes used broadcast exact dominance and lexsort with all 24 orders. These local results precede the new hosted benchmark execution and are not a preregistered holdout. In the GlimmerFable pool all eight finalists have 23 words at 256 bits and 24 at 264 bits; word count therefore cannot differentiate finalists within either width. Across the full pool, adding compactness changes the nondominated membership counts, while it does not change the GlimmerFable-only counts.

| Width | Pool | Three-objective front memberships | Four-objective front memberships | Distinct winners across orders (summed over 32 fixtures) | Mean distinct winners |
|---:|---|---:|---:|---:|---:|
| 256 | All ten | 130 | 143 | 102 | 3.1875 |
| 256 | Eight finalists | 114 | 114 | 85 | 2.65625 |
| 264 | All ten | 126 | 146 | 107 | 3.34375 |
| 264 | Eight finalists | 122 | 122 | 88 | 2.75 |

No complete four-objective vector ties among winning sets were observed in the local run. Across all six orders starting with each indicated objective, the GlimmerFable-only means (rounded to six decimals) were:

| Width | First objective | Coherence | Recall distinctiveness | Semantic distinctiveness | Words |
|---:|---|---:|---:|---:|---:|
| 256 | Coherence | .683266 | .936141 | .322901 | 23 |
| 256 | Recall distinctiveness | .662688 | .994565 | .349486 | 23 |
| 256 | Semantic distinctiveness | .656248 | .938859 | .387375 | 23 |
| 256 | Compactness | .667401 | .956522 | .353254 | 23 |
| 264 | Coherence | .677579 | .936198 | .309490 | 24 |
| 264 | Recall distinctiveness | .653508 | .993490 | .310410 | 24 |
| 264 | Semantic distinctiveness | .654089 | .940104 | .362982 | 24 |
| 264 | Compactness | .661725 | .956597 | .327627 | 24 |

The compactness-first scenario in the finalist-only pool is just an average of orders whose first effective criterion is another objective; it does not identify a shorter finalist. Figure R147 reports verified prior front-size distributions; rendering pending. New hosted priority-profile results and regression tests remain pending. No human judgments, new model fitting, preference claims, frozen codec changes or model selection.

## Source register

1 January 2027: original #287 workflow metadata; checksum-verified Pareto, tradeoff and score artifacts; local NumPy and Fraction arithmetic; existing general multiobjective reference [134] and prior project proxy definitions. No new literature consulted; explicit lexicographic ordering is elementary deterministic tuple comparison and not claimed as a new scientific method.
