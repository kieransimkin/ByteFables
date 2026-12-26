# Offline multi-objective mnemonic optimisation (BFM0 research)

This work adds a learned lexical annotation baseline, deterministic Pareto search over exact grammars, and a new **alternating-conditional-en-gb** research pack. No older pack is reindexed. No real secret material, network calls, remote inference or model dependencies in encoding/decoding. Existing public/synthetic-only security boundary applies.

## Exact balance

The new pack uses the same two counted conditional sentence languages. Their root word sets are disjoint (validated), so the style of the first sentence and each subsequent sentence is unambiguous. The story automaton accepts either starting style, alternates strictly, and accepts only after complete pairs; empty stories are excluded. All nonempty outputs therefore have exactly equal sentence counts, not necessarily equal word counts. At story state s, D(s,0)=1 if accepting and 0 otherwise. D(s,w)=sum over transitions (row,to) of C(row)*D(to,w-row.words). Start-state counts determine the minimum worst-case word budget. Ranking is total word length, then transition order, sentence rank, then suffix rank. As in BFM0, the frame-to-rank injection and strict inverse reject gaps and the 32-bit checksum detects accidental corruption. Only this new profile uses the new story automaton.

## Trained offline baseline

`node experiments/mnemonic/train-lexical-classifier.mjs` trains a character 2–4-gram multinomial Naive Bayes model for each lexical role from the 917 existing manually authored role/surface labels. Multi-tag rows contribute to each known tag. Laplace smoothing and deterministic lexicographic tie-breaking; scores are relative log-likelihoods, **not calibrated confidence**. The five folds are grouped by an approximate morphological stem hash; this does not fully prevent semantic-family leakage. Compare top-1 and top-3 *any known tag* hit against the most-frequent-tag prior; these are NOT true accuracy or precision on unclassified words, because seed tags are incomplete and biased. No inferred tag enters any published codebook automatically. `--jsonl` emits all legacy entries as seed or needs-review proposals, with matching approximate family and ranked tags. It records the original index; it never changes the old word lists. Summary mode prints seed and source hashes. Further development should use real lemmatisation, WordNet/VerbNet evidence, pronunciation data, human review and independent held-out annotations, rather than assuming that morphology determines meaning.

Measured grouped five-fold results (counts, not percentages):

| Role | Evaluated | Top-1 any tag | Top-3 any tag | Prior top-1 |
|---|---:|---:|---:|---:|
| adjectives | 121 | 30 | 57 | 43 |
| adverbs | 37 | 30 | 37 | 23 |
| gerunds | 39 | 4 | 13 | 13 |
| nouns | 549 | 144 | 329 | 149 |
| verbs | 171 | 41 | 82 | 44 |

Legacy exact and heuristic family match coverage:
| Role | Total | Exact seed | Additional family proposals |
|---|---:|---:|---:|
| nouns | 16396 | 28 | 524 |
| adjectives | 10569 | 106 | 10 |
| verbs | 3554 | 134 | 0 |

## Pareto optimisation

`node experiments/mnemonic/optimise-profiles.mjs [frameBits] [samples]` searches 20 deterministic candidate grammars (absurd, diligent, unrestricted union, exactly alternating × maximum sentence lengths 3/4/5/6/9). For each compute exact maximum words and sample mean words, characters, sentence count, repeated-token fraction, absurd-sentence share and absolute error from desired style share. Compare nondominated candidates for compactness, absurdity, diligence, and balance. Search and held-out comparison use different deterministic public frame-integer samples, each identical across candidates. No source entropy is discarded. These metrics are transparent proxies; they do not measure humour, fluency, phonetic clarity or human recall. In particular a low repeated-token fraction is not necessarily more memorable. The search candidates are NOT decoder-registered formats. Only the named alternating pack is registered. Future training should score human-annotated sentences and optimise lexicon membership/grammar graph constraints, then freeze a new fingerprinted pack after review.

Held-out comparison of unrestricted maximum sentence budgets (288-bit frame, 64 samples):
| Mode | Max words | Mean chars | Mean absurd share | Mean balance error |
|---|---:|---:|---:|---:|
| absurd | 41 | 337.9 | 100.0% | 0.500 |
| diligent | 51 | 494.0 | 0.0% | 0.500 |
| union | 41 | 340.1 | 96.9% | 0.469 |
| alternating | 45 | 405.5 | 50.0% | 0.000 |

Alternating exact worst-case word counts, 32-bit checksum excluding header:

| Input bytes | Words |
|---|---:|
| 32 | 45 |
| 33 | 47 |
| 256 | 322 |
| 264 | 332 |

Development: 1032 exact alternating frame-integer roundtrips including boundaries, equal-style and alternation checks, and exhaustive tiny-language rank/unrank checks. Full framed Node tests and repository regressions run in CI. No memorability or security qualification implied.
