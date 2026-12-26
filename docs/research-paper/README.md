# Research manuscript

[Living draft: ByteFables — Exact enumeration and evolutionary design of constrained natural-language mnemonic codecs](manuscript.md)

This is an unpublished Markdown manuscript maintained with the implementation and actual experiment evidence. It is not a submitted paper or a security qualification. The project owner should confirm authorship, disclosure, target venue, and citations before publication.

When making a research change, update the result ledger and relevant methods; distinguish planned, failed, and successfully measured experiments. Include exact source/model provenance and keep full-frame bounds, checksum strength, sampled results, human data and proxy scores separate. Do not write human study results until such a study has actually been conducted and independently reviewed. Archive reproducibility artifacts durably before publication.


## Frozen Compact23 qualification evidence (26 December 2026)

The [committed evidence ledger](compact23-evidence-v1.json) pins the original
frozen genome, all 27 machine-readable CI artifact receipts and completed
qualification results. The million-case aggregate reports 1,010,696
canonical round trips, including 284 grammatical ambiguities. All 284
were independently shown to have exactly one valid payload in the tested
fixtures. The bounded payload-unique adapter recovered all 284 and rejected
120,000 deterministic mutations. Independent Python/TypeScript agreement
passed 1,040 vectors; the structured negative suite rejected 832 canonical
negatives. This is not a proof of global injectivity; see the
[payload-uniqueness risk note](../specs/compact23-payload-uniqueness-risk.md).
The adapter also recovered 2,000 samples at each of the four supported payload widths (32, 33, 256 and 264 bytes), without budget exhaustion. The recall study smoke test passed; there are no human observations yet. A separate [recall design sensitivity plan](../specs/memorable-mnemonic-compact23-recall-power-v1.md) now simulates the counterbalanced design under explicit participant/item heterogeneity, attrition and missingness assumptions. Its outputs are planning simulations only, not empirical recall evidence or a final power justification. The 3,000-replication default and extended sensitivity outputs are committed as [machine-readable results](compact23-recall-design-sensitivity-v1.json) and [larger-cohort results](compact23-recall-design-extended-v1.json), with source workflow/artifact digests recorded in each file.

The [archive workflow](../../.github/workflows/mnemonic-compact23-evidence.yml)
retrieves original ZIP bytes, checks their committed SHA-256 receipts,
cross-checks the reports and vectors, and builds a deterministic nested ZIP.
Download the workflow artifact named `compact23-evidence-v1` after a
successful run and retain the enclosed ZIP in durable storage. The generated
GitHub Actions artifact is also time-limited (90 days); this workflow alone
is not a permanent deposit. The original CI artifacts expire in March 2027.
Keep the committed ledger and source revision with the archive. Verify a
downloaded bundle offline from the repository root:

    python experiments/mnemonic/compact23_evidence.py verify docs/research-paper/compact23-evidence-v1.json compact23-evidence-v1.zip

The verifier checks integrity against the committed ledger, not cryptographic
authorship or external security certification. No human recall or private
backup suitability is established.
