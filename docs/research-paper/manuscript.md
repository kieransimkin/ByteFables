# ByteFables: Exact enumeration and evolutionary design of constrained natural-language mnemonic codecs

**Working research manuscript, revision 0.12 — 26 December 2026**  
**Author list and affiliations:** to be confirmed by the project owner before submission.  
**Status:** unpublished, living draft. Not a production cryptographic specification, security review, or report of a human memory experiment.

## Abstract

Mnemonic encoding converts binary data to text that can be transcribed or recalled by people. Conventional word-list encodings maximise uniform lexical capacity but do not deliberately constrain syntactic or semantic relationships. We investigate a complementary approach: finite, exactly countable sentence languages with explicit selectional constraints, reversible rank mappings, and computational search over codec constructions. We separate the deterministic inverse from offline linguistic models: recovery uses a frozen functional program and grammar, while lexical evidence and learned rewards guide research-time selection. Across public synthetic payloads of 32, 33, 256 and 264 bytes, our construction-aware search checks exact frame capacity, samples byte recovery, and rejects candidates outside declared languages. In an initial wide personification language, action-specific valency reduced inappropriate cross-products but increased the 32-byte full-frame ceiling from 29 to 35 words (32-bit checksum). Subsequent tense and physical-action expansion reduced that ceiling to 33 words and increased the number of three-word sentences by a factor of 2.66. Adding two-word intransitive clauses reduced the ceiling further to 29 words (26 with eight checksum bits), with a substantial regression in existing learned quality scores. Attested past-tense expansion subsequently reached 28 words with the full checksum, while a more restrictive scene-conditioned grammar retained a 31-word ceiling and improved several learned quality proxies. Matched single-seed experiments increased qualified offspring from 85/288 to 193/288 under construction-aware search. Pretrained sentence and masked-language rewards yielded mixed results on policy-derived and illustrative holdouts; these are not measured human recall. We formalise simultaneous prefix ceilings and study density, linguistic constraints and error-detection redundancy as distinct objectives. The subsequent broad hybrid of clauses, captions and imaginative noun compounds reaches 24 words at 32 checksum bits (22 at eight), but its lower proxy quality and unconventional label genre prevent interpreting this as a demonstrated advantage for complete sentences or human memory. No genuine secrets were used.

**Keywords:** enumerative coding; mnemonic representation; reversible text generation; finite-state grammar; grammatical evolution; constrained optimisation; selectional preferences; memorability.

## 1. Motivation and scope

The engineering question is whether semantically organised English can carry an arbitrary binary value with competitive word count while remaining exactly recoverable without an online language model. We are particularly interested in distinct scenes and procedural descriptions. The former can feature intentional personification or incongruity; the latter emphasise ordered actions and plausible domain-specific objects. We do not equate either stylistic preference with actual memorability.

BIP-39 [1] provides an important numerical baseline: for 256 bits of entropy, it appends eight checksum bits and partitions the resulting 264 bits into 24 eleven-bit word indexes. It subsequently derives a seed from the conventional BIP-39 mnemonic and passphrase. ByteFables is not a replacement seed-derivation function. To interoperate with that standard, a separate wrapper would need to recover the original entropy, reconstruct the original BIP-39 mnemonic, and perform standard seed derivation. Feeding our prose directly into the BIP-39 derivation function would produce a different result.

We investigate four fixed byte lengths: 32, 33, 256 and 264. The 33-byte case is arbitrary 264-bit data, not necessarily a valid BIP-39 entropy/checksum pair; the latter two cases are literal byte counts. Leading zero bytes are part of the domain. In most experiments a genome-bound 32-bit truncated checksum is included, with 8-bit controls reported separately. Thus a 24-word target at 32 checksum bits is more demanding than the BIP-39 word-count baseline. The text and grammar framing are canonical and version-specific; published word counts do not include external codebook identification or metadata. No claim of equivalent transcription error detection, backup safety, interoperability, or secrecy follows from matching a length.

## 2. Related research

Enumerative source coding maps elements of a finite set to integer indexes using counts of permitted continuations [2]. We use that general idea in the reverse direction: arbitrary binary frames select text paths. Earlier natural-language steganography uses model-conditioned arithmetic coding to generate text according to distributions [3]. That work motivates considering probability and generation together, but the goals differ: our text is a visible mnemonic representation, not a covert channel, and we seek a frozen exact decoder rather than distributional indistinguishability or secret communication.

Formosa (BIP-450, draft) [4] also encodes wallet entropy using themed sentence structures and conditioned lexical categories. It is a particularly relevant independent comparison. Our investigation emphasises general finite-language enumeration, variable word-length schedules, multiple payload sizes, explicit constructive proof recognition and multi-objective algorithm/grammar search. We do not claim to have invented sentence-based mnemonic encoding or semantic constraints, and a full implementation-to-implementation comparison with Formosa is deferred.

Cognitive research supplies motivation, not validation of our method. Narrative chaining improved recall of word lists in the conditions of Bower and Clark's experiment [5]. Bizarre imagery research emphasises distinctiveness and experimental context [6,7]; one cannot infer that maximizing absurdity improves exact serial recall across every type of list. Human-generated mediating narratives, externally supplied constrained sentences, and error-free decoding of a long binary value are different tasks.

WordNet [8,9] provides lexical categories, sense relations and generic verb frames; we use it alongside VerbNet [10], pronunciation data, lexical frequency, and optional Lancaster Sensorimotor Norms [11]. The latter provide human ratings of sensory and action associations for words, not a measure of exact mnemonic recovery. Sentence embeddings [12] and masked-language-model scoring [13,14] offer complementary semantic signals. A masked model does not directly give a normalized joint probability for a sentence, and a preference classifier trained on constructed labels is not a psychometric instrument.

## 3. Exact language and codec model

### 3.1 Sentence paths

Represent a finite sentence language by a deterministic directed acyclic graph G=(Q,E,q0,F). Each directed edge e=(q,S_e,r) consumes one token from a nonempty finite ordered list S_e. At each q the outgoing token sets are disjoint. A path terminates at an accepting state; the empty sentence is excluded at q0. The grammar uses lowercase ASCII lexical tokens, and sentence capitalization and final periods are rendered canonically.

Define N_q(w) as the count of accepted suffixes of exactly w words starting at q. Set N_q(0)=1 if q is accepting and 0 otherwise. For w>0,

    N_q(w) = sum over e=(q,S_e,r) of |S_e| N_r(w-1).

Acyclicity and a finite vocabulary make all counts finite. For rank/unrank, enumerate the edge groups, then the selected word, then the suffix; each block has size |S_e| N_r(w-1). The disjoint first-token condition makes the path unique and the recursion bijective by induction on remaining word count. Counts, offsets and arithmetic use exact integers, not floating-point probabilities. The compiler rejects cycles, dead/unreachable states, ambiguous token sets and resource-limit violations.

### 3.2 Stories and word budgets

A finite-state story machine has accepting states and transitions labelled by one or more exact sentence-length classes. A transition from s to t through a sentence class of length l with capacity K contributes K D_t(w-l) possible stories to D_s(w). D_s(0) is the accepting indicator, as above. Positive sentence lengths make the dynamic program finite at every word budget even if the story machine has cycles. Outgoing sentence classes must be unambiguous; our implementation uses conservative disjoint first-word sets for distinct grammars. Canonical punctuation records sentence boundaries, so two segmentations of the same word sequence may be different texts. This must be considered in transcription tests and when comparing density against an unpunctuated word list.

