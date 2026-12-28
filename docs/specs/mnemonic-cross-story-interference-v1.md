# Cross-story interference diagnostics (exploratory v1)

The published word-list work [65–67] motivates measuring possible intrusions from other learned stories, while distinguishing cue usefulness from interference. Repetition may help recall and still induce prior-list intrusions [65]; one classic study found no extra formal-similarity effect within material class [66]. Distinctive encoding strategies may reduce interference [67]. None validates our surface metrics as recall probabilities.

## Stimulus census

Compare each unordered pair of distinct public payload groups within the same split, never a matched pair of different encodings of one payload. Same-codec pairs and both mixed-codec orientations are separate. Record shared distinct word types, shared exact period-delimited clause types, and the count of equal-length clause occurrence pairs differing in exactly one token. Also report the mean of the two directed proportions of word occurrences whose type appears in the other story, and its complement (surface distinctiveness). These are deliberately exact, transparent surface measures: no stemming, fuzzy matching, synonym inference, learned weights or arbitrary punctuation stripping. They do not measure semantic or phonetic similarity, grammar reachability or observed interference. Repeated words may also act as useful narrative anchors.

The original verified public fixture bank produces the [committed independent Python counts](../research-paper/cross-story-overlap-results-v1.json); CI reproduces them with the JS implementation. These descriptive holdout counts are not used to tune candidates. A second census recreates the frozen three-cohort, eight-item planned pilot via the original builder, and reports overlap per exposure pair by codec and learning-position lag. A story pair can occur in multiple forms; these are planned repeated exposures, not independent samples or actual participant enrolments. No allocation, primary endpoint or study stimulus changes.

## Possible-source classifier

For a target item, use only the same planned form. For each returned word occurrence and each explicitly period-delimited segment, first check membership anywhere in the target. Target membership takes precedence over donors, even if the word is misplaced or repeated. For non-target items count exact matches in earlier learning stories only, later only, both directions, or nowhere in this form, plus unique vs multiple possible donor stories. No donor identity or text is returned. A target member is not necessarily correct; a donor match does not prove a memory source. The approach deliberately does not do alignment, semantic attribution, decoding or guesswork. Missing, blank and unsupported input are separately labelled; never silently strip digits, accents or punctuation other than the declared separators. Segment counts depend on supplied periods and are not inferred clause boundaries.

The classifier is a pure offline analysis primitive, not wired into participant scoring, online service or preregistered endpoints. Future human-data use requires separate approval and retention/privacy review. Tests use invented public examples only. No real secrets, participant responses or new human outcomes are used. Proposed future studies can manipulate inter-story similarity, cues and exposure order independently of codec and compare independently judged intrusions with actual recall errors. Compare held-out constructions and capacity before considering an opt-in batch-level objective. Do not force per-payload thematic separation, rerank an existing codec, or optimize exclusively against these sparse surface counts. Missing-word recovery remains deferred; model-based paraphrase and narrative evidence is pending.

Replay:
```sh
node experiments/mnemonic/benchmark-cross-story-interference.mjs frozen-input paraphrase-bank.json > interference.json
```
