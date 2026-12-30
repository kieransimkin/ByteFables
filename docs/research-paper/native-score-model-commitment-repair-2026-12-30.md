# Native score model commitment repair — 30 December 2026

PR #241 merged at 21e68a54776dcdbbae3d73994587a88f06020236. The #241 external acceptability run 52849502139 and #240 native stability/decomposition runs 52848627824 and 52848628185 were queued at inspection. All four #238 checks passed. The original #239 native score stability run 52847946350 failed in job 163598019302, before artifact download or native replay.

## Failure and repair

The log shows two passing tests and one failure in the training-group model fit test: CandidateFault, schema, "Expected JSON data with integer numbers", from functional-ir.mjs canonicalJSON. The native diagnostic used that integer-only genome serializer to hash a fitted quality model, which necessarily has finite floating-point weights and hyperparameters. No failed native recovery or scientific outcome was observed because the replay step never ran.

Separate fitted-model evidence serialization from codec identity. The model-evidence-json.mjs module defines BFL-finite-model-json/1: sorted object keys, ECMAScript JSON encoding for finite numbers, ordered dense arrays, explicit unsupported/nonfinite rejection, depth bound and SHA-256 over the resulting UTF-8 text. The native stability report records the encoding identifier beside its fitted-model commitments. Genome and program identities still use the unchanged integer-only functional-ir.mjs serializer. Do not change the codec, original model training, score calculations, fixture selection, or historical report hashes.

The stability and decomposition workflows now trigger on the helper and tests, and both execute the additional regression tests. Three tests cover fractional values, deterministic order and hash changes, unsupported data rejection and preservation of the integer-only genome contract. Standalone local Node v22.16.0 assertions for serialization/hash and rejection passed on the exact helper blob ef66fb0291bca114e8700c83f7f869b507145f39 (verified against the committed Git blob). The full integrated regression suite, artifact replay and external benchmark results are still unverified. The failure and earlier pending results remain part of the evidence record.

## Dated provenance

Internal maintenance, no new research method, paper, dataset or external literature claim. Inspected the original GitHub workflow log (https://github.com/kieransimkin/ByteFables/actions/runs/52847946350/job/163598019302), functional-ir.mjs, functional-genome.mjs, original screening pilot, existing native score stability module and test, and both workflow definitions. Existing literature/source registers remain authoritative. No new figure needed for this repair; existing figures describe the unchanged research design. No promotion or new native qualification.
