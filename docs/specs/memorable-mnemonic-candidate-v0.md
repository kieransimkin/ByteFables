# ByteFables memorable mnemonic research candidate (BFM0)

**Status: research only, synthetic/public fixtures only.** Not a finalized standard, wallet backup, or new public registry codec. The existing SECURITY.md and public-only API restrictions remain in force. No live entropy or keys in experiments, CI, logs, shell arguments, hosted models, or GitHub. No claims about secure memory, audited dictionaries, human recall, or wallet interoperability.

## Scope

Support exact 32, 33, 256 and 264-byte inputs. BIP39 uses 32 random bytes plus an 8-bit checksum; an arbitrary 33-byte payload is distinct and must be preserved. BFM0 adds 32 check bits to every input, even 33-byte inputs. The checksum detects accidental corruption, not intentional substitution. No password derivation, encryption, or entropy generation. Do not confuse BIP39's PBKDF2 seed with the original entropy. A later wallet adapter would re-encode recovered 32-byte entropy into BIP39 before deriving a seed, not feed BFM0 prose into PBKDF2.

## Exact ranked language

Every sentence grammar is an ordered product of finite word lists and literals. All words are one lowercase ASCII token. Different rows must have disjoint sentence languages; the compiler rejects any pair of equal-length rows where every position has a nonempty intersection. The first character is uppercase and the sentence terminator is a period. Sentences are joined by exactly one ASCII space. Case, whitespace and punctuation are canonical; no spell correction. The output includes the explicit header BFM0:<pack-id>:<bytes> followed by LF, then the story. No trailing LF. This header is not counted as story words.

For each template t with length l(t), C(t) is the product of the list cardinalities. Let D(0)=1 and D(w)=sum over t with l(t)<=w of C(t)*D(w-l(t)). For a payload of n bytes, B=8n+32, M=2^B. W is the first positive integer for which C=sum D(w), w=1..W, is >=M. This is the minimum **maximum** word budget in this declared finite language, not a claim about all English. Count using exact integers, not floating point.

Rank stories first by total word count, then by template order, then the mixed-radix index of the first sentence, then recursively by rank of the remaining words of fixed total length. This enumerates every distinct story exactly once by induction. A frame is payload || first 4 bytes of SHA256(ASCII(header + LF) || payload). Interpret the fixed-length frame as unsigned big-endian x, including leading zeros. Map x to rank r=floor(x*C/M); inverse x=ceil(r*M/C), accepting only if x<M and the forward formula reproduces r. As C>=M this is injective. Spread ranks across the language rather than only the first M ranks. Decode with strict grammar and checksum, verify exact canonical re-encoding, preserve fixed-length bytes. The header pins pack and byte length. The mapping is deterministic, not encryption. All uniformly distributed input entropy is retained by injectivity, not by language-model probability.

## Research packs

- dense-en-gb: uses the existing large-v1 ordered British word lists and eight structural templates. Capacity baseline only: existing nouns include plurals and abstractions and verbs are not independently validated for valency. The published large-v1 source hashes and CI checks apply.
- pilot-en-gb: original small pilot lexicons with plural animate subjects, plural concrete objects, adjectives, past-tense verbs, intransitives and adverbs. Thirteen syntactically distinct rows, with optional modifiers, coordinated/subordinate clauses, prepositional phrases, transitive and intransitive structures. This is a smoke-test corpus, not reviewed or suitable for release. No locale conversion or homophone claims. Word order is normative.

Changing any list or grammar order changes the mapping. BFM0 is expressly experimental. Before freezing a standard, publish independently reviewed word lists with exact SHA-256 manifests, source/licence records, grammar order and conformance vectors. Never silently change a released pack.

## Measurements

Rank/unrank synthetic tests in development (128 frame integers per size and pack, including both boundaries, deterministic LCG fixtures; not checksum tests). Word counts exclude header. Full Node tests and benchmark are separate and exercise the SHA-256 framing.

