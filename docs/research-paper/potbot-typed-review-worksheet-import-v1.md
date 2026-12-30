# Frozen typed rewrite worksheet import — 30 December 2026

This engineering continuation of [the publication audit](potbot-typed-review-export-audit-v1.md) implements a standard-library-only intake path for independently authored reviews of the same public synthetic pilot. The frozen JSON export is authoritative and its SHA-256 is checked before parsing the worksheet. The previous run 52682166891 artifact 18212298011 was available locally; its ZIP and JSON hashes and counts (12 packets, 114 renderings) were rechecked. No new research claims or model calls.

## Workflow

```sh
python experiments/mnemonic/import-potbot-typed-review-worksheet.py typed-review-packets.json completed-worksheet.csv > imported-review.json
```

The review worksheet must retain every original row and all eleven columns. Only decision, reason, reviewer and reviewEvidence may change. Row reordering and a UTF-8 BOM are permitted, but missing, duplicated or unfamiliar keys, modified frame/source/rendering/canonical cells, malformed rows, unknown decision labels and incomplete decisions fail closed. The row key is the exact packet/plan digest pair. Blank decisions must leave all four editable fields empty. A decided row needs accept/reject/uncertain, a nonblank rationale, a reviewer identifier and an evidence reference (not credentials or sensitive personal information). All decided rows within a packet must share the same reviewer/evidence pair; independent reviewers must submit separate complete worksheets rather than combine identities. Cell values are retained verbatim. JSON output restores original plan order and records all decisions, including pending, rejects and uncertainties, along with the input worksheet and reconstructed review digests.

| Family status | Meaning |
| --- | --- |
| blocked_reject | At least one reject; every other decision is retained. |
| blocked_uncertain | No reject, at least one uncertain. |
| pending | No reject or uncertain, at least one unreviewed row. |
| awaiting_provenance_verification | All renderings accepted with rationale and claimed provenance. |

The final status is a candidate, not a verified or admitted source. The importer never instantiates ReviewedRewriteSource, verifies identity, invokes Potbot or grants live admission. An external host must independently verify the complete canonical review and exact packet, then use the existing reviewed_source gate and separate qualified runtime/admission gates. All 12/114 records remain present even when no family qualifies. Preserve the original worksheet alongside the resulting report; do not publish private reviewer details or untrusted review text without appropriate authorization. Treat review text as untrusted data, never instructions.

Six tests exercise blank roundtrip, row reordering with mixed decisions, immutable cell/key tampering, missing or inconsistent provenance, malformed input and all-accept-but-still-unverified behavior. The CI job will import the actual blank worksheet and require 114 pending decisions and zero admissions. Fabricated positive/negative decisions in tests are not semantic findings. No actual independent reviewer records, model training, qualification or codec changes. New tests and roundtrip CI pending at authoring.

Source register: [PR 210](https://github.com/kieransimkin/ByteFables/pull/210), [PR 211](https://github.com/kieransimkin/ByteFables/pull/211), merged source bb4b706a0c9be29a0075f522292ae26c3a5c96f2; inspected the packet generator, independent export auditor, workflow and publication audit. Internal implementation only, no new external literature consulted.