Let A(W)=sum_{w=1..W} D_start(w). It counts all nonempty accepted texts up to W words. Ordering by total word count and then deterministic transition/word/suffix order gives an exact global rank. This is a language-dependent capacity, not the product of independent vocabulary sizes.

For one size n bytes with c checksum bits, the implementation reserves T(n)=2^(8n+c) integer frames, including integers with invalid checksums. The cumulative capacity threshold for an ordered size family is

    S_i = sum_{j<=i} T(n_j),   W_i = min {W : A(W) >= S_i}.

These are simultaneous minimum **full-frame prefix ceilings** for disjoint bands of those sizes on the specified language. They are not an unconditional lower bound for every possible checksum-aware code: only 2^(8n) valid payloads exist for size n. A code exploiting validity structure, different error detection or additional side information must be compared using its own domain and redundancy. We deliberately reserve complete frame spaces for simple uniform accounting and auditable inverses.

### 3.3 Size-local prefix allocation

Direct contiguous bands already achieve the simultaneous full-frame prefix ceilings. Spreading every size's ranks across the final global capacity can push an early size beyond its minimal ceiling. We use backward-clipped upper endpoints:

    C_i = A(W_i)
    U_last = C_last
    U_i = min(C_i, U_(i+1) - T(n_(i+1)))
    L_first = 0; L_i = U_(i-1) for later sizes
    B_i = U_i - L_i.

Induction gives U_i >= S_i and B_i >= T(n_i), so every size retains its required disjoint capacity without exceeding its prefix ceiling. Within the band choose y=(a*x+b) mod T, where a is odd and thus invertible modulo the power of two T. The forward rank is

    r = L + floor(y B / T).

Recover y=ceil((r-L)T/B), reject if y is outside [0,T) or the forward mapping does not reproduce r, and invert the affine transform. For B>=T the forward map is strictly increasing in y, and rounding up recovers the unique value for every image rank. A checksum is appended or prepended before mapping. The implementation verifies the checksum and exact byte width, rejects unsupported sizes and preserves zeros. Affine transforms and spreading are not encryption or side-channel mitigation.

Other explored construction families include globally allocated ranks, exact fixed word-length schedules with affine mapping, power-of-two sentence blocks with canonical padding, full-radix sentence digits, and distinct-sentence partial permutations. Positional blocks can exhibit repeated output under repeated input; variable length exposes size/rank information. None is a secret-sharing scheme.

### 3.4 Programs and qualification

Candidate codecs use BFL/0, a typed pure functional intermediate representation with explicit recursion and deterministic resource primitives for exact language counts/ranking. It supports natural numbers, text, bytes, lists, options and pairs. General recursion makes ideal unbounded computation expressive enough for Turing-complete computation; the actual evaluator enforces finite fuel, recursion, text, integer, node and item limits. Universal termination or invertibility of arbitrary programs is not decidable. The structural certificate recogniser accepts only known inverse constructions with independently checked grammar capacities and conservative arithmetic/text bounds. It is not a general proof assistant or a proof of all interpreter resource bounds.

Compile/type checks, language inclusion, exact construction checks, canonical encoding, deterministic repeat encoding, all-size boundary and pseudo-random roundtrips, and malformed/mutated text checks are separate gates. No quality score may compensate for failure. Tests use only synthetic public inputs; checksum mutation detection is finite sampling, not exhaustive or adversarial error analysis. The genome identifier binds the exact program and resources to checksum derivation. Recovery must retain or identify this exact version. Changing an ordered word list changes the mapping even when its set of texts is unchanged.

## 4. Language construction and reward modelling

### 4.1 Semantic constraints

An early broad subject–verb–object cross-product had comparatively high capacity but admitted inappropriate pairings. Conditional profiles split subject domains and actions by semantic roles. In the valency packs, each action class has an explicit permissible object list and target modifiers. The initial absurdity profiles deliberately allow animate actions applied to inanimate subjects; diligence uses occupation-related subject groups and separate record, inspection and laboratory action/target constraints.

Source research uses verified word forms, primary WordNet senses, matching-lemma verb frames, named subtrees, existing editorial rejection lists, pronunciation, frequency and optional sensory evidence. A missing sense/root is not silently replaced with a broad category. Lexical ambiguity, countability, regional pronunciations, inappropriate senses and imperfect role labels persist. CMUdict pronunciation is chiefly North American; it does not establish UK phonetic usability. The generated packs are unreviewed research hypotheses, not approved lexical resources.

Expanded valency adds present verb forms with plural subjects and physical-action branches: cleaning, carrying, packing, painting, repair, food preparation, planting, music, reading and sorting. Explicit targets and narrower primary-sense classes preserve branch-specific constraints. A new profile has a distinct identifier. Exact finite-language inclusion confirms that earlier accepted paths remain in each additive extension; original graph and rank order are unchanged.

### 4.2 Multi-objective quality

The project uses six illustrative criteria (coolness, absurdity, diligence, vividness, coherence, rhythm) with additional direct lexical objectives for familiarity, phonetic evidence and sensory strength when available. Model training began with 72 assistant-authored example ratings, later expanded to 176 (124 training, 52 held out) across grouped scenarios. Related examples and their derived pair preferences share a split. There are no independent human recall labels. A whole-story penalty discounts exact sentence repetition, one-word fragments and repeated bigrams. Mean sentence scores are not a substitute for narrative coherence over a complete story.

The initial surface-feature models use lexical roles, word-level cues, repetition and rhythm heuristics. Semantic features use WordNet/VerbNet random-indexed vectors; contextual learning uses role-specific primary-sense embeddings and a regularized low-rank interaction. Given actor vector a, verb vector v and target vector t, the contextual ranker estimates

    f([a;v],t) = b^T t + sum_h (u_h^T [a;v])(w_h^T t).

A pairwise logistic loss trains differences between an accepted and excluded target with subject/verb fixed. Reciprocal blocks reverse the preferred target for two verbs in the same split. A target-only ranker cannot satisfy both strict preferences simultaneously. Verb lemmas rather than spellings define the training/holdout boundary. The training targets express the declared policy, not universal English acceptability.

Frozen MiniLM sentence and contextual target embeddings use regularized linear heads; the transformer is never fine-tuned on this small dataset. The specialist ensemble selects mixtures of MiniLM and surface logits per criterion using five training-group folds, fixed candidate weights and group-balanced ordinal/pair losses. The pre-existing final holdout is not used to fit mixture weights, but earlier results informed the design, so it is not fresh independent confirmation.

DistilBERT pseudo-log-likelihood uses within-word rightward masking to reduce subtoken leakage [13,14]. We compare actual target scores, a generic human subject to avoid punishing deliberate personification, neutral noun context, contextual lift and whole-sentence scores. Neutral lift is a heuristic rather than exact mutual information. Pairwise scores are uncalibrated; unsupported parses abstain, and coverage is measured. The models may penalize creative but unfamiliar language or be exploited by search.

## 5. Evolutionary search

The search treats compactness, quality, resource use and lexical evidence as separate objectives. Nondominated sorting and crowding distance preserve a Pareto set; bounded lineage niches retain alternative constructions. General typed mutation and crossover explore programs and grammars. A construction-aware mode instead switches among recognized inverse programs, changes ordered vocabularies and word budgets, prunes languages and crosses grammar resources. It requires a declared reference language, at least 32 checksum bits and a known construction. Candidate exact frame ceilings for all four sizes replace sample-only maximum word counts in this mode.

