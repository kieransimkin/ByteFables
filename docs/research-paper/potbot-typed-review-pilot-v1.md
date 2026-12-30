# Typed rewrite review packet pilot — 30 December 2026

Follows [the qualification integration](potbot-qualified-rewrite-integration-v1.md). This is an engineering acceptance step for the existing typed-selector contract, not a new benchmark qualification or a new codec.

## Cohort and review procedure

Twelve original synthetic operational clauses cover the twelve actions in the [exact upstream renderer](https://github.com/Synsphere/Potbot/blob/0fa296e0cce05f1df0afa101e50ae44191225e0c/src/potbot/models/controlled_selector.py). Three families each use will/exactly/if, must/all/only if, may/at most/unless and must not/exactly/if. This gives a planned 36 + 24 + 36 + 18 = 114 legal renderings, including 12 canonical sources, subject to the pinned-renderer integration check. The families are a small convenience pilot, not a statistically representative sample; overlap with upstream qualification material has not been independently audited. No real secrets or participant material.

For each packet, inspect the source frame, canonical text and every legal rendering. Check actor, action and lexical equivalence, object, quantity and quantifier, modal/negation scope, temporal relation and condition direction/scope. Check naturalness separately in the reason. Mark each rendering accept, reject or uncertain with a concrete rationale. Do not interpret lack of a rejection as acceptance; if any item is rejected or uncertain, retain the packet and decisions but do not admit that source. Do not edit the packet to remove inconvenient plans. A revised source needs a separately versioned packet. The reviewer must be independent of the source author; use the host's independently established identity and review evidence. Never use the test-only verifier or fill in decisions automatically.

## Running the export

With a separately verified checkout of the exact upstream commit:

```sh
PYTHONPATH=/path/to/Potbot/src python experiments/mnemonic/potbot-typed-review-packets.py > typed-review-packets.json
PYTHONPATH=/path/to/Potbot/src python -m unittest discover -s tests/potbot-integration -p test_typed_review_packets.py -v
```

The export contains exact upstream source/rendering commitments, all plans and an entirely blank review template per family. The review binds the full packet digest. Import checks the packet against regeneration, every decision in order, provenance fields and an externally supplied trusted independent-review verifier. No verifier is bundled for operational use. A true return value by itself is not evidence of reviewer independence: the host must actually validate the evidence before trusting the result. The review artifact remains separate from source commitments. There is no model dispatch, admission, live observation or fallback.

The returned ReviewedRewriteSource is only the input to the existing bridge; exact profile/runtime and admission requirements remain unchanged. The pilot tests use fabricated acceptance decisions and a mocked verifier solely to exercise the gate. CI imports the actual pinned upstream source without installing Potbot or running a model; this does not establish wheel packaging or live native compatibility. CI also exports two packets files, compares their bytes and publishes the unreviewed cohort. No independent reviews, measured rewrite outputs, recall results, or matched model comparisons exist yet. Next step: actual independent review and evidence binding, followed by separately admitted exact-profile trials on accepted sources, retaining failures and reporting the two profile arms separately.
