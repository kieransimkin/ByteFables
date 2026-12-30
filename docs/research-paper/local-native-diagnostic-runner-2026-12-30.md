# Local native diagnostic runner — 30 December 2026

## Run from a checkout

The existing fixed screening evidence is available from GitHub Actions run 52840103262, artifact 18279945477 (glimmerfable-proposal-pool-screening). With Python 3.12 and Node 22, use the same runner as CI:

```sh
gh run download 52840103262 -R kieransimkin/ByteFables -n glimmerfable-proposal-pool-screening -D screening
uv run --no-project --python 3.12 python experiments/mnemonic/run-native-diagnostics.py screening native-results
```

The input can alternatively be the original artifact ZIP downloaded from GitHub. Its SHA-256 must match c50f94502431e0863444c2cd4a642bee11ae01441cab4f37393c77c07f23aede; a directory is verified against the pinned scientific-file manifest and diagnostic accounting. Modes: both (default), stability, decomposition, verify. Verify mode runs only the two Python evidence audits, without Node. Every invocation needs a new output directory. Completed JSON outputs are retained if a later stage fails; a run-receipt.json is produced only after every requested stage and scope check succeeds. Use the receipt to distinguish a completed run from partial outputs. Its file hashes cover the emitted evidence. No automatic network access, model promotion or change to the experimental selection is performed by the runner.

Both native workflows now invoke the same runner with their respective modes. The existing scientific report names and checks remain intact, with an additional receipt and stored-evidence audit. The ZIP is checked before extraction; archive membership and member size/path bounds are enforced, and files are written exclusively to a temporary directory. This runner is specific to the frozen screening artifact, not arbitrary future experiments.

## Verified execution and remaining blockers

Merged #243 at 0811470c9ca08996a1105ebcce52755638633042. At initial inspection #242 repaired native stability/decomposition runs 52850164165 and 52850164092, #243 stability run 52851072239, and #241 external acceptability run 52849502139 were queued. The original #240 decomposition job 163600375776 failed in the combined Node test step on the same integer-only serializer error already addressed by #242; all three decomposition-specific tests passed. No native replay was reached.

Local Python execution on the actual cached ZIP successfully verified both evidence reports. Receipt SHA-256 aa4084333d38111061d090f63253759fade10d8a5667d51a502e3cd97238ecae; replay JSON SHA-256 55a729977e027b90caf7686593d72aa08c02bfcfa044433c7bd900ad7ac4ca1c; stored audit JSON SHA-256 802775b6b7dcd83b2c42cd53795417f6522a509ab3d97b17f44bc9336231bfd8. These match the previously verified report digests. All three new local runner tests passed (wrong ZIP/refusal to overwrite, failed subprocess not publishing partial JSON, verify-only mode without Node). Git blob hashes of the executed files match the committed runner 7daf671637263d5d621fdc589ae7e3206888493f and test fb879ee28644eed72467f4dccf8ab6c012d21752. Both locally executed existing auditors match the merged source blobs 7b3cfcfef36e389eb21e0e27d5bf328ea795143d and 793c4b7a5c6e68e20a4b242dff5778516f5197e1.

Native execution was not performed locally: the complete repository is not mounted in the analysis environment and GitHub cannot be reached directly from its shell. CI execution of the updated wrapper and the native outcomes remain unverified. No claim of new scientific performance or native qualification.

## Dated provenance

Internal execution maintenance; no new scientific method or external literature claim. Inspected exact merged workflows, existing diagnostics and verifiers, original #240 job log at https://github.com/kieransimkin/ByteFables/actions/runs/52848628185/job/163600375776, pinned cache archive and existing report digests. Existing research provenance remains authoritative. No new figure needed for runner integration; scientific design and measured results are unchanged.
