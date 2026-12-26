# Compact23 payload-unique recovery: evidence and residual risk

**Status:** research qualification, not a production cryptographic specification.

## What passed

The frozen genome is
\`b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117\`.
PR #66 merged as \`0205d00ce94fab5820ec1f9bd622d5131b5549e8\`.

- Independent ambiguity replay: [run 51985811234](https://github.com/kieransimkin/ByteFables/actions/runs/51985811234). Replayed 1,010,696 original test cases. There were 284 ambiguous word-only sequences, each with exactly two grammatical parses. All 284 were resolvable by one explicit boundary marker if grammar-only recovery were required.
- Independent rank/checksum audit: 568 interpretations comprised 284 valid original payloads, 220 checksum failures and 64 ranks outside the spread image. There were zero competing valid payloads in this sample.
- Payload-unique decoder and mutation regression: [run 51990209127](https://github.com/kieransimkin/ByteFables/actions/runs/51990209127), successful. It recovered all 284 ambiguous originals and found no second distinct payload. It also rejected 120,000 deterministic corruption cases: 20,000 each of canonical substitution, clause transposition, word-only substitution, omission, insertion and adjacent word transposition. No mutation was newly accepted, accepted as the original payload, or accepted as a wrong payload.
- The decoder enumerates every grammar parse up to a hard 1,024-parse budget. It returns bytes only when all parses have been examined and exactly one distinct payload survives the unchanged rank-image and checksum decoder. It rejects zero candidates, multiple distinct candidates, malformed input and budget exhaustion. It does not use a partial search or choose the first valid parse.

These are finite public synthetic fixtures. The 120,000 corruption cases are not a representative distribution of human transcription errors and do not establish a false-acceptance probability. The expanded [run 51991251481](https://github.com/kieransimkin/ByteFables/actions/runs/51991251481) also recovered 2,000 independently generated payloads at each supported width (32, 33, 256 and 264 bytes), 8,000 total, with one grammar parse per sample and no budget exhaustion.

## Why this is not a global injectivity proof

The checksum is the first 32 bits of a domain-separated SHA-256 digest:
\`SHA256("BFL/0:" + genomeId || payload)[0:4]\`.
It detects many accidental changes but is not authentication and cannot prove that every alternate grammatical parse is invalid for every possible payload.

For a 23-word string parsed into clauses of length two or three, the number of possible segmentations is bounded by the number of compositions of 23 using 2 and 3:
\`f(0)=1; f(1)=0; f(n)=f(n-2)+f(n-3)\`.
This gives \`f(23)=265\`, hence at most 264 alternative parses for a particular word sequence before grammar restrictions. Under a random-oracle model for the 32-bit checksum, a conservative union bound for at least one distinct alternative payload candidate passing the checksum is at most \`264 / 2^32 = 6.14672899e-8\` conditional on a sequence with multiple parses. This is a model-based bound, not a measured rate, cryptographic proof, or guarantee about the real SHA-256-derived candidates. Some candidate parses are also rejected by rank-image membership before checksum evaluation.

The measured ambiguity incidence, 284 / 1,010,696, is only an observation on the specific public synthetic corpus. It must not be multiplied by the model-based bound and presented as a proven per-secret failure probability.

The decoder's safe behaviour is therefore important: if two distinct payloads survive, it returns an ambiguity error rather than guessing. This prevents silent mis-recovery by this adapter, but an extremely rare valid entropy value could be unresolvable without additional boundary information. No claim of universal punctuation-free injectivity is made.

## Capacity limits at 256-bit entropy

The frozen 32-byte payload construction uses a 288-bit frame: 256 payload bits plus 32 checksum bits. Its 23-word grammar capacity is exactly:

- Rank capacity: \`664413710674203021126650156976666524670464885469972848648525846019472185840022449715200\`
- Frame space: \`2^288 = 497323236409786642155382248146820840100456150797347717440463976893159497012533375533056\`
- \`log2(capacity) = 288.4178980050126\` bits
- Spare capacity above the frame space: \`0.4178980050126\` bits

Consequently, a 33-bit checksum would require a 289-bit frame and does not fit the current 23-word capacity. There is no additional whole checksum bit available while retaining 256-bit payloads, this grammar and the 23-word ceiling. Adding one would require more words, less payload, or a different grammar/capacity construction.

## Qualification boundaries

- The original encoder, frozen genome, canonical decoder and conservative unique-segmentation adapter remain unchanged.
- The payload-unique word-only adapter is separate and experimental.
- The 23-word, 256-bit case is the primary target. Each of the four supported payload widths has 2,000 additional successful random samples; these finite samples do not prove all-input recovery.
- Correctly re-encoded alternate payloads remain valid by design; the checksum is not a MAC or password.
- No genuine secrets, human recall participants, or external security review are included.
- Do not describe the codec as a universally collision-free punctuation-free secret backup until a stronger proof or adequate security argument exists.
