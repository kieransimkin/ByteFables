# SyntaxFable acceptability baseline — 30 December 2026

## Completed native diagnostics

PR #246 merged at 7e86cd7408bd6d95eaaf1511ad2c7f6cd47bc4bc. All five #242 workflows succeeded, including stability run 52850164165 and decomposition run 52850164092. The newer #244, #245 and #246 workflows remained queued at inspection.

Downloaded both native artifacts and independently verified their ZIP and report SHA-256 identities:

- Stability artifact 18283204285: ZIP f935efa4de7cef5787e32c281ff51fa09c92f99695f7fd53b4bc3f2c7dd7044a; native-score-stability.json 7264fdc649b8e033a6555381bf2d8a31176db862ae37888cee91ff60b49ab53a.
- Decomposition artifact 18282941943: ZIP 2948ee0de4da938aa6c22b7b90832a0ff4afb012271fd2a6be2ce2fba93b1d2e; story-score-decomposition.json 003fbdc892ac3c0ed60c1c86d656d03ed69c1f75d58a2c600f6f7f4dad51affd.

Independent Python comparison verified the same 224 seed/genome/panel/width/index/story-hash records in both reports, with exact equality of original fitted scores and decomposition raw/final scores. All 14 fit hashes are distinct; all 224 records contain 14 fit scores (3,136 story/model evaluations). All 128 matched story comparisons were retained. Across all 224 stories (112 per width), every story factor is exactly 1; duplicate sentence, one-word fragment and repeated bigram fractions are all zero. Thus explicit penalties make no contribution to these observed contrasts, without implying that penalties never matter on other stories. The target deltas reconcile across reports within 1e-12.

| Goal | Width (bits) | Original target delta | Subset minimum | Subset maximum | Positive / negative subset fits |
|---|---:|---:|---:|---:|---:|
| Absurd | 256 | -.000895532 | -.001073255 | -.000629514 | 0 / 13 |
| Absurd | 264 | +.000406057 | -.000155174 | +.000720138 | 11 / 2 |
| Diligent | 256 | -.000567772 | -.000870255 | -.000382074 | 0 / 13 |
| Diligent | 264 | -.000057295 | -.000097558 | +.000001999 | 1 / 12 |

All four aggregates are descriptive screened-minus-random differences on fixed stories, not human outcomes. The 256-bit target regressions are stable under these particular group omissions; the 264-bit contrasts have mixed signs. These correlated fits provide sensitivity ranges, not confidence intervals. No model selection or new qualification. Figure R118 records the measured ranges.

## Separate linguistic comparator

The near-chance CoLA results for existing illustrative scorers motivate training a distinct, small research comparator, named SyntaxFable, rather than changing the frozen GlimmerFable heads. CoLA [117] is a corpus of expert acceptability judgments, not a measure of imaginative or mnemonic quality. Its official authors' copyright notice reserves applicable rights and does not guarantee research-use legality. Use the publicly available corpus solely for the bounded noncommercial research evaluation; no raw text, trained word weights or corpus redistribution in this repository. The official project and repository documentation were revisited; the repository code licence is not the corpus licence. If applicable rights do not permit the intended research use, do not execute this workflow.

Pin the official in-domain training file at upstream commit dd095d3646ed05a315280aaa8ed4ec84ba435b3e, path acceptability_corpus/cola_public/raw/in_domain_train.tsv, Git blob d5722199f4dae228941f31c3bbadc00feb0ede93. Inspection via connector confirmed 8,551 rows, 6,023 positive, 2,528 negative and 17 source groups. Keep both previous dev split blobs unchanged and entirely outside training. No additional corpus, held-back test labels or external data in the illustrative scorer.

Use four fixed class-conditional token count arms: lexical unigrams, lexical unigrams plus directed bigrams, directed spelling/function-class bigrams, and their combination. Class mapping uses explicit function words, connectors and suffix classes, not a POS parser. Include boundaries for bigrams. Keep features occurring at least twice in training, apply add-one smoothing to each label's counts within that vocabulary, and score the mean log likelihood ratio over known feature occurrences, with equal class prior and zero for no known features. This is an exploratory normalized multinomial count comparator, not a probability or a neural language model. No fitting, vocabulary selection or hyperparameter tuning on dev rows. Do not publish trained weights.

Report pooled and equally weighted defined source AUROC, exact training-normalized-overlap counts and overlap-excluded results, row hashes, label and source identifiers, and a constant ranking control. The new protocol fixes absolute 1e-12 tie tolerance up front to reduce irrelevant floating-point near-tie sensitivity; this is not the historical exact-tie protocol. Both dev splits were already inspected in earlier model evaluation, so they are reused exploratory evaluation, not pristine independent confirmation. No threshold or winner selection, new human data, actual recall measure, codec change, integration into evolutionary fitness or deployment. Three tests and dedicated Python CI added; execution pending. The fixed model is intentionally simple, to establish whether supervised directional evidence is useful before pursuing larger neural models.
