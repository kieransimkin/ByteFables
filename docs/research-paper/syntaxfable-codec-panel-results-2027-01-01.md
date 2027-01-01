# Codec-panel outcomes and proposed local blinded review implementation — 1 January 2027

## Verified hosted results

PR #274 merged at 3cc53f2898b0eb827b7ca5bf46be382e76380308. Dedicated [run 53085797704](https://github.com/kieransimkin/ByteFables/actions/runs/53085797704) passed all three fixture tests, artifact reconstruction, exact recovery checks, pinned CoLA training, feature digest guards, full scoring and independent arithmetic audit. Other workflows at inspection: Research quantitative charts success, Tests success, Mnemonic lexical research success. Downloaded original artifact 18379537491 (363,001 bytes); SHA-256 matched GitHub metadata: fe7ce4f6e72619777cd43bac4e14eeaf0bb5f59a81a968773780d06e00de1c6f. Reconstructed panel SHA-256 2d27fd66508542be21bf0bc0ac2bfcb80e24127c48d55b01ce778047ad62d4a6; scores f89f7bca88290214cc2a5332f14eff06607ac0bc36ea9d1dcd1b4c2662f78c35; audit 077b5206967f5775629b8ec7ca6b870b63972352b1c6905f001cfc221d921170; environment bd9dbeac0fd568dad4394fd4fb93d0d03e0e64a1df15d2d5849b48b8d92082df. Preserve exact report and summary hashes and all 144 correlations in the [hosted ledger](syntaxfable-codec-panel-hosted-v1.json). Summary digest uses Python json.dumps with sorted keys and compact separators, including the full width/model/arm results and proxy correlations.

Separate NumPy and SciPy recomputation matched all 640 text hashes and source/score row identities, 15,360 finite score cells, constant behavior, 480 arm/model/width summaries, 960 paired summaries and 144 correlations. This checks arithmetic and source binding on downloaded outputs, not independent training, parsing or encoding. All 640 public stories are text-distinct; the fixed first four indices at each width per model give exactly 80 distinct texts. No machine score affects pilot membership. Original codec identity and recovery were verified by the hosted exporter, not separately regenerated locally.

| Arm | 256-bit coherence | 256-bit recall-distinctiveness | 256-bit semantic-distinctiveness | 264-bit coherence | 264-bit recall-distinctiveness | 264-bit semantic-distinctiveness |
|---|---:|---:|---:|---:|---:|---:|
| class-bigram | 0.025 | 0.016 | -0.108 | -0.084 | 0.056 | 0.003 |
| class-plus-skip | 0.072 | -0.017 | -0.209 | 0.029 | 0.051 | -0.035 |
| class-plus-trigram | -0.006 | 0.045 | -0.094 | 0.013 | 0.021 | -0.017 |
| class-structure | 0.030 | 0.023 | -0.144 | 0.039 | 0.033 | -0.034 |
| coarse-morph | 0.070 | -0.071 | -0.073 | 0.164 | 0.150 | 0.121 |
| coarse-pos | 0.140 | -0.060 | 0.088 | 0.163 | 0.124 | 0.190 |
| combined | 0.024 | 0.041 | -0.035 | 0.014 | -0.070 | 0.046 |
| combined-coarse | 0.137 | -0.032 | 0.055 | 0.162 | 0.116 | 0.178 |
| combined-coarse-morph | 0.064 | -0.041 | -0.101 | 0.150 | 0.136 | 0.099 |
| combined-dependency | 0.116 | 0.053 | -0.123 | 0.131 | 0.061 | 0.031 |
| combined-factor-edge | 0.105 | -0.040 | -0.085 | 0.190 | 0.145 | 0.128 |
| combined-factor-sequence | 0.083 | -0.073 | -0.075 | 0.143 | 0.154 | 0.118 |
| combined-parser | 0.082 | -0.023 | -0.103 | 0.175 | 0.140 | 0.100 |
| combined-pos | 0.056 | -0.032 | -0.104 | 0.153 | 0.132 | 0.105 |
| combined-structure | 0.051 | 0.046 | -0.121 | 0.056 | -0.022 | -0.007 |
| constant | — | — | — | — | — | — |
| dependency-edges | 0.144 | 0.035 | -0.095 | 0.186 | 0.125 | 0.059 |
| factor-morph-edge | 0.165 | -0.051 | 0.014 | 0.219 | 0.091 | 0.177 |
| factor-morph-sequence | 0.090 | -0.084 | -0.047 | 0.125 | 0.153 | 0.128 |
| lexical-bigram | 0.016 | 0.030 | -0.022 | 0.028 | -0.112 | 0.026 |
| pos-bigram | 0.097 | 0.001 | 0.011 | 0.116 | 0.106 | 0.097 |
| pos-dependency | 0.092 | -0.047 | -0.074 | 0.195 | 0.145 | 0.118 |
| pos-sequence | 0.063 | -0.064 | -0.069 | 0.170 | 0.144 | 0.130 |
| pos-trigram | 0.025 | -0.077 | -0.086 | 0.191 | 0.144 | 0.130 |