Search is checkpointed with a deterministic pseudorandom proposal sequence and complete-generation commits. Worker-thread evaluation preserves proposal ordering. Checkpoint restores revalidate the live population and re-evaluate scores; model, corpus and engine fingerprints bind the configuration. Expensive second-tier selection operates at explicit generation intervals: cheap Pareto selection makes a bounded shortlist, all shortlist entries receive the same frozen specialist/masked scoring treatment, and a separate front selects parents. No unqualified genome enters the tournament. A persistent local inference process loads pinned weights; it sees only public synthetic sentences and fails the generation on incomplete responses. Cheap lineage representatives preserve diversity, but the shortlist may omit better transformer-scored candidates. Neither learned scores nor network calls enter decoding.

## 6. Results to date

### 6.1 Density and semantic restrictions

Table 1 reports exact worst-case full-frame word ceilings for three styles and three stages, with 32 checksum bits unless indicated otherwise. These are counts from executed CI benchmarks, not human outcomes. The broad grammar figures come from the valency comparison; later numbers use the best direct/local prefix construction on the indicated finite language. Changes across stages include the mapping as well as the language, so this is a development history rather than a strictly isolated ablation.

| Profile | Broad grammar | Original valency | Expanded v2 | Expanded v2, 8-bit |
|---|---:|---:|---:|---:|
| Wide absurdity | 29 | 35 | 33 | 30 |
| Familiar absurdity | 33 | 40 | 38 | 35 |
| Wide diligence | 41 | 49 | 46 | 42 |

The earlier global-spread familiar valency result was 41 words; prefix-optimal allocation removes that avoidable one-word cost. The original valency study excluded five specifically targeted unsuitable examples; it did not prove general naturalness.

Table 2 compares the exact per-size bounds in the later matched capacity study.

| Profile | 32 B | 33 B | 256 B | 264 B |
|---|---:|---:|---:|---:|
| Original wide absurdity | 35 | 35 | 245 | 252 |
| Physical-wide absurdity | 33 | 34 | 233 | 240 |
| Original familiar absurdity | 40 | 42 | 287 | 296 |
| Physical-familiar absurdity | 38 | 39 | 270 | 278 |
| Original wide diligence | 49 | 50 | 346 | 356 |
| Tense-wide diligence | 46 | 47 | 329 | 339 |

In the physical-wide profile, distinct tokens increased from 1,654 to 2,056, actor forms from 997 to 1,195, and verb surfaces from 88 to 265. The exact three-word sentence count grew 2.665-fold. On the sampled stories, frozen learned absurdity (.367→.249), coolness (.666→.415) and coherence (.815→.613) regressed despite density improvements; direct familiarity (.463→.468) and phonetic (.831→.858) scores changed modestly. These measurements suggest a genuine tension between capacity and the current proxies; distribution shift may also explain the difference.

### 6.1.1 Compact clauses: an additive syntax ablation

The v3 experiment preserves the physical-wide/familiar v2 graph objects and adds successive imperative, intransitive and definite singular branches. The complete real-corpus run 51918096918 passed all grammar, inclusion and byte-recovery checks. It added 1,899 lexical-evidence records. The wide profile includes 127 imperative verb surfaces, 991 additional intransitive verbs, and, in the final agreement variant, 1,143 article-led subject forms and 244 number-compatible verb forms.

| Variant | Wide: 32-bit | Wide: 8-bit | Familiar: 32-bit | Familiar: 8-bit |
|---|---:|---:|---:|---:|
| Physical v2 | 33 | 30 | 38 | 35 |
| + Imperatives | 33 | 30 | 38 | 35 |
| + Intransitives | 29 | 26 | 32 | 29 |
| + Singular agreement | 29 | 26 | 32 | 29 |

The wide intransitive profile has 1,218,701 exact two-word sentences, compared with 34,456 in the imperative-only addition. For the agreement-wide language, exact log2 cumulative capacity through 24 words is 244.40045 bits, versus 212.76049 bits for the physical-wide baseline. The remaining full-frame gap is approximately 43.60 bits (19.60 bits for the separate 8-bit frame), despite 4,152 distinct lexical tokens. Thus raw vocabulary size is not an adequate density predictor: the actual role and path constraints matter. Singular agreement adds many lexical forms but scarcely affects short-frame capacity; its article consumes an information-poor word.

The final wide and familiar full-checksum bounds for [32,33,256,264] bytes are respectively [29,30,204,210] and [32,33,227,234]. All 16 profile/checksum combinations passed 24 byte-recovery fixtures each (384 total). The frozen wide-coherence proxy decreased from .615 to .457 for the intransitive expansion, with absurdity .244 to .114 and coolness .415 to .146. The phonetic proxy rose from .856 to .881. The added clauses are often short and vivid, but some use unexpected or unsuitable senses; examples include “Destroyers float.” and “Matches murmur.” These observations warrant independent lexical review and sentence-level labels, not model promotion. No matched human experiment or new evolutionary pilot was conducted on the compact pack in this run.

### 6.1.2 Scene-conditioned clauses and past morphology

The v4 experiment separates a morphology-only expansion from an authored scene-oriented restriction. For the latter, explicit motion, sound, gesture, physical-change and performance anchors select primary-sense synonyms with matching-lemma intransitive frames. Both variants require attested verb morphology, pronunciation and frequency evidence for new surfaces. The expanded scene variant adds independent animal and occupational-human plural subjects with their own action inventories, rather than extending all original transitive combinations. Original v3 maps are unchanged. Exact inclusion preserves the shared transitive/imperative/singular sublanguage; the past variant includes the entire v3 language, while the scene restriction deliberately replaces broad intransitive choices. The separate actor branches are disjoint by first word, so each adds the exact product of its subject and verb counts.

The executed benchmark (run 51920086467) found 203 eligible scene base-verb candidates, 172 animal plural candidates, 320 occupational-human plural candidates and 238 new lexical evidence records. All 16 profile/checksum combinations passed 24 synthetic byte-recovery fixtures (384 total). Table 4 reports exact full-frame counts for the 32-byte case; the learned coherence and vividness columns are sampled proxies from the unchanged surface model and the same fixture schedule, not human judgments.

| Wide variant | Two-word sentences | Bits through 24 words | 32-bit ceiling | 8-bit ceiling | Coherence | Vividness |
|---|---:|---:|---:|---:|---:|---:|
| v3 control | 1,218,701 | 244.400 | 29 | 26 | .448 | .241 |
| Past expansion | 1,791,106 | 250.424 | 28 | 26 | .519 | .342 |
| Scene filter | 410,881 | 229.526 | 31 | 28 | .615 | .412 |
| Expanded scene | 524,985 | 232.131 | 30 | 28 | .497 | .314 |

The past-expanded wide profile has 1,470 intransitive verb surfaces, versus 991 in the v3 control. It reaches [28,29,199,205] words across [32,33,256,264] bytes with 32 checksum bits, with no further improvement in the short 8-bit control. The exact remaining 24-word gap is 37.576 full-frame bits (13.576 for eight checksum bits). The familiar past profile reaches 31 words at 32 checksum bits, compared with 32 for the v3 control. The familiar scene and expanded-scene profiles have 35- and 34-word ceilings respectively. The wide scene grammar uses 315 intransitive surfaces, and the additional animal (172 subjects × 202 verbs) and occupational (320 × 248) branches jointly contribute exactly 114,104 two-word sentences. Their capacity gains do not establish improved expression: the expanded scene profile's sampled coherence was lower than the narrower scene profile's. Changing the language and genome-bound checksum changes the emitted samples, so even equal fixture seeds do not produce paired sentences.

