# Public review archive preservation — 1 January 2027

PR #279 merged at 62c12b26a0f45eb881fd5d4765394061a22f1abb. The review workflow 53088213263 passed all three jobs, including upgraded approval-scope fixtures, direct-file browser integration and public-input readiness. The public codec-panel replay 53088213301 also passed. Other workflow states at final inspection: Research quantitative charts success, Tests success, Mnemonic lexical research success.

Downloaded the readiness artifact 18380714497 (754 bytes) and original public panel artifact 18379537491 (363,001 bytes) and independently recalculated their SHA-256 hashes. Readiness ZIP b41f0890310736c132300e8db85460c3db4c091a7512ed3869615b52205bd3f3, receipt cfb416f2d48e8a36d7755a08435ebc9613b6165224f690298678723a5269c69b. Original panel ZIP fe7ce4f6e72619777cd43bac4e14eeaf0bb5f59a81a968773780d06e00de1c6f; all four member hashes match the existing [panel ledger](syntaxfable-codec-panel-hosted-v1.json). Exact readiness receipt preserved in [hosted readiness ledger](syntaxfable-review-readiness-hosted-v1.json). It verifies 640 public stories, 80 distinct predetermined pilot stories, 24 machine scoring arms, exact panel/rubric/score/analysis scope, and explicitly records no approval, packet generation or ratings.

## Offline preservation and import

The original archive was made available for local backup; GitHub artifact retention is not permanent, and no durable remote archive has been created by this change. Keep a copy in research storage. The new importer accepts the original ZIP or a differently packed ZIP with the exact same four member names, sizes and SHA-256 hashes. It rejects extra/duplicate/unsafe paths, symlinks, encrypted members, oversized archives and changed content. It reads only the expected entries rather than extracting arbitrary paths. It reruns the existing readiness function and requires exact agreement with the pinned hosted receipt. Optional output must be a new directory, with exclusive file creation and cleanup of files created by a failed import. Output includes the four unchanged public members, the readiness receipt and archive-import receipt. The receipt distinguishes original ZIP identity from byte-identical member recovery. No private keys, approved declarations, reviewer packets or judgments are created.

From the repository root:

```sh
python experiments/mnemonic/import-syntaxfable-review-archive.py ARCHIVE.zip
python experiments/mnemonic/import-syntaxfable-review-archive.py ARCHIVE.zip --output verified-public-input
```

Only use the verified public input directory for the existing approved review process. The non-authorizing template remains false until actual approvals are obtained. The five new archive fixtures exercise container repacking, altered content, unsafe entries, duplicate names and fresh output. Hosted readiness CI repacks exact downloaded members, runs the importer and compares the reproduced readiness receipt. New importer tests and hosted run pending. No change to scoring, scientific design or codec.

Source register, 1 January 2027: original #279 run and job records, exact downloaded readiness and public panel archives and all member bytes, existing rubric, analysis and hosted ledgers. Engineering preservation only; no new scientific claims or human data.
