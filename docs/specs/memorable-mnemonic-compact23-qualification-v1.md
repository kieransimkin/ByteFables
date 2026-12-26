# Frozen Compact23 qualification v1

**Research only, public synthetic fixtures.** The designated candidate is
`minimized-mixed` from [completed v10 run 51981473040](https://github.com/kieransimkin/ByteFables/actions/runs/51981473040),
genome ID `b1ad50b6012e86e34be2640263f71c61072343097f49f2694a95c284a7f5b117`.
The source run reported construction verification, reference-language qualification,
and 192 held-out uniquely segmented recoveries, with zero observed ambiguities.
It retained a 32-bit genome-bound checksum and certified ceilings of 23, 24,
163 and 168 words for 32, 33, 256 and 264 **bytes**, respectively.
No changes to vocabulary, grammar, rank mapping, checksum or decoder are made
by this milestone. In particular the 23-word ceiling applies to 256 bits,
not 264 bits. Punctuation-free decoding is conditional on unique segmentation.

## Reproducible qualification

Download the artifact `mnemonic-descriptive-pair-research` from that exact
source run, unpack into a directory, and keep the original genome/archive,
report, lexical evidence, provenance and attribution together. This is a
time-limited GitHub Actions artifact; retain a local archival copy before
expiry. The runner refuses a different compiled ID, unsuccessful prior
qualification, unexpected certified ceilings or archive mismatch. It does
not run a vocabulary builder. Run with Node 20 or 22:

    node experiments/mnemonic/qualify-compact23.mjs shard frozen-input shard-0 0

The dedicated workflow executes 20 disjoint index ranges of 50,000 SHA-256
counter-derived 32-byte public fixtures (one million total), and 100 additional
fixtures per shard for each other supported byte width. Shard zero tests
zero, all ones, alternating bit patterns, and each single-bit modification
of a deterministic base at every supported width. All these cases require
exact canonical recovery, the certified word ceiling, and distinct clauses.
Unpunctuated inputs must recover the identical canonical sentence/payload
if uniquely segmented, or explicitly reject ambiguity. Any invalid parse of
an encoded story is a failure. No checksum-guided guessing is permitted.

Every 50th primary fixture receives deterministic word substitution, word
deletion, insertion and adjacent transposition tests on word-only input,
plus canonical substitution and clause transposition. Record per-class
denominators and observed acceptance; unexpected acceptance fails this
finite experimental gate. These mutations are not uniform random errors,
do not establish a checksum false-acceptance probability, and cannot establish
authentication. Zero observed errors or ambiguities is not a universal proof.
Every shard produces the same 12 public golden vectors (cross-process and
cross-Node reproducibility, not a separately written decoder implementation).
Reports retain per-operation elapsed time, peak process RSS, structure
statistics, progress and the first failing fixture. Timings include the
instrumented call and reflect the specific CI runner, not an end-user SLA.

The aggregate job requires all 20 successful reports, exact index ranges,
counts, agreement on vector digest and zero unexpected acceptances. Shard
reports are uploaded even on failure; incomplete runs never count as passes.
Locally gather outputs under directories named compact23-shard-0 through
compact23-shard-19 and run:

    node experiments/mnemonic/qualify-compact23.mjs aggregate qualification-shards summary

## Linguistic qualification (separate gates)

Shard zero exports 128 independently sampled stories and evaluates frozen
lexical evidence and the repository's existing labelled quality proxy for
coherence, familiarity and vividness. No trained model is used to decode.
Scores are proxy values, not human ratings, and are not part of the
mathematical reversibility proof.

For human review, present randomized anonymous stories without revealing
payloads or generation method. Include a matched prior Compact control in
a separately administered experiment; balance order across participants,
record language background and prior exposure, and ask separately about
coherence, familiarity and vividness. Measure actual verbatim ordered-word
recall after a fixed delay (e.g. 24 hours), punctuation recovery, edit
distance and exact decoded-byte recovery; report participant and item
denominators, uncertainty and missing follow-ups. A subjective rating is not
a recall measurement. No participants or measurements are claimed here.

## Status

The reference result above is measured. The million-case run, cross-process
golden vectors, mutation tests, proxy scores and performance measurements
are pending successful execution of the new workflow. Human recall and security review remain separate, unpassed gates. Independent
implementation interoperability passed (see measured result below). No secret or wallet-backup promotion.

This supersedes further vocabulary expansion as the active Compact milestone.


## Independent interoperability gate

The separately implemented Python reference (standard library only) accepts
only the pinned genome identity. It does not import or invoke the TypeScript
codec, interpreter, grammar compiler, or ranking primitives. It computes
exact-width suffix counts from the ordered graph, then lexicographic partial
permutation ranks within count groups in increasing short-clause count.
Class patterns are ranked lexicographically (two words before three), with
the short and long clause ranks as the next two mixed-radix digits.
For each width, total capacity is the sum over admissible (a,b) with
2a+3b=W of binomial(a+b,a) * P(A,a) * P(B,b).

The frame is the first four SHA-256 bytes of ASCII("BFL/0:" + genome ID)
concatenated with the payload, followed by the payload. Interpret the
frame as a big-endian integer x. Its rank is floor(x*C/T), where C is the
capacity and T = 2^(8*(payload bytes+4)). Inverse uses ceil(rank*T/C),
requires exact forward membership, and checks the four checksum bytes.
A separate recursive parser counts grammatical segmentations saturated
at two; it does not use the checksum to disambiguate.

CI enumerates small combinatorial domains against explicit ordered lists
and checks a toy grammar. It then exports 260 vectors per supported byte
width from the existing TypeScript implementation (four boundaries and
256 domain-separated SHA-256 samples). Python must produce the identical
canonical sentence, recover the identical bytes, and agree on punctuation-
free segmentation for every one of the 1,040 vectors. The workflow retains
the vectors and report; successful execution is required before claiming
independent interoperability. The reference is research-only, not a
general genome loader, security audit or a production wallet tool.


## Measured interoperability

Main-branch run [51983965970](https://github.com/kieransimkin/ByteFables/actions/runs/51983965970)
completed successfully on 26 December 2026. Python's independent combinatorial
self-tests passed. Both implementations agreed on all 1,040 encoded sentences,
decoded payloads, and unique punctuation-free segmentations (260 per byte
width); no ambiguity was observed. The vector file SHA-256 is
`f8af9db823926a02d079c521d5b6fa385c66071892bc9502f58b47c5bda46f3c`.
This is finite interoperability evidence, not a universal segmentation proof.

## Structured negative qualification

The independent Python implementation constructs 64 grammatical, in-image
ranks per width with deliberately incorrect checksum bytes; the exact
inverse must recover the malformed frame and then reject its checksum.
It constructs another 64 off-image ranks per width when C>T, explicitly
verifying that the inverse rounded rank fails forward membership.
It also tests 16 examples per width of each of five categories: repeated
clauses, lowercase canonical input, double spaces, missing final periods,
and unknown initial words. Both canonical decoders must reject every
negative fixture. The optional words-only adapter is evaluated separately
against the Python parser; some formatting mutations are intentionally
recoverable there. Four positive alternate-payload witnesses demonstrate
that a correctly re-encoded different public payload is accepted, as it
must be: the checksum is unkeyed and cannot provide authenticity.

The exact canonical codeword count is 2^(8*size), while the image of the
injective frame map has 2^(8*(size+4)) ranks. Thus exactly 1 in 2^32 of
uniformly sampled frame values has the correct checksum. Among uniformly
sampled grammatical distinct-clause ranks, the valid-codeword fraction
is 2^(8*size)/C. Neither result describes the probability of arbitrary
natural transcription errors, targeted modification, or accepted
punctuation-free strings. The suite records C, image size, and off-image
count explicitly. CI execution of the new negative suite is pending;
no external audit or production security claim.


## Payload-unique punctuation-free recovery (experimental)

The independent [ambiguity replay](https://github.com/kieransimkin/ByteFables/actions/runs/51985811234)
reproduced all 1,010,696 canonical cases, including 284 grammatical ambiguities,
all in 32-byte primary fixtures. Every ambiguous case has two grammatical
segmentations and can be uniquely segmented with one explicit boundary mark.
However, grammatical uniqueness is stronger than necessary for payload recovery.

An independent local audit of all 284 witnesses, using the frozen grammar,
distinct-clause rank, spread-image membership test and genome-bound checksum,
found 284 valid interpretations, 220 checksum failures, 64 off-image ranks,
and zero competing valid payloads. Thus every original word sequence in the
completed stress population has exactly one demonstrated valid payload; this
does not prove injectivity on the entire 256-bit or other payload domains.

The separate experimental payload-unique adapter enumerates all possible
grammatical parses, passes each canonical candidate to the unchanged decoder,
and returns bytes only if exactly one distinct payload survives. If there are
zero survivors, multiple distinct survivors, invalid syntax, or more than 1,024
possible parses, recovery fails closed. The bounded path count is computed
before any candidate decoding; no partial enumeration can return a payload.
The original conservative adapter remains available unchanged.

The new qualification workflow independently repeats the 568-interpretation
classification and checks the adapter on the 284 witnesses. It separately
repeats all 120,000 original mutations and compares old and new acceptance,
reporting same-payload and wrong-payload acceptance independently. Any
observed mutation acceptance fails this finite qualification gate. This does
not imply a bound on arbitrary errors or provide authentication: valid
alternate payloads may be substituted, and testing multiple candidate frames
can increase false acceptance under some error distributions. No claim of
production secret-backup suitability is made. The payload-unique adapter passed CI in [run 51990209127](https://github.com/kieransimkin/ByteFables/actions/runs/51990209127): all 284 ambiguous fixtures recovered the original payload; all 120,000 deterministic mutation cases were rejected. This remains finite synthetic evidence, not a proof of global injectivity. See [the residual-risk note](compact23-payload-uniqueness-risk.md). A follow-up [run 51991251481](https://github.com/kieransimkin/ByteFables/actions/runs/51991251481) also recovered 2,000 samples at each supported payload width (32, 33, 256 and 264 bytes), with one grammar parse per sample.
