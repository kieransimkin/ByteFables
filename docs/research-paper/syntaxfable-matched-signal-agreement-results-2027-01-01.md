# Matched signal agreement and proxy trade-offs — 1 January 2027

## Verified hosted evidence

PR #285 merged at 8f64054318aa6a6347d9063d7fcceda75e56ec28. Workflow states at final inspection: SyntaxFable public codec feature coverage success (53092504970); SyntaxFable public codec panel success (53092504896); Research quantitative charts success (53092504912); SyntaxFable matched-payload signal agreement success (53092505036); SyntaxFable public codec namespace contributions success (53092504893); Mnemonic lexical research success (53092504951); Tests success (53092504868). The dedicated agreement workflow [53092505036](https://github.com/kieransimkin/ByteFables/actions/runs/53092505036) passed. Downloaded artifact 18382702893 (114,087 bytes); independently recomputed ZIP SHA-256 bf6afbcd19dde38672302074ee93ddc2f538b8d463f39e44feb3a1065ff84e7a, matching publisher metadata. Report (842,889 bytes) e1abb4fffe04020f5b28c1cbc60511968ddbbc3a3e1d2ee2bf740caec41762fa; audit 11e036a482009da51a97ae6ffda3d96c900eef4d608a2204d9d25900cbebed4e; source score report f89f7bca88290214cc2a5332f14eff06607ac0bc36ea9d1dcd1b4c2662f78c35. Full canonical summary SHA-256 95107733de04e585c578df80c67673d6ab7c8966d3f82a60603ea3cb8b01a64f. Exact evidence and all coherence associations and conditional strict counts retained in the [hosted ledger](syntaxfable-matched-signal-agreement-hosted-v1.json).

Separately used NumPy direction arrays and bincount, SciPy rankdata and centered rank dot products to recompute every one of the 702 signal-width comparisons, 1,404 pair matrices, 1,370,304 pair checks (including the overlapping baseline subset), 23,166 individual rank correlations and 702 mean defined-fixture correlations. All counts and correlations matched the archived report within 1e-12. This is independent arithmetic from original archived scores, not independent feature extraction or human outcome validation.

| Arm | 256 pooled rho | 256 within-fixture rho | 256 strict agree/strict | 264 pooled rho | 264 within-fixture rho | 264 strict agree/strict |
|---|---:|---:|---:|---:|---:|---:|
| class-bigram | 0.025 | 0.015 | 727/1438 | -0.084 | -0.032 | 704/1437 |
| lexical-bigram | 0.016 | 0.039 | 741/1426 | 0.028 | 0.013 | 710/1421 |
| combined | 0.024 | 0.068 | 749/1440 | 0.014 | 0.013 | 727/1440 |
| class-plus-trigram | -0.006 | -0.015 | 715/1439 | 0.013 | 0.027 | 738/1439 |
| class-plus-skip | 0.072 | 0.067 | 766/1439 | 0.029 | 0.029 | 737/1439 |
| class-structure | 0.030 | -0.002 | 723/1439 | 0.039 | 0.028 | 736/1439 |
| combined-structure | 0.051 | 0.028 | 746/1440 | 0.056 | 0.027 | 736/1440 |
| constant | — | — | 0/0 | — | — | 0/0 |
| pos-sequence | 0.063 | 0.045 | 761/1440 | 0.170 | 0.135 | 791/1440 |
| dependency-edges | 0.144 | 0.124 | 790/1440 | 0.186 | 0.182 | 819/1440 |
| pos-dependency | 0.092 | 0.082 | 778/1440 | 0.195 | 0.186 | 819/1440 |
| combined-parser | 0.082 | 0.088 | 775/1440 | 0.175 | 0.152 | 803/1440 |
| combined-pos | 0.056 | 0.053 | 760/1440 | 0.153 | 0.144 | 800/1440 |
| combined-dependency | 0.116 | 0.117 | 787/1440 | 0.131 | 0.103 | 779/1440 |
| pos-bigram | 0.097 | 0.103 | 779/1440 | 0.116 | 0.103 | 759/1440 |
| pos-trigram | 0.025 | -0.003 | 723/1440 | 0.191 | 0.138 | 799/1440 |
| coarse-pos | 0.140 | 0.120 | 791/1440 | 0.163 | 0.152 | 790/1440 |
| coarse-morph | 0.070 | 0.051 | 763/1440 | 0.164 | 0.135 | 792/1440 |
| combined-coarse | 0.137 | 0.116 | 785/1440 | 0.162 | 0.147 | 792/1440 |
| combined-coarse-morph | 0.064 | 0.048 | 753/1440 | 0.150 | 0.143 | 803/1440 |
| factor-morph-sequence | 0.090 | 0.064 | 750/1440 | 0.125 | 0.111 | 773/1440 |
| factor-morph-edge | 0.165 | 0.157 | 808/1440 | 0.219 | 0.214 | 828/1440 |
| combined-factor-sequence | 0.083 | 0.048 | 756/1440 | 0.143 | 0.134 | 789/1440 |
| combined-factor-edge | 0.105 | 0.070 | 773/1440 | 0.190 | 0.169 | 810/1440 |