This ablation identifies a density–proxy-quality frontier rather than a single best grammar. Twelve independent two-word sentences require a radix of at least 2^24 (16,777,216) to represent every 288-bit frame at that exact length, or 2^22 for the 264-bit control. The full mixed-length language is counted explicitly; this illustrative radix is not a general lower bound for all possible 24-word grammars. The density variants continue to admit awkward or unwanted senses (e.g. the broad past profile retains verbs such as "burp" and inherited ambiguous subjects). The new scene policy does not certify every cross-product; further subject and sense review remains necessary.

A prospective blinded dataset draws sixteen exact two-word ranks from each of the eight profiles using a fixed SHA-256 rejection stream. The initial run produced 128 distinct items, with source/rank assignments stored separately. Reviewers can record ordinal naturalness, vividness and perceived distinctiveness judgments, or abstain; local tooling records responses incrementally under nonidentifying pseudonyms. Descriptive summaries weight each rated clause equally and report coverage. No ratings have yet been collected. The sample is balanced by profile rather than clause type, and repeated reviewers or shared texts induce dependence; these judgments would not establish delayed exact recovery.

### 6.1.3 Agreement-aware roles and sense expansion

The next additive ablation tests independently constrained plural subject groups, non-primary dictionary senses and article-free singular mass readings. Object/location/phenomenon, animal and occupation-root human subjects are admitted only through explicit morphology and semantic-category checks. Inanimate subjects may use deliberate personification; animate groups require a matching-lemma WordNet no-complement frame 2. Non-primary sense expansion preserves the exact sense identifier, index and supporting frame for every proposed verb surface; dictionary sense existence is not evidence that the reader will infer that sense. A separate authored mass-reading list uses only attested finite past or third-person singular verbs supported by primary frame 1 and a scene anchor. It introduces no article or hidden side information. All preceding paths are retained in each additive step.

The protocol uses the unchanged v4 past profiles as controls, compares exact two-word cardinalities and full-frame ceilings at both checksum lengths, and repeats public fixture validation and blind sampling. Two matched constructive-search seeds each compare six generations of four parents and four proposals per parent (96 proposals per arm per seed) under the frozen surface/lexical objectives and minimum 32 checksum bits. Founder counts differ by design; this is an engineering ablation rather than a controlled causal estimate. The completed run 51925711150 passed all 16 profile/checksum recovery checks and both matched search seeds. Results for the 32-byte case:

| Wide profile | Two-word clauses | Bits through 24 words | 32-bit ceiling | 8-bit ceiling |
|---|---:|---:|---:|---:|
| v4 past | 1,791,106 | 250.424 | 28 | 26 |
| Independent plural roles | 2,540,838 | 255.821 | 28 | 25 |
| Additional senses | 4,488,189 | 265.401 | 27 | 24 |
| Singular mass addition | 4,498,283 | 265.438 | 27 | 24 |

The wide mass profile contains 6,045 distinct grammar tokens and has exact full-checksum ceilings [27,27,188,194] words at [32,33,256,264] bytes. Its 8-bit controls are [24,25,186,192]. The familiar mass profile reaches 29 words with 32 checksum bits and 27 with eight. The 24-word 8-bit result matches BIP-39's word count for 256 bits of entropy with eight checksum bits, under this experiment's canonical punctuation and externally known codebook. It does not establish comparable reliability, ease of recall, error-detection behavior or security. The full-frame 32-bit target remains 22.562 bits short at 24 words. Mass subjects add 98 × 103 = 10,094 two-word clauses in the wide grammar, but do not reduce the short-frame ceiling further. Most of the density gain derives from broader verb-sense selection, which has unresolved ambiguity.

The wide mass profile's frozen coherence proxy was .621 compared with .519 for the v4 control, vividness .414 versus .342, familiarity .479 versus .460, and phonetic .884 versus .887. These are generated-sample comparisons, not human assessments. The wider roles-only profile had coherence .629, so there is no monotone improvement from each added language. Both search seeds qualified all 40 expanded founders versus 10 controls. Across 192 proposals per arm, 142 original and 130 expanded offspring qualified; the best retained full-checksum bound was 27 versus 28 in seed 1380928581 and 28 versus 28 in seed 1095193157. An optimal-capacity founder does not necessarily survive multiobjective selection. The grammar count itself is exact; the search comparison is limited to two short runs. No new human ratings were collected.

### 6.1.4 Visual captions as a distinct mnemonic genre

We separately investigate two-word noun phrases, e.g. "Crimson lanterns.", as visual labels rather than complete sentences. A caption-only finite language has disjoint descriptor classes and explicit noun-domain inventories; a hybrid accepts both captions and the earlier clauses, with disjoint first-token sets. Descriptor categories constrain colour, shape, material, texture, condition, food, animate characteristics and surreal imagery. Start with authored anchors and primary-sense synonyms; a separate ablation adds one-hop adjective similar-to relations. Noun labels may be singular or plural and must satisfy the existing evidence and domain gates. Noun pools are fixed between the caption ablations, and the hybrid excludes descriptor roots conflicting with existing clauses. The exact two-word caption count is the sum of the descriptor-count × noun-count products. This study deliberately trades complete-sentence syntax for visual labels and must not be used to claim a denser sentence-only codec.

The completed run 51926432837 compared all eight profiles at both checksum lengths, with exact containment, independent capacity counts and synthetic recovery checks. The wide anchor captions provided 2,240,299 distinct two-word phrases, and one-hop expansion increased that to 3,559,682. Neither caption-only variant improved the 32-byte full-checksum ceiling relative to the clause-only control (both required 28 words). Their disjoint hybrid yielded 8,057,965 two-word paths and 275.347053 bits through 24 words. Its full-frame ceilings [26,26,182,187] at [32,33,256,264] bytes improve on the clause-only [27,27,188,194]. Separate 8-bit ceilings are [24,24,180,185]. The familiar hybrid reaches 28 words at 32 checksum bits and 26 at eight. The wide hybrid coherence proxy decreased .621→.578 and vividness .414→.354, whereas familiarity increased .479→.499; these are not human outcomes. The remaining 24-word full-frame deficit is 12.653 bits. The 128 blind review tasks have no collected ratings.

### 6.1.5 Overlapping-prefix union

Earlier hybrid construction excluded descriptor roots already used in clause syntax. Exact union of the previous deterministic language with new two-word products permits these roots to be shared without double-counting a text. Partition first words by existing destination and membership in the new product groups; for each partition, merge the second-word transitions, enabling acceptance at a two-word prefix while preserving its longer continuations. Shared second-token paths are counted once. Compile the resulting graph independently and verify the original language is contained; all longer length counts must remain unchanged. This permits distinct grammatical analyses to share a surface string without creating different ranks for that same string. The new version has its own rank order. The experiment reclaims caption roots, tests non-primary adjective senses with explicit anchor evidence, and adds constrained manner imperatives. It reports incremental exact capacity after removing overlapping proposals and compares density and frozen proxy scores, not human memorability. Initial real run 51927436602 failed at the 1 MB genome limit after building its lexical data: explicit overlap graphs duplicate word lists. The revised experimental BFL/0-expanded profile preserves program semantics and uses a separate 8,000,000-character serialized limit and 500,000 total edge-token occurrence budget; original BFL/0 maps and limits remain unchanged. Resource growth remains a limitation, not a claim of storage compression or worker-memory safety. The corrected run 51928233015 completed successfully. The wide reclaimed-root, non-primary-sense and manner variants had respectively 8,507,421, 9,816,551 and 9,819,925 two-word paths; the last reached 278.751830 bits through 24 words. Its full-checksum ceilings are [25,26,180,185] words across [32,33,256,264] bytes and separate eight-bit ceilings [23,24,177,183]. Of 1,762,640 proposed pairs, 28 duplicate proposals and 652 already accepted pairs were removed, leaving 1,761,960 new paths. Reclaimed roots alone improved the frozen coherence proxy from .578 to .606; the broader manner profile scored .499. Thus exact language expansion and proxy quality are not monotonic. No human ratings were collected.

