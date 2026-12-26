# Prefix-optimal enumerative bands and constructive evolutionary search

PR #20's real two-tier pilot (51913863987) passed with identical resumed/uninterrupted checkpoint state and scores. Four generations, 26 candidate attempts; two tournaments shortlisted 3 and 5, changed 0 parent memberships relative to cheap selection, with full masked coverage. All three retained survivors had a 41-word sampled maximum for 32-byte fixtures. This validates integration, not superior model-guided selection or human recall. The earlier 35-word wide valency bound remains the density target to beat on that language.

## Prefix-optimal size-local bands

For each of the ordered sizes n in [32,33,256,264] bytes, reserve T_n=2^(8*(n+c)) possible frame integers for c checksum bytes. Let S_n be the cumulative sum of T_i through n, and let C_n be the cumulative number of nonempty stories through the smallest word length W_n with capacity at least S_n. All counts derive from the exact declared story DFA. The existing direct global band is already optimal for these simultaneous prefix ceilings; no reversible mapping can store all arbitrary framed integers at lower simultaneous prefix bounds on the same language. Global spread can cross an earlier word boundary unnecessarily.

Choose U_last=C_last; working backwards choose U_i=min(C_i,U_(i+1)-T_(i+1)). The lower endpoint is the previous U (zero for the first band). Induction: U_i>=S_i because both C_i>=S_i and U_(i+1)-T_(i+1)>=S_i. Hence the intervals are disjoint, their widths B_i>=T_i, and their upper bounds never exceed C_i. All smaller payloads still fit at their exact minimum prefix ceiling. Within each band, map x to L_i+floor(y*B_i/T_i), where y=(a*x+b) mod T_i. Odd a is invertible modulo the power of two; inverse y=ceil((r-L_i)*T_i/B_i), reject gap ranks by reapplying the forward mapping, then inverse affine and verify the genome-bound truncated SHA256 checksum. The full AST computes bounds dynamically from the grammar; no new opaque rank primitive. Two variants: identity/suffix checksum and multiplier 65537/prefix checksum (shift 0x9e3779b9). The affine permutation is not encryption, secrecy, cryptographic randomisation or protection from length leakage.

The structural certificate matches the exact programs, independently checks capacity, disjoint intervals, size recovery, conservative arithmetic/text bounds, and equality to the minimum word ceiling for every size. It is a mathematical inverse construction check, not a proof of runtime resource sufficiency or security. A full-frame ceiling includes every checksum value, even though only one checksum per payload is valid; the benchmark reports both exact full-frame ceilings and observed valid-frame lengths. The independent 8-bit checksum controls demonstrate the different framing overhead used by BIP39's 256-bit entropy case, not equivalent BIP39 semantics or security. They are explicitly excluded from the 32-bit constructive search. All old programs and registered mappings remain unchanged.

## Constructive search and larger budgets

Opt in with --construction-search and --proposal-factor 4. The former requires --require-construction and --language-policy valency (implicit in run-tiered-evolution). Per supplied valency profile seed five variants: old global direct/spread, local-spread with 3/5-word sentence caps, local-affine with 5-word cap. This gives 15 founders for the three existing profiles; default catalogue unchanged. The constructive operators switch exact recognised programs, rotate word ranks, prune a bounded word interval, apply existing grammar/reference-language mutations, alter sentence word budgets and cross resources. No arbitrary AST growth in this mode. Every proposal still faces independent language containment, checksum strength >=32, proof recognizer and full sampled byte recovery gates. Rotating a list can substantially change encoded stories without changing the accepted language; the checksum is bound to the new genome. No automatic registration.

In constructive mode Pareto fitness uses exact full-frame maxima for all four payload sizes, not the fixture-only sampled word maximum. Other objectives are unchanged. Every generation reports proposal, deduplicated staged and qualified offspring counts. Proposal-factor is 1..4 (maximum 128 proposals for 32 parents), bound in the checkpoint. The experiment keeps previous default proposal-factor 2 and default arbitrary AST search; new opt-in mode narrows search to known inverse constructions. Prior engine checkpoints must not be resumed across changed fingerprints.

The dedicated CI workflow reuses the same frozen corpus and models as PR #20. Compare all 15 full-checksum seeds and three separate shorter-checksum controls. Run matched 12-generation cheap pilots, 6 parents x 4 proposals each, 288 mutation attempts per arm, with midpoint restore. This is a single-seed combined ablation of founders/operators/exact-bound objective, not an isolated causal estimate. Then run a 12-generation transformer-guided constructive pilot with four scheduled tournaments, same 288 mutation proposal budget. Report exact ceilings, counts, retained schemes, expensive held-out scores and how often tournaments change parent membership. Larger experiments should repeat across seeds and use independent human judgement. No density improvement is assumed merely because the new mapping is optimal on its declared language; genuinely beating the 24-word target at the same checksum requires more capacity or a different grammar.

~~~sh
node experiments/mnemonic/run-tiered-evolution.mjs \
  --checkpoint expanded-tier.json --generations 1000 --workers 8 \
  --ensemble-model specialist-ensemble.json \
  --minilm-onnx pretrained/model.onnx --minilm-tokenizer pretrained/tokenizer.json \
  --corpus-packs valency-packs.json --lexical-evidence lexical-evidence.json \
  --construction-search --proposal-factor 4 --population 12 \
  --tier-every 5 --tier-limit 24 --mode absurd \
  --objectives absurd,coherent,vivid,familiarity,phonetic --report expanded-tier-report.json
~~~

Use identical pinned files on resume. Public synthetic only. Model inference remains entirely outside the decoder.
