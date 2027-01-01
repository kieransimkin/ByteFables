# Local reviewer session workflow — 1 January 2027

PR #280 merged at fdbeac89c209f43adc7982184e6ad0e81fbf910a. [Review workflow 53088523359](https://github.com/kieransimkin/ByteFables/actions/runs/53088523359) passed public-input readiness job 164394432631 and synthetic-fixtures job 164394432708, including all five archive tests. Workflow states at final inspection: SyntaxFable review pilot fixtures success, Research quantitative charts success, Tests success, Mnemonic lexical research success. Downloaded artifact 18381311154 (1,547 bytes); SHA-256 e730705536321bd4b72685fbfd921f9868dd5534ed077ed0bf693940254d9748 independently matched GitHub metadata. Readiness member SHA-256 cfb416f2d48e8a36d7755a08435ebc9613b6165224f690298678723a5269c69b exactly matches historical receipt. Archive-import receipt SHA-256 c0039f7b1a34cdab1ac7cdecf3a9cece87c77104941db9c2f30d30c7af573e4d; hosted repacked ZIP SHA-256 7e14a318280d08b3ef907df13e37c04a2aa7297f7d083b6f4d054a46321fa0b2. All four member hashes in the receipt match the pinned original, while originalArchiveMatched is false as expected for a different ZIP container. This independently verifies the receipt bytes, not a separate hosted repack execution. No approval, packet generation or ratings recorded.

## Operator convenience

Use the already fixed public archive, rubric, score report and analysis plan; no change to sample, ratings, estimators, or frozen scoring. New local wrapper reduces repeated file arguments. After actual approvals have been obtained and the version 2 local declaration completed (see readiness record), run from the repository root:

```sh
python experiments/mnemonic/run-syntaxfable-review-session.py prepare ARCHIVE.zip APPROVAL.json /path/outside/repository/session
```

The target must be new and outside the repository. The command verifies the archive and exact historical readiness scope, rejects invalid approval before key creation, generates an independent 32-byte key, and creates:
- reviewer/: codec-review.html and reviewer-packet.json only. Share only this directory after confirming actual authorization and participant consent. Keep a local original; the packet exposes no model identity or scores beyond what could be inferred from public texts.
- private/: original public archive, key, declared approval, original packet, private mapping, and an initially empty results directory. Never share these files, commit them to Git, or place them in CI. The operator is responsible for secure local storage and appropriate Windows ACLs; POSIX directory/file modes are restrictive. The command does not verify actual consent or external approval.

The reviewer opens the local HTML, loads the packet and exports a response. After receiving the response privately, run:

```sh
python experiments/mnemonic/run-syntaxfable-review-session.py analyze /path/outside/repository/session RESPONSE.json first
```

The wrapper verifies the archive again, rederives the exact original packet and mapping from the private key and declaration, checks response identity and invokes the unchanged fixed analysis functions. Saves the exact response bytes, analysis and private receipt in private/results/first. Counts all 320 possible dimension ratings as numeric, uncertain or missing. Partial responses are allowed under the frozen analysis plan; give later revisions new labels rather than replacing an earlier response. The label is restricted to a simple filename-safe token. A new result directory is required; no overwriting or automatic publication. Only a non-statistical completion receipt is printed. A local authorized operator must decide which returned revision is final before any reporting. No claims of consent verification, human recall or model selection.

Three new fixture tests use fabricated stories and scores, test invalid approval before key creation, separation of reviewer/private files, validated response analysis, independent result revisions, tampering and path rejection. They mock archive inputs at the session boundary; the existing exact archive and browser integration tests cover those other components separately. New wrapper tests pending hosted execution. No real reviewer session, actual approval or participant data created. No changes to the research protocol, scorer, codec or model.

## Source register

1 January 2027: original #280 workflow/job records and downloaded artifact 18381311154, existing fixed public input, readiness, rubric, analysis and preservation ledgers. Engineering integration only; no new scientific method or literature claim.
