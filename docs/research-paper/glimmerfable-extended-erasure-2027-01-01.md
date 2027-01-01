# Explicit extended erasure search — 1 January 2027

## Qualified parent evidence

Merged [#355](https://github.com/kieransimkin/ByteFables/pull/355), main b01e57b6ccb55938eb32f52d2efc30c898bfb1a1. All four [PR hint audit jobs](https://github.com/kieransimkin/ByteFables/actions/runs/53153447157) passed. Inspected 8/16/24/32-bit jobs 164597622861, 164597622896, 164597622847 and 164597622689. General Tests, main rerun and other workflows not confirmed complete at inspection. Artifact bytes not independently downloaded.

Correct repairs of missing tail words, out of 64 per checksum width and position-information condition:

| Hint | Known position, 8/16/24/32 bits | Unknown position, 8/16/24/32 bits |
|---|---|---|
| None | 1 / 0 / 0 / 0 | 1 / 0 / 0 / 0 |
| Length | 11 / 15 / 15 / 13 | 4 / 5 / 6 / 5 |
| First letter | 16 / 32 / 36 / 34 | 8 / 14 / 15 / 12 |
| First letter + length | 58 / 64 / 64 / 64 | 33 / 37 / 47 / 46 |
| First two letters | 63 / 64 / 64 / 64 | 35 / 42 / 43 / 44 |

Thus two initial letters yield 255/256 known-position and 164/256 unknown-position correct repairs. The remaining known-position eight-bit case was ambiguous; unknown-position residuals were 3 ambiguous and 89 budget rejections. No wrong repaired payloads reported. These are matched synthetic cases with deliberately correct hints, not independent human observations.

## No-hint extended search

The ordinary explicit erasure operation retains its 256-candidate hard ceiling, including when supplied a hint. Introduce a distinct local research constructor, createExtendedErasureRecovery, with maximum 16,384 candidates (64 times the standard ceiling), and an optional smaller positive bound. It is not invoked by the normal lexical route or standard erasure constructor. Both constructors share the same exact parity-bound insertion enumeration, deduplication, width validation and canonical checksum decoder. Enumerate the complete candidate union within the chosen bound before checking any checksum. Reject overflow with zero decoded candidates. A second distinct checksum-valid payload proves ambiguity and permits safe early rejection; otherwise every candidate must be evaluated before accepting a unique payload. No unbounded search, weakened checksum, or automatic budget escalation.

The larger bound is an experimental work allowance, not a change to the genome's two-million-token or 32 MB resource limits or the existing lexical/parse limits. Short checksums may create more ambiguous candidates rather than more successful recoveries. Even a unique result is conditional on the exact one-erasure hypothesis, supplied width, and supplied position/hints. This is not a production recovery recommendation.

## Qualification

Pin the successful #352 syllable-qualified artifacts from run 53150102812. Test the first two archived public witnesses per entropy size for each of sixteen arms, erasing a tail word with the same position formula as #354. Compare standard and extended recovery under known and unknown missing-position conditions with no hints: 16 arms × two sizes × two witnesses × two position conditions = 128 matched trials, each evaluated by both constructors. This is a smaller targeted panel to bound hosted work, not a direct aggregate comparison with the full #355 panel. Record candidate census, baseline and extended outcomes, actual decoded candidates and observed elapsed time; timing depends on hosted runners. Assert identical results whenever the standard search completes within budget, exact agreement between overflow and candidate counts, and no wrong repairs for supported synthetic erasures. Test actual certified genome equivalence against exhaustive canonical decoding of a 512-candidate small case, rejection at 511, normal-cap isolation and hinted recovery equivalence. Hosted results pending. No new genome IDs, changed mnemonic lengths or production defaults.

## Dated source register

2027-01-01. Internal: #355 hint audit summaries above; #354 erasure census; #353 lexical recovery; #352 archived artifacts and certified grammar; stateful parity erasure and canonical decoder. Reuses existing exact bounded search and finite-state constructions [149,154]. No external data or novelty claim; no human recall measured.
