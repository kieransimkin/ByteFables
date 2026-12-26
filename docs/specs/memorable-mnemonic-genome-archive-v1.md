# Lossless genome archives and ordered-list interning

The repaired v7 benchmark passed and reached 25/23 words (32/8 checksum bits). The independent v8 fusion benchmark passed and reached 24/22 words with 24,028,583 two-word paths and 294.220905 bits through 24 words. These are hybrid caption/clause/design-label results, not sentence-only claims or human-memory evidence. The exact two-word threshold with other classes fixed is 16,772,091, leaving a 7,256,492-path reserve for future selective quality pruning. See manuscript revision 0.8 for measured negative findings as well as capacity.

## Representation

The original BFL/0 and BFL/0-expanded formats, canonical JSON hashes, rank orders and checksum behavior remain unchanged. The counted compiler interns identical ordered word arrays and their word-index maps within a single compilation, after validating every outgoing token. It does not share mutable caller arrays. Lists with different orders remain separate. This reduces duplicate retained structures for exactly equal lists; it does not remove distinct overlapping list entries, change interpreter fuel, or relax token budgets.

BFL-genome-archive/1 is a separate transport format, not a candidate schema. It uses a sorted unique word dictionary, list IDs with singleton dictionary indices and contiguous ascending runs, and graph edges referring to ordered lists. Reversed/permuted lists are preserved. Unpacking reconstructs the original expanded graph and validates canonical JSON length and SHA-256 before compilation. Run bounds, dictionary uniqueness, node/edge counts, expanded token occurrences, and original size bounds are checked before materialization; the digest provides integrity checking, not authentication. The original graph must satisfy the existing compiler and schema checks. No previous genome ID changes. The archive is not yet used by evolutionary checkpoint or worker transport.

~~~sh
node experiments/mnemonic/genome-archive-cli.mjs pack genome.json genome.archive.json
node experiments/mnemonic/genome-archive-cli.mjs unpack genome.archive.json restored.json
~~~

Use separate input/output files. The CLI accepts research genomes, not private payloads. Existing decoder entry points continue to receive normal genome objects.

## Validation

Unit fixtures test exact rank order including reverse-order lists, mutation isolation, canonical archive identity, certificate equality, all four payload widths, a >1 MB repeated-list genome, and invalid dictionary/list/size/digest references. The real workflow downloads the completed v7 and v8 source artifacts, builds each distinct full-checksum profile with its original resource schema, exports archives, compares canonical JSON and gzip sizes, and checks exact genome IDs, construction certificates, fixed-boundary outputs, encode fuel and recovery. Timings are observational only. The general CI and archive study must pass before claiming measured real-corpus storage results; there is no new density claim from storage changes. No human ratings, production registration or security qualification.