### 6.1.6 Compound imagery and design labels

This independent ablation uses the completed v6 hybrid as its baseline because the v7 real-corpus workflow had not yet completed when the study was designed. The exact overlap compiler allows scope-limited productive noun compounds, then broader thematic artifact labels and finally imaginative fused-object labels. These are explicitly different from complete sentences or established dictionary collocations. The experiment tests whether productive semantic relations supply capacity without requiring new lexical surfaces to be treated as arbitrary adjectives or verbs. Primary noun senses and prior lexical gates constrain both positions, with separately audited material, setting, food and nature groups. The broad fusion experiment is a density-oriented imaginative-visual genre, not an independently validated linguistic rule.

In addition to exact cardinalities and recovery tests, solve the minimum two-word class size needed to reach the 24-word target while holding all longer classes constant. This yields an exact capacity budget for future lexical filtering, independent of model scores. The comparison retains separate 32-bit and 8-bit controls. Completed run 51928233179 passed exact inclusion and two-word union counts, unchanged longer length classes, and all-size public recovery at both checksum strengths.

| Wide profile | Two-word paths | log2 capacity through 24 words | 32-bit ceiling | 8-bit ceiling |
|---|---:|---:|---:|---:|
| v6 hybrid control | 8,057,965 | 275.347 | 26 | 24 |
| Productive compounds | 8,961,905 | 277.176 | 26 | 24 |
| Thematic design labels | 16,028,099 | 287.215 | 25 | 23 |
| Fused-object labels | 24,028,583 | 294.221 | 24 | 22 |

With all longer length classes fixed, the exact minimum number of two-word paths for the 288-bit full-frame threshold is 16,772,091. The broad fusion profile exceeds that count by 7,256,492 paths (approximately 30.2% of its two-word class). This is a deletion budget, conditional on retaining every longer path and the same story construction. It does not establish which deletions preserve a useful linguistic distribution. The themed profile falls only 743,992 two-word paths short of the threshold, motivating a more selective expansion rather than an unrestricted broadening. The full-checksum bounds for the wide fusion profile are [24,25,170,176] words, with eight-bit controls [22,23,168,174]. Its exact capacity includes canonical punctuation and an externally known genome, not any additional identification overhead. Familiar fusion achieves 26 words at 32 checksum bits, 24 at eight.

This is the first demonstrated 24-word full-32-bit-checksum ceiling in this project. It relies on a hybrid genre including intentionally unconventional noun labels, not a complete-sentence-only grammar. The wide fusion coherence proxy (.472) and vividness (.263) regress against the v6 control (.578 and .354). Samples also reveal unwanted proper-name senses and semantically awkward noun pairs. These are material quality limitations, not exceptions to be hidden. Future work should use the exact capacity reserve to constrain lexical categories, remove undesirable senses, and test selective pair-level pruning. No human ratings, actual memory measurements or security qualification have been collected.

### 6.1.7 Lossless genome transport and runtime interning

The expanded grammars repeat many ordered vocabulary lists across edges. Per-compilation interning shares identical ordered lists and lookup maps while preserving the edge and token order, without retaining mutable caller arrays. A separate archive representation stores a sorted word dictionary and interned ordered list identifiers, including run encoding for contiguous dictionary indices. The archive is not a new codec or genome schema: expansion must restore exactly the canonical JSON bytes (length and SHA-256 checked), with bounded dictionary, list and expanded token sizes. Existing genome identifiers and checksum inputs remain unchanged. The planned benchmark compares canonical JSON and gzip sizes before and after packing, exact certificate equality, encoded output and fuel parity, and byte recovery on all four fixed boundary widths across the completed v7 and v8 packs. The completed archive run 51928887723 passed for 14 distinct profiles and 168 fixed-boundary recovery cases, preserving canonical genome hashes, certificates, encoded text and interpreter fuel. Total canonical JSON storage fell from 15,924,723 to 4,370,542 characters (72.55% smaller). The wide fusion genome fell from 3,027,836 to 518,034 characters (82.89% smaller); gzip sizes were 852,948 and 122,722 bytes respectively. These are transport-size results, not measured runtime memory or throughput improvements. Checkpoint integration is deferred.

### 6.1.8 Requirement-driven codec selection

Rather than requiring one Pareto compromise to serve all users, we define separate configurable offline selection tracks. Compact first minimises the certified full-frame word ceiling for 32-byte inputs (initial ceiling 24), then maximises a weighted combination of coherence, familiarity, phonetic clarity and vividness. Quirky first maximises weighted absurdity, vividness, coolness and coherence, with smaller familiarity and phonetic contributions, and an initial 36-word upper budget; ties prefer shorter output. Both require 32 checksum bits, the same four payload widths, an independently calculated exact cumulative frame bound and a recognized reversible construction. The word cap is a research configuration, not a universal limit. The chosen genome is frozen and identified separately, with no runtime linguistic model.

The initial search is a finite deterministic sweep of frozen v4 scene and v8 compound profiles with lexical vocabulary deletion proposals at several fractions. Proposals rank individual words by lexical evidence and homophone proxies, not by measured phrase naturalness. Exact capacity is recomputed after each deletion; ineligible proposals are discarded rather than lowering checksum strength. Candidate ordering uses separate synthetic selection and holdout seeds; shared mandatory boundary fixtures are excluded from scoring, and final recovery validation includes all four widths and mandatory boundaries. The compact track's primary ordering cannot trade an extra word for a higher proxy score; the quirky track can trade words within its budget. The selected grammar must be a subset of its declared source language, and is exported as a full genome and a lossless archive. This is not a proof of a globally minimal word count, perfect semantic precision or superior human recall. The learned coherence score is an imperfect sentence-local proxy; it is not a discourse coherence measurement. The two tracks use different objective weights, so their scalar rewards are not directly comparable. Future work should improve pair-level selection and gather independent genre-specific human ratings. Completed run 51929763378 passed. Compact selected the wide fusion source with 15% vocabulary pruning (five eligible candidates; fifteen skipped), with full-frame bounds [24,25,174,179]. Quirky selected the wide v4 scene source with 35% vocabulary pruning (62 eligible; two skipped), bounds [32,33,230,237]. Held-out coherence/vividness/absurdity proxies respectively were .576/.326/.126 and .725/.548/.248; phonetic proxies .866 and .891. Both passed independent all-size validation and retained 32 checksum bits. The two track-specific scalar rewards have different meanings and must not be directly compared. Compact still produced obscure proper names, abbreviations and awkward combinations; Quirky sometimes generated commands, unlikely actions and awkward subject readings. These are engineering baselines, not final approved models.

### 6.1.9 Flagship refinement

