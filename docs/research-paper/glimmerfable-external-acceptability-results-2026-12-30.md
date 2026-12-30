# External acceptability results — 30 December 2026

Merged #244 at dbafd5b9d237b34bdd2905722e18fae16ce4c691. Its repaired native diagnostics and #241 CoLA workflow 52849502139 were queued at initial inspection. Rather than add a new experiment, execute the existing fixed CoLA diagnostic using the exact pinned repository source and upstream corpus in a JavaScript V8 module adapter.

All seven source/label Git blob commitments match the merged checkout (see the companion JSON ledger); original label SHA-256 and both upstream corpus Git blob hashes were checked against the pinned inputs using a JS SHA-1/SHA-256 adapter, with standard abc hash test vectors checked first. The adapter stripped ES module imports/exports and CLI entrypoints, injected the inspected source functions and assert/hash/UTF-8 primitives, and disabled the unused semantic embedding path. It used the unchanged lexical annotations, training, corrections, direction comparator, grouped split plan and external evaluation functions. All four original and cyclic coherence-error summaries reproduced the earlier measured values; frozen original MAE 0.19048783624512539, directional cyclic MAE 0.2366271034489267. This is actual execution in V8, not execution of the Node CLI or hosted workflow. It is an adapted execution path, not an independent implementation of the scientific scorer.

## Results

| Scorer | In-domain pooled AUC | In-domain source macro AUC | Out-of-domain pooled AUC | Out-of-domain source macro AUC |
|---|---:|---:|---:|---:|
| Frozen | .552199 | .558761 | .501918 | .506863 |
| Bias | .552199 | .558761 | .501918 | .506863 |
| Symmetric | .548157 | .554567 | .493766 | .499117 |
| Directional | .553653 | .552703 | .498640 | .486914 |
| Class direction | .499197 | .516167 | .490043 | .485190 |
| Constant | .500000 | .500000 | .500000 | .500000 |

CoLA in-domain: 527 sentences, 365 positive and 162 negative, 17 source codes, 14 with defined within-source AUC. Out-of-domain: 516 sentences, 354 positive and 162 negative, six source codes, all defined. Zero normalized exact overlaps with all 72 illustrative labels in either split. No external training, threshold fitting or selection. Full and overlap-excluded summaries are identical. All per-source summaries retained in the machine-readable local ledger; no corpus text or per-row text hashes are included in that ledger.

Pooled out-of-domain results remain near chance. Directional correction does not solve external transfer, despite its small improvement on illustrative groups. CoLA acceptability [117] is not story-level coherence, human mnemonic quality or memorability, so these results do not establish that a different model will improve entropy recall. The next research decision should distinguish external acceptability evidence from the illustrative quality labels, rather than increase evolutionary search budgets based on the same unvalidated coherence head. No winner, scorer promotion, corpus training or codec change.

## Reproducibility

The local ledger records the exact source commit and blobs, upstream corpus commit and split metadata, original/cyclic model checks and every pooled and source-level summary. Hosted CI still executes the existing Node benchmark unmodified, uploads its row-level report first, then compares its summaries with the local ledger at absolute numerical tolerance 1e-12 for noninteger JSON floats (integer counts, labels and identities exact). Source blob commitments must remain identical. This is a fixed historical execution-consistency check; future changed scorer versions need separate evidence, not silent ledger replacement. The comparator is new and has not run in hosted CI. Figure R117 shows measured pooled AUC for every arm and both splits; no human-memory claim.

## Dated provenance

Internal result reporting using the existing external diagnostic, not a new method or literature search. Existing source register glimmerfable-external-acceptability-sources-2026-12-30.md and [117] remain authoritative. Exact merged source inspected through the GitHub connector and loaded into the V8 adapter; upstream data fetched at dd095d3646ed05a315280aaa8ed4ec84ba435b3e, verified both Git blob identities and label digest. Ledger Git blob 200b1f6b6b21880c16004f83e5980a748484f4bf. Hosted native and CoLA workflows were queued at inspection; local adapter summary is verified against pinned input commitments but native Node CLI comparison and figure rendering remain pending. No raw corpus redistribution or new licence claim.