Factorized dependency edges have the highest observed coherence-proxy association at both widths (.165082 and .218865). Associations remain weak; no human construct validity, ranking-based promotion, or selection. Some associations reverse sign with width. For instance, combined fine POS has recall-distinctiveness rho −.032369 at 256 bits and +.132197 at 264 bits. Factorized edges have higher mean score than Compact23 for only one of eight GlimmerFable finalists at 256 bits and four at 264 bits, while combined fine POS has seven and eight, respectively. The two kinds of arms behave differently; neither is a proxy for observed human memory. Paired comparisons and all other score summaries remain in the exact artifact; no results hidden. Figure R141 is a signed, labeled matrix of all 144 associations (including undefined constant), not an inferential test. Visual rendering not verified in this session.

## Local review preparation

Implement the already proposed 80-slot plan in [the previous protocol](syntaxfable-codec-panel-2027-01-01.md). The executable refuses any panel whose raw bytes do not match the verified hosted panel digest. Verify the historical source hashes, full 640-slot roster, text hashes, and fixed indices 0–3 of each width and model. Group exact identical text, retaining all source slots. Only opaque reviewer IDs, whole text, proposed rubric and blank ratings leave the private manifest. HMAC-SHA256 with an independent private 32-byte key per reviewer supplies deterministic keyed item IDs and ordering with separate domains. Retain exact private original and mapping; reconstruct both during validation from the pinned public panel, rubric, approval declaration and key. Reject changed text, order, rubric, item IDs, mapping, coverage or out-of-range ratings; preserve null and uncertain separately and reuse one rating for all exact duplicates. Do not use a single aggregate quality score.

No actual packet generated. Before preparing or exposing a real packet, obtain explicit owner approval of rubric and protocol, consent procedure, governance and content screening policy. Current implementation only supports include-all-or-stop (screen before use; if unsuitable, stop and obtain a separately documented approval and version, no silent exclusions). The local approval declaration is a necessary guard, not proof that an authorized person approved the study. No external identity/consent verifier, participant UI or recruitment/dispatch is supplied. Keys, private manifests, responses and joined output must never enter Git, CI, or public storage. Output uses exclusive creation and POSIX private mode; operator must secure directory permissions and platform ACLs. Local JSON format supports manual editing only; no analysis of real judgments is supplied. Any future analysis plan must be frozen separately before actual collection.

Operator procedure after approvals: use the exact syntaxfable-codec-panel.json member of artifact 18379537491, generate an independent 32-byte random key in a protected local directory, and create a private JSON approval declaration with schema BFL-codec-review-approval/1, panelSha256 from the ledger, rubricSha256 of canonical JSON (sorted compact keys, UTF-8, ensure_ascii=False), ownerApproved, consentProcessApproved, governanceApproved, screeningPolicy include-all-or-stop and a nonempty approvalReference. Do not put approval declarations or keys in the repository. The operator must verify the approvals and participant consent independently. Commands:

```sh
python experiments/mnemonic/syntaxfable-codec-review-pilot.py prepare PANEL KEY APPROVAL PRIVATE_OUTPUT_DIR
python experiments/mnemonic/syntaxfable-codec-review-pilot.py validate PANEL KEY APPROVAL RESPONSE ORIGINAL_PACKET PRIVATE_MANIFEST JOINED_OUTPUT
```

Only share reviewer-packet.json with an authorized reviewer. Keep a private unchanged original. Ratings use integers 1–5, null or the string uncertain. No review has taken place. Five fixture-only tests cover fixed selection, duplicates, separate key/order, local approval guards and tampering, with a dedicated CI workflow that cannot dispatch or collect actual responses. New fixtures and rendering pending. A future human-rating interface may reuse this validated format. No change to frozen codecs, selection, scoring or promotion.

## Dated source register

1 January 2027: original workflow metadata and complete artifact downloaded and inspected, exact hashes above; source panel exporter and previous fixed protocol; existing references [92,93,133] for separation of judgment dimensions and contextual acceptability. No new scientific method or rating rubric beyond the already proposed design, no additional literature claims. No participant data, public review packet, new human outcomes or recall evidence.
