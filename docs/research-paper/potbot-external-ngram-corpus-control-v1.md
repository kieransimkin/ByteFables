# Independent historical English n-gram control — 30 December 2026

This exploratory engineering comparator follows the [held-out-family bigram pilot](potbot-typed-rewrite-ngram-control-v1.md). It uses established smoothed n-gram models [96], not a novel algorithm. Sentence probability is not human acceptability [97]. The goal is to determine whether broader external language counts change the pilot's structural selection and improve held-out prediction relative to a unigram baseline, before proposing any independent human comparison. The previous four-arm and exploratory held-out-bigram comparison remain unchanged.

## Frozen corpus and provenance

Project Gutenberg catalogues the three chosen works as public domain in the USA [98–100]. The authors and works were selected prospectively to provide disjoint historical fiction books; this is a narrow genre and era sample, not representative modern English. Check local rights before any further corpus redistribution. Only aggregate statistics and selected plan commitments on synthetic material are published. Raw books, learned count tables, private information and human data are not included in artifacts or committed. The EWT was considered but excluded because its repository distinguishes annotation rights from underlying text rights.

| Role | Book | PG ID | Git revision | Git blob |
| --- | --- | ---: | --- | --- |
| Train | Pride and Prejudice, Jane Austen | 1342 | 81db45c9c48c592f0b77f01fc59e677ad0a5634e | 0a7d439c2f34b0dfacb88b7116429a9575b5735c |
| Development diagnostic | A Christmas Carol, Charles Dickens | 46 | b173bd3787848ecbded8d036ed9f5326c738da19 | 965b5e85a21b935941469b28dd525b9d89baed0d |
| Test | The Adventures of Sherlock Holmes, Arthur Conan Doyle | 1661 | 7e5dd2703fbf503c004063e96ab7c61262375e5f | ea9235417718bb0a438795c1dd7cbf65472b40fb |

At authoring, the GitHub connector fetched the actual pinned files and matched the three blob identities. ASCII is valid for the first two decoded texts; the third has Latin-1 accented characters. All contain one start and one end marker. CI uses git show to extract exact blob bytes, checks their Git object digests and records SHA-256. No result is yet claimed from the new benchmark.

Read the text between exact Gutenberg start/end markers. Split on runs of period, exclamation or question marks, normalize with the existing NFKC/casefold alphanumeric tokenizer, drop empty segments, and count/remove exact normalized duplicates within and across books in train/development/test order. Exclude any exact normalized match to the 114 pilot renderings before training or evaluation. This is an exact-match guard, not proof of no near duplicates, textual overlap or shared language patterns. Punctuation-based segments are not linguistic sentence annotations; headings, abbreviations and transcription material within markers may remain. The corpus has no participant data and is not the synthetic codec bank.

## Methods

A single train-only vocabulary contains words occurring at least twice plus UNK and EOS. All orders predict the same tokens (including EOS) and use identical OOV mapping; two BOS markers provide history but are not predicted. Unigram probability is add-one smoothed. Higher orders use fixed recursive interpolation: p_n(w|h) = (c(h,w) + 5 p_(n-1)(w|suffix(h))) / (c(h) + 5). An unseen context backs off exactly to the lower order. The fixed pseudo-count 5 and threshold 2 are engineering choices, not fitted hyperparameters; no test or development selection is done. Report all orders (1,2,3), not just the most favorable. Compute cross entropy in nats and perplexity over the same retained held-out segments and token denominator. Report OOV counts because a collapsed UNK vocabulary changes perplexity interpretation; compare only these common-vocabulary models.

For the frozen synthetic pilot, score all noncanonical renderings with each order, enumerate the existing feasible triples, maximize style passes then the token-weighted mean log probability including EOS, and break score ties by original plan index. Retain selected plan digests, edit metrics, OOV counts, overlap with edit-optimal and per-family results. This is a diagnostic; it neither checks meaning nor grants review or runtime admission. No human rating or codec change. None of these arms changes the existing blinded analysis or an approved human protocol.

Report shared training time, held-out scoring time and pilot selection time in a separate timing JSON; those are wall-clock observations in the CI environment, not controlled CPU latency measurements or model-specific training speedup. N-gram entry counts provide a storage proxy, not measured memory. No raw corpus or model tables are uploaded. Five unit tests exercise marker handling, blob identity, exact fixed roles, probability normalization/backoff, and common denominator. The actual three-corpus benchmark runs in CI against the existing pinned renderer export.

New CI and figure rendering remain pending. Figure R93 shows the planned flow only. No empirical perplexity, latency, naturalness, memorability or new qualification results yet. Source register: [dated sources](potbot-external-ngram-corpus-sources-2026-12-30.md).