| Pack | Bytes | Worst case words | Sample mean words |
|---|---:|---:|---:|
| dense-en-gb | 32 | 32 | 31.79 |
| dense-en-gb | 33 | 32 | 31.79 |
| dense-en-gb | 256 | 219 | 217.33 |
| dense-en-gb | 264 | 226 | 224.27 |
| pilot-en-gb | 32 | 38 | 37.71 |
| pilot-en-gb | 33 | 39 | 38.70 |
| pilot-en-gb | 256 | 272 | 269.89 |
| pilot-en-gb | 264 | 281 | 278.80 |

Run npm test (includes tests/mnemonic-candidate.test.mjs); run node experiments/mnemonic/benchmark.mjs for full framed synthetic benchmark. Tests are not a cryptographic audit.

## Research and optimisation roadmap

1. Compare BIP39 (24 words for 256 bits incl. 8-bit checksum), Formosa/BIP450 themed conditional lists, Storybits combinatorial tuples, existing BFL3/BFL4 and scheduled stories; report equal entropy and checksum strengths separately. Measure character/syllable length, worst-case/average word count, template distribution and runtime.
2. Extend reviewed roles from existing word lists: noun countability, number, animacy, concreteness and familiarity; verb valency, semantic frames, inflection, compatible subject/object types; adjective and adverb compatibility; homophone/near-spelling and cross-role ambiguity screening; UK/US pronunciation. Explore bare plurals, mass nouns, names, action chains, conditional/relative clauses, conjunctions, location and time phrases. Do not carry data in punctuation alone. Review lexical provenance and redistribution rights.
3. Implement dependent counted dictionaries / finite-state grammar DAG: each outgoing edge has exact number of suffix completions (including variable-cardinality edges); rank/unrank over those counts. Prune undesirable combinations before defining the language, never by retrying a generated secret. Prove unique parsing by construction or finite-language intersection checks. Count distinct surface forms, not derivations.
4. Use offline corpus annotation (Universal Dependencies, WordNet, VerbNet, pronunciation dictionaries, frequency and concreteness norms subject to licence review); learn an n-gram baseline and small LM acceptability/imagery/recall scorer from synthetic labelled samples. Optimise grammar topology and word selection with beam search, integer programming or multiobjective evolutionary search. Use held-out synthetic inputs and human ratings. Freeze only deterministic reviewed lists and grammar, not runtime logits. Separate experimental integer range-coded frozen-model benchmark: fix tokenizer, integer probability quantisation, state/reset, finite length, termination and total mapping. No model inference, online service or nondeterminism required for the proposed standard.
5. Compare exact code-space capacity vs quality on Pareto frontier; evaluate average/worst-case words, characters, syllables, imageability, recall at immediate/24h/7d, exact transcription, substitutions, deletions, transpositions and recoverability; blinded human trials with public synthetic material. Do not claim that grammaticality establishes memorability.
6. Add offline secret handling only after independent threat model and review; no logs, network, telemetry, clipboard by default, public renderer or generic registry. Publish language-neutral spec, independently implemented decoder, reproducibility vectors, property/fuzz and exhaustive tiny-grammar tests, dictionary manifest, corruption/ambiguity rejection and secure recovery UX. Consider BCH/Reed-Solomon or other error correction as separate versioned profiles. No silent correction; report ambiguity, never select a wallet from a guess. Require external audit and human qualification before release.

## References

- BIP39: https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki
- BIP450 Formosa: https://github.com/bitcoin/bips/blob/master/bip-0450.mediawiki
- Storybits: https://rya.nc/storybits.html
- Generating Memorable Mnemonic Encodings of Numbers (2017): https://arxiv.org/abs/1705.02700
- Neural Linguistic Steganography (2019): https://aclanthology.org/D19-1115/
- Near-imperceptible Neural Linguistic Steganography (2020): https://aclanthology.org/2020.emnlp-main.22/
- Efficient Provably Secure Linguistic Steganography via Range Coding (2026 preprint): https://arxiv.org/abs/2604.08052
- LLM-Generated Passphrases That Are Secure and Easy to Remember (2025): https://aclanthology.org/2025.findings-naacl.290/
- Concreteness norms: https://pubmed.ncbi.nlm.nih.gov/24142837/
- Correct horse battery staple usability study: https://www.pdl.cmu.edu/PDL-FTP/associated/soups2012-passphrases_abs.shtml