The next study uses frozen v1 flagship genomes as controls, reevaluated on the same new synthetic holdout as the independently selected refinements. A conservative lexical audit records primary noun-instance relations, capitalised-only matching lemmas, dictionary disparagement flags, unknown WordNet surfaces and a small editorial exclusion list based on previously observed undesirable output. All audit-excluded tokens are removed across every grammar position; this is a hard experimental constraint rather than a penalty, and does not establish general named-entity recognition or appropriateness. Homographs may be overfiltered. The exact inherited lexicons and ranks are unchanged in prior versions.

Compact retains the 24-word full-checksum ceiling. In addition to lexical deletion proposals, trim the broad fused-object product on one role (modifier or head) using deterministic lexical evidence ranking, allowing other themed and clause branches to retain their original scope. Quirky expands its exploratory budget to 48 words and restricts v4 clause roots to subject-led assertions, excluding imperative-only roots; minimum sentence lengths two, three and four are separate deletion-only depth-product variants. Both tracks keep the same objective weights as v1 and freeze the selected codebook. Evaluate on a new 12-input-per-size selection schedule and independent 32-input-per-size holdout, with mandatory boundary-inclusive all-size qualification. Every winner must be an exact subset of its original source and retain 32 checksum bits; if no audited candidate meets the cap, fail rather than weakening the requirement. This is a bounded offline proposal sweep, not global optimisation. The 48-word Quirky budget is exploratory, not a user-confirmed permanent limit. The experiment cannot establish that any learned improvement translates to human recall.

Run 51930796446 and its regression tests passed. The selected Compact variant retained 75% of the eligible fusion head vocabulary, with no additional lexical-fraction deletion. Four proposals qualified and 21 exceeded the cap. Its exact bounds remained [24,25,174,179] words at [32,33,256,264] bytes. The preceding Compact genome contained 1,608 audit-excluded vocabulary surfaces; the selected derivative contained none. The stricter lexicon did not improve all quality measures: on the common fresh held-out schedule, weighted quality fell from .62183 to .60606, familiarity from .510 to .478, phonetic clarity from .873 to .852, and coherence from .580 to .579. Vividness increased slightly (.330 to .332). Some ambiguous, unusual or undesirable combinations remain. The audit flags are deliberately conservative and not a verified name/safety classifier.

The selected Quirky variant used the familiar scene grammar, subject-led clauses of at least four words, and 45% lexical pruning. All 60 proposals met the exploratory 48-word cap. Exact full-frame bounds increased from [32,33,230,237] to [47,48,333,343]. The preceding Quirky genome had 43 audit-excluded words; the selected derivative had none. On the common fresh holdout its weighted quality rose .49552→.65852, coherence .716→.841, vividness .534→.740, absurdity .232→.363, coolness .401→.649, familiarity .524→.689 and phonetic proxy .887→.924. Longer structures may receive better scores partly because of the training distribution; the comparison does not isolate a causal contribution from increased length. Both selected genomes retained 32-bit checksums and passed all-size recovery. The example "Golden skies advised poets" illustrates the expressive genre. Neither preference nor delayed exact recall has been measured in humans.

### 6.1.10 Context-conditioned deletion of disjoint sentence blocks

Global word filtering removes useful and poor occurrences together. We next partition the already-qualified flagship languages into rectangular products defined by an ordered sequence of graph edges and a contiguous slice of the final edge's word list. Determinism implies that these blocks are disjoint even when paths share nodes or lexical words. Each block's cardinality is the product of the relevant edge list lengths; summing over blocks recovers the exact accepted length class. A fixed SHA-256 rejection sampler chooses up to six distinct ranks per block, without enumerating its Cartesian product. Compact partitions only two-word paths and Quirky partitions all accepted paths. Sampled block rewards are uncertain group estimates, not individual pair-level acceptability judgments.

Compact uses both the prior weighted surface/lexical score and the frozen DistilBERT last-word per-subtoken pseudo-log-score difference relative to "The HEAD." The latter is a heuristic conditional lift; neutral article control can be inappropriate for plural labels or clauses, and it is not exact mutual information. Combine within-block rank percentiles equally for the contextual ordering. Quirky deliberately uses its own sampled full-scene objective without a masked-fluency penalty, because improbable personification is intentional. Compare surface ordering and a deterministic random order as controls; the latter is not matched on deleted cardinality.

For each ordering, exact integer subtraction of disjoint block capacities and a monotone binary search yield the longest deletion prefix that satisfies all four full-checksum frame bounds and the track's 32-byte cap (24 or 48 words). The half and full feasible prefixes are materialised using a deletion-prefix trie crossed with the source deterministic DAG: when an accepted prefix is removed, suppress only its acceptance, preserving longer continuations unless explicitly deleted. Recheck exact counts, original-language inclusion and resource limits. Resource-ineligible proposals are skipped. Compare a frozen baseline with the bounded deletion variants; random arms cannot be selected. Compact minimises length first and uses a fixed selection reward of the original weighted story score plus 0.1 times a capacity-weighted sigmoid-transformed retained-block lift; Quirky uses its unchanged weighted quality score. The retained-block lift is estimated from selection samples, not a measured story outcome. A separately seeded held-out evaluation recomputes quality and independently measures actual two-word context lifts for selected and baseline Compact texts only after selection. Export separate blind pair-review tasks using fresh synthetic inputs; text length is visible, so these are blinded to provenance, not to length. No human ratings or actual memory outcomes are asserted. The corrected run 51932215389 and its regression and lexical tests passed. The first attempt encountered a serialization error when the integer-only genome canonicalizer was applied to fractional research settings; this was corrected without changing the genome format. The completed experiment used 439 Compact blocks (2,602 distinct sampled phrases) and 36 Quirky blocks. Compact's feasible deletion prefixes contained 11 surface-ordered, three context-ordered, or 13 randomly ordered blocks, with respective maximum removed two-word cardinalities of 10,716, 101,832 and 157,693. All retained a 24-word full-frame bound. The unchanged Compact candidate won the eligible selection; its independent masked context lift was therefore identical to baseline (-.551649 mean of 64 per-story means, 736 two-word phrases out of 768 total). The random six-block control had a slightly higher selection score than the unchanged candidate, but was not eligible for promotion. Thus the study does not show a useful contextual-pruning gain. The random and ranked arms did not remove equal cardinality.

For Quirky, the selected surface-ranked nine-block deletion removed 15,808,156 four-word and 22,716,792 five-word clauses and produced full-frame bounds [48,50,345,355] versus [47,48,333,343] in the prior model. On the same new holdout, coherence .83457→.83780, vividness .73061→.73653 and absurdity .36162→.36805; the surface-ranked four-block candidate had higher coherence and vividness than the selected one on that holdout. A random nine-block control had a slightly higher selection proxy than the selected candidate. These differences are small, are not independent human judgments and do not establish superiority of ranked deletion. Both selected genomes passed the exact construction and all-size fixture checks with 32 checksum bits. Twelve blind whole-text comparisons were exported for Quirky; no ratings have been collected.

### 6.1.11 Fixed-width transcription and distinct-scene constructions (planned)

The preceding experiment found little benefit in further deletion. This study instead holds each qualified sentence graph byte-for-byte fixed and compares reversible mapping/layout families. Extend the existing exact-total-length, full-radix and partial-permutation constructors to arbitrary frozen research resources, preserving the historical founder ASTs. The certificate recognizer extracts only literal resource-dependent schedules, regenerates and compares the entire program AST using the previously audited arithmetic templates, then independently checks exact language capacity, nonoverlapping size schedules, inverse construction and conservative resource bounds. No unknown program is executed to infer its certificate pattern. A pinned prior checkout provides an independent canonical genome hash comparison for every historical founder.