Factorized dependency-attribute edges have the highest observed mean within-fixture coherence association (.157197/.213636) across the two widths; conditional strict ordering agreement is 808/1,440 (56.11%) and 828/1,440 (57.50%). The original combined arm agrees on 749/1,440 (52.01%) and 727/1,440 (50.49%). Combined factorized edges agree on 773/1,440 and 810/1,440 (53.68%/56.25%). These are descriptive associations with a pre-existing machine proxy, not evidence of superiority or human acceptability. Among the proxies themselves, within-fixture coherence versus recall-distinctiveness is .076759/−.031892, coherence versus semantic-distinctiveness .061742/.152273, and recall versus semantic-distinctiveness .127982/−.027809. They measure different things and cannot be presumed interchangeable. Figure R145 covers all 24 coherence comparisons and retains the undefined constant. Visual rendering not yet checked. Complete all-signal outcomes remain in the pinned report.

## Next fixed diagnostic: three-proxy directional trade-offs

Use the exact original 640-story score report, no new fitting, parser, selection or human data. For each ordered pair under the existing stable roster orientation and 1e-12 tolerance, record three directional signs in fixed order (coherent, recallDistinctiveness, semanticDistinctiveness). Preserve all 27 possible patterns (including zero-count patterns). Categorize as unanimous strict direction (all three signs equal and nonzero), nonconflicting with ties (at least one strict sign and remaining signs equal or tied), conflict (both strict directions present), or all tied. These are arithmetic categories only, not a composite, inferred preferences or human utility. In particular, a unanimous proxy direction is not ground truth. No forced direction for conflicting or all-tied cases.

For each of all 24 machine scoring arms, record its three-way direction conditional on every proxy pattern; separately summarize agreement, opposition and ties for unanimous and nonconflicting-with-ties cases, with strict-agreement denominator excluding machine ties and undefined when no strict machine comparisons exist. Retain actual ties and every unfavorable or undefined record. Run each width separately for all 1,440 matched genome pairs, the overlapping 512 baseline-first finalist pairs, and each of 16 finalist-first baseline groups (32 pairs each; orientation intentionally reversed from the subset). No counting overlapping groups as independent samples. Expected 36 groups, 4,928 pair checks, 118,272 signal pair checks and 69,984 pattern-direction cells. Independent tuple-based auditor reconstructs all counts and conditional agreement. Four fixture tests cover exhaustive sign patterns, tolerance, conflicts, conditional ties, empty groups and tamper detection. New hosted measurements and tests pending; no evidence of human memory, refit, threshold tuning, model selection or frozen codec changes.

## Dated source register

1 January 2027: original #285 workflow records, exact downloaded agreement artifact and original public score archive, prior fixed directional and proxy definitions, independent local NumPy/SciPy arithmetic. New diagnostic extends existing sign counting; no external scientific method or new literature claim. The three existing proxies are not human outcomes.
