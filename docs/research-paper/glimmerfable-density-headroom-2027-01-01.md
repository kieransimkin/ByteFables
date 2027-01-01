# Exact density and checksum headroom — 1 January 2027

## Previous qualification

Merged [#361](https://github.com/kieransimkin/ByteFables/pull/361), main a9cacc158e5c481afc8f5347769a8002bbdd885b. At inspection of [held-out recovery run 53157815588](https://github.com/kieransimkin/ByteFables/actions/runs/53157815588), the eight-bit job 164611327670 passed: known-position 64 correct, 192 ambiguous, zero budget; unknown-position 64 correct, 190 ambiguous, two budget, each out of 256. No wrong payload reported; 132,410 independent canonical candidate comparisons passed. Longer-checksum jobs and [#360 aggregate](https://github.com/kieransimkin/ByteFables/actions/runs/53157202576) were queued. The eight-bit ambiguity motivates quantifying additional capacity for stronger checksums without increasing mnemonic length. No population estimate or final model selection.

## Exact conditional capacity requirements

Read four pinned #352 syllable-qualified reports (run 53150102812), record SHA-256 and verify selected capacity arithmetic against construction certificates and archived 22-word capacity. For each arm, compare the actual selected pair masses with the unfiltered cap-six masses, retaining the same opening radices, vocabulary, parity rule and fixed grounding gate partition. Check that the unfiltered control is identical across checksum widths within a policy/mode. This is a mathematical envelope for the frozen family, not a bound on all natural-language coding schemes.

Use the existing exact capacityAt function. Let n be the number of tail pairs, A/F/H/M the anchored, full, early-anchored and deferred-full masses, and O the relevant per-scene opening radix. Each term in the capacity polynomial has degree n in the pair masses and degree one in O. For each primary schedule (20/21, 21/22, 22/23, 23/24, 24/25) and target checksum width 8/16/24/32, calculate exact capacities, integer headroom floor(log2 capacity) minus payload bits, feasibility, and minimum per-scene opening radices if only openings change. For uniform hypothetical tail-mass scaling p/1000, compare exact integers C*p^n >= T*1000^n for each primary width and binary-search the least feasible p >= 1000. Handle zero capacities and shared opening parity. This is a homogeneous scaling requirement, not proof that four integer masses can be expanded proportionally while preserving grammar, pronunciation, grounding or representation budgets. Non-byte checksum headroom is arithmetic only, not a supported codec implementation.

## Initial calculation (inspected archived eight-bit report)

Broad one-per-two unfiltered A=27,144,557; F=50,935,274; H=15,134,764; M=35,797,835; opening radices 1,284 and 131,072 per scene. Independent exact integer calculation using the archived mass values:

| Primary schedule | Target checksum | Minimum uniform pair-mass multiplier (rounded up to 0.001) |
|---|---:|---:|
| 22/23 | 8 | 1.000 |
| 22/23 | 16 | 1.608 |
| 22/23 | 24 | 2.800 |
| 22/23 | 32 | 4.874 |
| 21/22 | 8 | 3.888 |
| 21/22 | 16 | 7.198 |
| 21/22 | 24 | 13.329 |
| 21/22 | 32 | 24.681 |

At 22/23 words this unfiltered control has 10 and 9 bits of respective integer checksum headroom, whereas at 21/22 it has -10 and 2 (negative headroom indicates inadequate payload capacity even without checksum). For 22/23 at 16 bits an opening-only approach requires 59,030 two-word and 15,111,520 three-word per-scene opening choices, with tail masses unchanged. These requirements expose the compression bottleneck and motivate increasing pair diversity, rather than only expanding openings. They do not establish that the target is achievable, or that uniform scaling is the optimal grammar design.

The hosted aggregate will check all sixteen selected candidates and four unfiltered controls. Regression tests cover exact bit boundaries, negative/zero capacity, rational multiplier minimality and shared parity opening requirements. Hosted qualification pending. No modified genome, checksum, production defaults or mnemonic length, and no human recall claim.

## Dated source register

2027-01-01. Internal: #352 archived syllable reports and fixed parity/grounding capacity functions (#348/#349); #361 eight-bit held-out recovery summary. Reuses prior enumerative coding and constrained language research [2,149,154]. No new external data or novelty claim.


## Completed held-out qualification and arithmetic correction

All four [#361 held-out recovery jobs](https://github.com/kieransimkin/ByteFables/actions/runs/53157815588) passed. Inspected the four job summaries (8: 164611327670; 16: 164611327825; 24: 164611327786; 32: 164611327736).

| Checksum | Known position correct / ambiguous / budget (256) | Unknown position correct / ambiguous / budget (256) |
|---:|---|---|
| 8 | 64 / 192 / 0 | 64 / 190 / 2 |
| 16 | 245 / 11 / 0 | 225 / 30 / 1 |
| 24 | 256 / 0 / 0 | 256 / 0 / 0 |
| 32 | 256 / 0 / 0 | 254 / 0 / 2 |

No incorrect payloads reported. In total 845/1,024 known-position and 799/1,024 unknown-position trials recovered correctly; 845,288 independent canonical candidate comparisons passed. The eight-bit checksum is a poor fit for no-hint erasure recovery in this synthetic panel. Sixteen bits materially reduces ambiguity, and 24 bits recovered all observed cases, but these are finite matched synthetic panels, not population estimates or guarantees. The [#360 comparison workflow](https://github.com/kieransimkin/ByteFables/actions/runs/53157202576) also passed; the broad one-per-two schedule is 22/23 at eight bits, 23/24 at sixteen bits, 24/25 at 24 and 32 bits. This confirms the immediate compression objective of 22/23 with sixteen bits.

The [#362 density-headroom job](https://github.com/kieransimkin/ByteFables/actions/runs/53158867618) failed before downloading artifacts, on the small synthetic opening-only scaling test. The previous doubling search incorrectly asserted an upper limit of 2^128 on a hypothetical mathematical multiplier, despite deliberately tiny grammar capacities requiring much larger factors. This is not a runtime decoder resource limit. For a positive-degree constraint with C>0, T>0 and n>=1, choosing p>=max(1000,ceil(1000*T/C)) ensures C*(p/1000)^n >= C*p/1000 >= T whenever T>=C, and p>=1000 suffices otherwise. Take the largest such linear bound across all positive-degree constraints; zero-degree impossibility and zero capacity remain explicit non-feasibility. Binary-search within that proved finite interval, verify feasibility and exact minimality. Add regression cases above 128 bits and invalid inputs. No changes to the mathematical model or actual resource safeguards. Full four-report audit still requires hosted rerun; the initial separately computed broad one-per-two targets remain unchanged.
