# Fixed-discount interpolated Kneser–Ney and fresh-book holdout — 30 December 2026

Follows the [exploratory smoothing comparison](potbot-external-ngram-smoothing-comparison-v1.md). Continuation-count smoothing is established prior work [101,103]; this implementation uses one fixed discount (0.75), not modified Kneser–Ney with multiple count-dependent discounts. No tuning, model promotion or change to an approved human protocol.

## Frozen method and new evaluation text

Retain Austen training, Dickens development and Doyle previously observed test. Add H. G. Wells, The Time Machine (1895), Project Gutenberg eBook 35 [104], GITenberg commit 154a5c628743bd7d35d1af0fc4bcc017f0e111e1, path 35.txt, Git blob 274f8365792e456d976f64578a4b3a71502db45e, ASCII. The source is catalogued as US public domain; no raw text or model counts are distributed by the experiment. The file identity, character range and unique Gutenberg boundary markers were checked before scoring. Code specifying corpus role, fixed discount and all four comparator arms was committed at a353e836e3b278f63847806ecdf2705e8cb602b2 before the fresh-book scores were computed. This is one new historical-fiction book, not representative modern English or a formal independent replication study.

Use the original train-only vocabulary, punctuation segmentation, normalized exact duplicate exclusions in train/development/test/fresh order, and pilot-match exclusion. No near-duplicate claim. For highest order use ordinary counts. For lower bigram order in the trigram model, count distinct left contexts of each trigram suffix; lower unigram probability is the number of distinct left contexts of a token divided by the number of bigram types. For seen contexts interpolate with D=0.75, (max(c-D,0)+D*T*p_lower)/N, where N is the relevant context count and T the number of observed next-token types. Unseen contexts back off. Two BOS markers and EOS are handled as in the previous model; BOS is never predicted. Require nonzero continuation mass for mapped UNK; every vocabulary item in the actual training corpus has positive continuation mass. The common add-one unigram comparator remains unchanged; it is not the KN recursion base. Both bigram and trigram variants are compared to fixed, Witten–Bell and ordinary absolute discount smoothing; all eight rows retained.

## Independent decoded-text calculation (completed)

Fetched all four pinned files through the GitHub connector; returned blob metadata matched. A separate JavaScript calculation used the original tokenizer and deduplication order and found zero matches to the twelve known pilot condition phrases (which occur in each rendering of their respective family in the previously audited frozen export). It did not independently rehash the raw bytes. New CI verifies raw blobs, uses the actual frozen pilot renderings for exclusion, and cross-checks the fresh denominators and scores to relative tolerance 1e-8. Method choices were fixed before this calculation, but earlier books are already observed, and the fresh book is now also observed; do not subsequently treat it as untouched.

| Evaluation | Segments retained | Predicted tokens including EOS | UNK tokens |
| --- | ---: | ---: | ---: |
| Dickens | 1847 | 30814 | 4596 |
| Doyle | 6786 | 111967 | 14289 |
| Wells | 1922 | 34672 | 5704 |

Wells input segments 1943; 21 duplicates excluded, no exact pilot matches expected from the condition-phrase screen. Vocabulary 3900 across all methods.

| Method/order | Dickens | Doyle | Wells |
| --- | ---: | ---: | ---: |
| Fixed bigram | 308.81 | 228.88 | 280.01 |
| Fixed trigram | 472.08 | 337.79 | 442.31 |
| Witten–Bell bigram | 186.16 | 153.35 | 175.10 |
| Witten–Bell trigram | 227.01 | 181.79 | 216.02 |
| Absolute discount bigram | 177.86 | 146.58 | 166.49 |
| Absolute discount trigram | 196.53 | 157.75 | 186.08 |
| Kneser–Ney bigram | 176.86 | 145.17 | 163.38 |
| Kneser–Ney trigram | 185.62 | 150.48 | 175.51 |

On Wells, KN bigram lowers perplexity by 41.65% relative to fixed bigram and 1.87% relative to ordinary absolute discount. Each method's trigram remains worse than its bigram on all three books. The observed differences are predictive scores under a shared vocabulary with rare words collapsed to UNK, not statistical population inference, human naturalness, semantic safety or memorability evidence. No model selected. Retain all pilot feasible-triple selections and separate wall-clock timings in the new CI report; no pilot selection result or measured cost is claimed until that report is inspected. Five synthetic regression tests check exact continuation counts, formulas, normalization, UNK failure and role separation. New CI and rendering of Figure R95 pending. #218 checks all passed; #219 checks queued when inspected. No human observations, codec changes or native inference.
