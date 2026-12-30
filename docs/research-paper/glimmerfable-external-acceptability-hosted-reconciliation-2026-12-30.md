# Hosted CoLA numerical reconciliation — 30 December 2026

## Completed hosted evidence

PR #245 merged at 417e5e2dc8ccc647e54048b70af95f1f65becd66. The original #241 external acceptability run 52849502139 succeeded, while its general test run failed on the already repaired integer-only fitted-model serializer error. The #245 consistency run and the newer native score-stability and decomposition runs remained queued at inspection.

Downloaded actual Node benchmark artifact 18281753572, independently verified ZIP SHA-256 974fe0f66a50810b3166211f2f455f418061d0a9e04e170486e57e053a54cedc and external-acceptability.json SHA-256 68c457a2ed377033c516eef7ab66643761bb0397eec0f46aa27869c8a20524ef. All six pooled in-domain AUROCs and five pooled out-of-domain AUROCs match the V8-adapter ledger exactly. The standalone class-direction out-of-domain result differs in one correctly ordered versus tied pair. Both splits still have zero normalized exact overlaps.

| Statistic | V8 adapter | Hosted Node |
|---|---:|---:|
| Class-direction out-of-domain concordant | 28034 | 28033 |
| Discordant | 29176 | 29176 |
| Tied | 138 | 139 |
| Comparable pairs | 57348 | 57348 |
| Pooled AUROC | .4900432447513427 | .4900345260514752 |
| Within-source macro AUROC | .48519008090852495 | .48518191497679214 |
| swb04 concordant | 4935 | 4934 |
| swb04 tied | 60 | 61 |
| swb04 AUROC | .4865262126408623 | .4864772170504655 |

The difference is 0.5/57348 in pooled AUROC. Hosted row-level class-direction comparisons include 163 out-of-domain pairs within absolute score gap 1e-12, of which 24 are unequal under exact floating-point comparison. Within swb04, 68 pairs are within that gap, seven unequal. This is consistent with floating-point tie sensitivity but does not establish which pair changed or prove the cause, because the earlier adapter ledger lacks per-row scores. As a supplementary sensitivity calculation, treating gaps <=1e-12 as ties gives hosted pooled class-direction AUC .4990952139353966 in-domain and .49022633744855965 out-of-domain. This does not replace either historical exact-tie result. The directional coherence head itself has unchanged pooled AUROC on both splits; no scientific or mnemonic-quality conclusion changes.

## Reconciliation

Preserve the adapter ledger byte-for-byte. The updated verifier derives the historical hosted expectation by applying exactly the observed one concordant-to-tied count change to the pooled and swb04 class-direction records in the out-of-domain full and overlap-excluded summaries; derive the AUC and macro value arithmetically. All other checks remain strict, including integer counts and source blobs. A different discrepancy still fails. The receipt distinguishes agreement with the historical hosted expectation from agreement with the original adapter and records both the historical artifact and supplementary near-tie sensitivity. Independently recompute exact AUC counts from all hosted row scores, pooled and by source, in both summary scopes. Local Python audit of the downloaded report passed all 300 such records. This was a separate arithmetic check, not execution of the entire new verifier against the historical ledger. Three new regression tests cover the narrow nonmutating correction, exact/near ties and rejection of unrelated count changes; their execution and updated hosted comparison remain pending.

The earlier Figure R117 remains explicitly the V8-adapter result; its three-decimal plotted value is unchanged. No new chart is required for this numerical reconciliation. No changed scorer, corpus training, promotion or frozen codec change.

## Dated provenance

Internal execution reconciliation, no new literature search or research method. Existing CoLA reference [117] and source register remain authoritative. Actual ZIP and JSON hashed locally with Python hashlib; exact row-level AUC counts independently recomputed, near-tie gaps inspected, V8 ledger source-level counts retrieved from the merged repository. Historical artifact URL: https://github.com/kieransimkin/ByteFables/actions/runs/52849502139/artifacts/18281753572. The adapter and Node outputs are executions of the same research scorer on the same data, not independent external test populations.