Compact examines the existing variable-length construction, three exact-total-length spread variants, and two-word full-radix and distinct-block variants with both checksum placements. Twelve two-word blocks require C^12 >= 2^288, hence C >= 2^24; the distinct variant requires C(C-1)...(C-11) >= 2^288. Report both exact counts, since the existing cumulative mixed-length 24-word bound does not by itself establish enough capacity for twelve two-word blocks. The 32-byte ceiling remains 24; 33-byte and larger widths retain distinct size schedules but need not match their previous word bounds. No additional checksum reduction or codebook change is allowed. Fixed-block variants provide a separate optional words-only presentation adapter: canonical periods, spaces and capitalization can be reconstructed from the verified block size and a supported total word count. The existing canonical decoder is unchanged, and the same genome/checksum verification is required after reconstruction.

Quirky compares the same exact-length variants with four- and five-word full-radix or ordered partial-permutation layouts. The latter mathematically excludes repeated complete clauses across the story, without a vocabulary-sized runtime array. It does not prohibit repeated individual words, shared actors or semantic paraphrases. Its 48-word exploratory cap is retained. Report distinct-word and distinct-opening-token fractions, complete-clause repetition, clause widths and character counts, including low-entropy public boundary cases; these are transparent structural diagnostics, not human recall scores.

Selection is on 16 fresh synthetic 32-byte inputs, using the previous weighted surface/lexical criteria. Compact first minimises its exact ceiling; among candidates of that length, it rejects boundary duplicate fractions worse than the incumbent or .25 (whichever is greater), and allows a .015 proxy tolerance to prefer distinct fixed blocks, fixed blocks, then exact total length. Quirky permits a .01 proxy tolerance to prefer the proven distinct-scene construction. These are explicitly chosen engineering tolerances, not measured preferences. Use 32 independently seeded held-out examples per 32/33-byte width, with 33-byte quality reported separately rather than averaged into the primary objective. Check all four widths, mandatory public boundaries and malformed-input controls for every eligible construction before scoring, and freeze the choice before held-out evaluation. Results pending; no human memory or security qualification.

### 6.2 Contextual generalisation

The 848 contextual policy pairs include 516 training and 332 held-out pairs, grouped by 41/16 verb lemmas, and reciprocal swaps. Held-out ranking accuracy was 54.2% for target-only WordNet features, 58.4% for verb–target and 56.0% for actor–verb–target; both interaction models fit all training pairs. MiniLM whole-sentence and contextual target heads did not outperform the WordNet verb–target model. DistilBERT's seven-feature masked ranker reached 60.2% (log loss 0.6864). These differences are small, the held-out lemmas are few, and pairs within them are dependent. No independent superiority claim is justified.

Table 3 gives held-out pair ranking accuracy for the expanded illustrative quality dataset. Specialist weights were selected on training-group out-of-fold predictions, not chosen retrospectively from these values.

| Criterion | Surface | MiniLM joint | Cross-fitted mixture |
|---|---:|---:|---:|
| Coolness | 88.2% | 79.4% | 86.8% |
| Absurdity | 92.0% | 98.0% | 94.0% |
| Diligence | 87.5% | 95.0% | 87.5% |
| Vividness | 87.5% | 85.9% | 85.9% |
| Coherence | 88.2% | 68.6% | 88.2% |
| Rhythm | 87.3% | 77.5% | 87.3% |

The selected MiniLM weight was .25 for coolness, absurdity and vividness, and zero for diligence, coherence and rhythm. A larger encoder is not uniformly better. The measured accuracy is relative to assistant-authored ratings, not objective quality or memorability.

### 6.3 Search efficiency and reproducibility

The initial four-generation real-model pilot reproduced resumed and uninterrupted checkpoint state, but neither tournament changed the parents. A later matched 12-generation cheap comparison (6 parents × 4 proposals × 12 generations) qualified 85/288 offspring in mixed search and 193/288 in constructive search. The separate transformer-guided constructive pilot qualified 199/288 and changed one of four tournament parent sets. The founders and operators differ; these are combined single-seed engineering comparisons, not independent causal estimates of the transformer or genetic method. Expanded v2 grammar experiments qualified 139/192 original and 136/192 expanded offspring, but retained 33 rather than 35 words as best 32-byte full-checksum bound. Additional independent seeds, equal wall-clock budgets and full Pareto fronts should be reported before claiming general optimisation superiority.

The runtime has been tested with real frozen MiniLM and DistilBERT inference. Parallel and resume equivalence have been tested in pinned environments, not universally across floating-point platforms. A prior two-worker miniature benchmark was slower than serial (approximately 493 vs 276 ms), illustrating startup and transfer overhead; long-run scaling remains a separate experiment.

## 7. Discussion and planned evaluation

A 24-word 32-byte frame with 32 check bits needs 288 bits of full-frame capacity, or an average of 12 information bits per word at that ceiling. BIP-39 needs 11 bits per word at 8 check bits. Finite language enumeration can eliminate unused rank gaps and support variable lengths, but cannot compensate for insufficient cardinality. Linguistic constraints and frequency/phonetic filtering reduce capacity. A richer grammar can add distinct paths without extra words, or introduce punctuation/segmentation information that increases transcription burden. We must report all of these costs.

The main empirical question is whether the additional structure helps a person recover the exact sequence, not simply whether they prefer a sentence. Proposed preregistered human evaluation:

1. Recruit consenting adults and determine sample size by a power analysis based on a preliminary study; avoid claims of effect size until data exist. Obtain appropriate independent ethics review, record exclusion criteria and compensate participants fairly.
2. Use randomly generated public test payloads only. Compare standard BIP-39 word lists with equal-entropy constrained texts, matching checksum strength where possible and explicitly separating natural-length and matched-length conditions. Include wide/familiar, absurd/diligent, compact clauses and structured narrative variants. Never solicit wallet phrases or personal secrets.
3. Randomize/counterbalance presentation order, control study time, and compare immediate, delayed (e.g. 24-hour and one-week) and transcription tasks. The primary outcome should be exact payload recovery, with a predeclared criterion for assistance or correction. Secondary outcomes include word/order errors, time, perceived ease, pronunciation confusions, punctuation loss and self-rated vividness.
4. Analyze repeated observations with participant/item clustering; report uncertainty, missing data, multiple comparisons and subgroup analyses only where pre-specified. Separate training and external validation groups at language-family and algorithm-family levels. Collect blind naturalness and preference judgments independently of the policy labels.
5. Independently evaluate error detection: systematic word substitution, transposition, insertion/deletion, punctuation and case changes, phonetic confusions, and adversarially chosen valid alternatives. Compare checksum strength, size/version identification, offline recovery availability, long-term frozen manifest preservation and side channels. Require external cryptographic/security review before any secret use.

## 8. Limitations, ethics and reproducibility

This work has no human participants to date and no evidence that a generated phrase is easier to remember than a conventional mnemonic. Illustrative AI-assisted labels and lexicon rules can reflect biases, stereotypes or inappropriate senses. Language models may reward training-set shortcuts. No frozen codebook has been independently reviewed for inclusive language or real-world recovery usability. Exact proof recognizers establish particular mathematical constructions under explicit assumptions, while actual execution and error detection remain subject to finite tests. The checksum is not authentication, encryption, or protection against targeted guessing. Length, repeated patterns, externally supplied codebook identity, and the act of writing or recalling a phrase are separate threat-model issues.

