# Compact23 matched delayed recall pilot

This is an offline research protocol, not a completed human study.
Use only public synthetic payloads. The frozen 23-word minimized-mixed
genome and previous 24-word baseline both come from successful run
51981473040. Both use 32-bit checksums. No new vocabulary, grammar,
ranking or checksum changes.

## Prepare

Download the original mnemonic-descriptive-pair-research artifact
from [run 51981473040](https://github.com/kieransimkin/ByteFables/actions/runs/51981473040).
Unpack to frozen-input and run:

    node experiments/mnemonic/compact23-recall.mjs prepare frozen-input recall-pilot 4

Four cohorts yield 32 anonymous slots and 128 assigned story exposures.
This is a feasibility pilot size, not a statistically powered sample-size
claim. Each cohort has four synthetic payloads, each encoded by both
codecs. Eight counterbalanced forms rotate the four items through every
position and assign each item to each codec once in each position.
Each participant studies exactly two stories per codec and never sees
both representations of the same payload. Different cohorts get distinct
payloads. Assign volunteers to unused slots in a randomized order recorded
before learning; do not let them choose forms based on story content.

Keep researcher-only/study-key.json local and separate from participant
packets. Distribute only each participant's own learning file. Give
the recall file separately after learning, without the answer key or
learning text. Neither participant file contains payloads or codec names;
word length and structure may nevertheless reveal which treatment it is.

## Procedure

Recruit consenting adult volunteers; participation and withdrawal are
voluntary. Do not collect names, contact details, real mnemonic phrases,
private information or actual secret material in the study files.
Obtain any appropriate ethics approval before formal human research.
Use the same device/medium and quiet setting across treatments, as far
as practical. Study each story for 120 seconds in the assigned order;
rate coherence, familiarity and vividness on 0–4 ordinal scales at learning.
Use a separately recorded ratings-only sheet to transfer ratings later
without revealing the stories. Do not copy, rehearse after the session,
or revisit any item. Record end of learning and start/end of delayed
recall in UTC. At 24 hours (predeclared eligibility window 22–26 hours),
enter all remembered stories in their original item order without the
source or decoder. Record protocol adherence honestly. Null is missing;
an empty string is an attempted response with zero recalled words.

Keep original response files locally and share only aggregate statistics
unless participants explicitly consent to sharing their anonymous text.
No automatic recruitment, submission, or participant data collection.

## Score

    node experiments/mnemonic/compact23-recall.mjs score frozen-input summary.json recall-pilot/researcher-only/study-key.json participant-responses/*.json

The scorer reconstructs the frozen deterministic study key, rejects
duplicate slots and mismatched assignments, reports eligible and
all-submitted denominators separately, and reports incomplete/late
participants instead of silently deleting them. Primary descriptive
endpoint: exact ordered word recall at eligible delayed recall.
Secondary outcomes: exact canonical text, strict byte recovery,
normalized words-only byte recovery, word-level Levenshtein error rate,
wrong-payload acceptance and subjective ordinal rating means.
Case and punctuation are ignored only in the ordered-word metric;
the words-only decoder accepts normalized letters/whitespace/periods
and still requires exact recovery, without checksum-guided correction.

Report the participant-level mean difference (23 minus 24) only for
eligible participants who attempted all four items. Keep missing
participants and skipped items visible in denominators. The summary also
contains de-identified item-level `observations` with cohort, pseudonymous
slot and item IDs, codec, position, delay, eligibility, ratings and scoring
outcomes. It deliberately excludes free-text responses and payloads, so the
rows can support a preregistered participant/item/content-cohort model
without exporting the submitted stories. Timing and
adherence are self-reported. No p-value, superiority claim, or formal
power claim is generated. The pilot can inform a future preregistered,
larger study that accounts for repeated participants and shared items,
attrition, and treatment-identifiability. This is neither a security
audit nor evidence for secret or wallet backup suitability.

## Confirmatory design planning

The four-cohort packet set remains a feasibility pilot, not a powered human study. Before recruiting a larger sample, review the [Monte Carlo design sensitivity and non-inferiority analysis plan](memorable-mnemonic-compact23-recall-power-v1.md). Its 5, 10 and 15 percentage-point margins are scenarios only; the margin and confirmatory estimand must be fixed before recruitment. The simulation uses synthetic assumptions and is not a human result or final sample-size justification.

## Verification

    node --test tests/mnemonic-compact23-recall.test.mjs

Unit tests use synthetic toy codecs and simulated submissions to verify
counterbalancing, answer-key isolation, independent recovery metrics,
missing data, late responses and duplicate rejection. Simulated
submissions are not human evidence. Actual frozen-genome packet generation
and human participation remain to be exercised separately.