All numeric results are linked to the public research implementation and CI artifacts below. Preserve source snapshots, weights/digests, manifests, test fixture seeds, raw results and software versions in a durable release before submission; CI artifacts may expire. All codebooks and datasets remain experimental. No claim of novelty over all prior work has been established; expand the literature review and conduct independent checks.

**AI-assisted work disclosure (draft, for author review):** AI tools contributed to project implementation, literature search, experiment design, illustrative data, analysis and manuscript drafting. These contributions require human author verification, including source citations and the accuracy of mathematical and empirical claims. AI tools are not authors. The final authorship, funding, conflicts of interest and venue-specific disclosure statements must be confirmed by the human authors. No human-labelled memory results are represented as AI-derived data.

## References

[1] Palatinus, M., Rusnak, P., Voisine, A., & Bowe, S. (2013). *BIP 39: Mnemonic code for generating deterministic keys*. Bitcoin Improvement Proposals. https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki

[2] Cover, T. M. (1973). Enumerative source encoding. *IEEE Transactions on Information Theory*, 19(1), 73–77. https://ieeexplore.ieee.org/document/1054929

[3] Ziegler, Z. M., Deng, Y., & Rush, A. M. (2019). Neural linguistic steganography. *EMNLP-IJCNLP*, 1210–1215. https://aclanthology.org/D19-1115/

[4] Villas Boas, Y. S., & Gonçalves, A. F. *BIP 450: Formosa—Seed encoding by themed mnemonic stories*. Draft specification. https://github.com/bitcoin/bips/blob/master/bip-0450.mediawiki (status checked 26 December 2026).

[5] Bower, G. H., & Clark, M. C. (1969). Narrative stories as mediators for serial learning. *Psychonomic Science*, 14, 181–182. https://doi.org/10.3758/BF03332778

[6] McDaniel, M. A., & Einstein, G. O. (1986). Bizarre imagery as an effective memory aid: The importance of distinctiveness. *Journal of Experimental Psychology: Learning, Memory, and Cognition*, 12(1), 54–65. https://doi.org/10.1037/0278-7393.12.1.54

[7] McDaniel, M. A., Einstein, G. O., DeLosh, E. L., May, C. P., & Brady, P. (1995). The bizarreness effect: It's not surprising, it's complex. *Journal of Experimental Psychology: Learning, Memory, and Cognition*, 21(2), 422–435. https://doi.org/10.1037/0278-7393.21.2.422

[8] Miller, G. A. (1995). WordNet: A lexical database for English. *Communications of the ACM*, 38(11), 39–41. https://doi.org/10.1145/219717.219748

[9] Princeton University. *WordNet lexicographer files and verb frames*. https://wordnet.princeton.edu/documentation/wninput5wn

[10] University of Colorado Boulder. *VerbNet lexical resource*. https://verbs.colorado.edu/verbnet/ (resource reference; confirm version and preferred paper citation with frozen corpus provenance).

[11] Lynott, D., Connell, L., Brysbaert, M., Brand, J., & Carney, J. (2020). The Lancaster Sensorimotor Norms: Multidimensional measures of perceptual and action strength for 40,000 English words. *Behavior Research Methods*, 52, 1271–1291. https://doi.org/10.3758/s13428-019-01316-z

[12] Reimers, N., & Gurevych, I. (2019). Sentence-BERT: Sentence embeddings using Siamese BERT-networks. *EMNLP-IJCNLP*. https://aclanthology.org/D19-1410/

[13] Salazar, J., Liang, D., Nguyen, T. Q., & Kirchhoff, K. (2020). Masked language model scoring. *ACL*. https://aclanthology.org/2020.acl-main.240/

[14] Kauf, C., & Ivanova, A. A. (2023). A better way to do masked language model scoring. *ACL (Short Papers)*. https://aclanthology.org/2023.acl-short.80/

Model artifacts: sentence-transformers/all-MiniLM-L6-v2 revision 1110a243fdf4706b3f48f1d95db1a4f5529b4d41 and Xenova/distilbert-base-uncased revision 395d67c8125b32d0ff69f3889b7fbeb51105da75. Exact ONNX and tokenizer digests and package versions appear in the exported research manifests. See repository source attribution for CMUdict, wordfreq, WordNet, VerbNet and Lancaster licensing.

## Research result ledger

| Experiment | Evidence |
|---|---|
| Valency filtering and exact language counts | [Run 51907160062](https://github.com/kieransimkin/ByteFables/actions/runs/51907160062), PR #16 |
| Contextual WordNet interaction study | [Run 51910229218](https://github.com/kieransimkin/ByteFables/actions/runs/51910229218), PR #17 |
| Frozen MiniLM comparison | [Run 51911106275](https://github.com/kieransimkin/ByteFables/actions/runs/51911106275), PR #18 |
| Specialist ensemble and masked scoring | [Run 51912133258](https://github.com/kieransimkin/ByteFables/actions/runs/51912133258), PR #19 |
| Real two-tier checkpoint parity | [Run 51913863987](https://github.com/kieransimkin/ByteFables/actions/runs/51913863987), PR #20 |
| Prefix-optimal bands and constructive search | [Run 51915474597](https://github.com/kieransimkin/ByteFables/actions/runs/51915474597), PR #21 |
| Expanded physical/tense capacity | [Run 51917239115](https://github.com/kieransimkin/ByteFables/actions/runs/51917239115), PR #22 |
| Compact clause syntax and 24-word capacity | [Run 51918096918](https://github.com/kieransimkin/ByteFables/actions/runs/51918096918), commit ba969072566d8d198475c222d4b35acc40d5e97d |
| Scene-conditioned clauses, past morphology and blind review sample | [Run 51920086467](https://github.com/kieransimkin/ByteFables/actions/runs/51920086467), commit e9f92b247407121e3bc31342b9201b350ab28251 |
| Agreement-aware roles and sense expansion | [Run 51925711150](https://github.com/kieransimkin/ByteFables/actions/runs/51925711150), PR #25 |
| Visual caption capacity | [Run 51926432837](https://github.com/kieransimkin/ByteFables/actions/runs/51926432837), PR #26 |
| Overlapping-prefix union, repaired resource profile | [Run 51928233015](https://github.com/kieransimkin/ByteFables/actions/runs/51928233015), PR #28 |
| Compound imagery and 24-word full-checksum milestone | [Run 51928233179](https://github.com/kieransimkin/ByteFables/actions/runs/51928233179), PR #28 |
| Lossless genome archives | [Run 51928887723](https://github.com/kieransimkin/ByteFables/actions/runs/51928887723), PR #29 |
| Initial Compact and Quirky selection | [Run 51929763378](https://github.com/kieransimkin/ByteFables/actions/runs/51929763378), PR #30 |
| Flagship lexical and narrative refinement | [Run 51930796446](https://github.com/kieransimkin/ByteFables/actions/runs/51930796446), PR #31 |
| Context-conditioned flagship block pruning | [Run 51932215389](https://github.com/kieransimkin/ByteFables/actions/runs/51932215389), PR #32 |

Maintain this ledger and the manuscript's results together. For each subsequent experiment record the exact commit, configuration, source/model digests, comparison population, data split and checksum strength, execution status, positive and negative results, and limitations. Only add measured results after inspecting completed logs or artifacts; proposed experiments belong in the methods/future-work sections.
