# Prior-art and study-design search — 28 December 2026

Scope: preliminary targeted search, not a systematic review or patent search. Databases/interfaces: web search over arXiv, ACL Anthology, NDSS/USEC, publisher indexes, RFC Editor, canonical Bitcoin BIPs and academic/institutional repositories. Searches used:

- BIP 450 Formosa mnemonic stories entropy grammar
- mnemonic sentence encoding random bits memorable passwords narrative stories human recall study passphrases Bonneau Shay
- human memorability mnemonic cryptocurrency seed phrases study BIP39 story memory recall
- arxiv entropy encoding natural language mnemonic sentences reversible grammar cryptographic mnemonic memorability
- randomly generated grammatical passphrases sentence memorability study passphrases grammar
- Bower Clark 1969 narrative stories mnemonic serial learning words recall Roediger Karpicke 2006 testing effect
- arxiv natural language steganography arithmetic coding Ziegler Deng Rush 2019 distribution preserving
- bibliographic follow-ups for Bower/Clark, Das/Hong/Schechter, Blocki et al., RFC 1751, BIP39, Yang et al., mnemonic passphrase guidance

## Closest overlap

Existing manuscript references [1] BIP-39, [3] Ziegler/Deng/Rush (2019), [4] Formosa BIP-450 (draft; assigned 2026-05-15), [5] Bower/Clark (1969) were revisited. Primary links: https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki ; https://aclanthology.org/D19-1115/ ; https://github.com/bitcoin/bips/blob/master/bip-0450.mediawiki ; https://doi.org/10.3758/BF03332778 . Review level: specification/abstract and indexed narrative-memory abstract. Formosa is especially relevant and already recorded in the manuscript; no independent implementation benchmark yet. BIP-39 is a 24-word 256-bit-entropy baseline, not the internal Control24. Neural linguistic steganography targets language-distribution matching, not our memory task.

## New references and evidence boundaries

- [15] McDonald, D. L. (1994). *A Convention for Human-Readable 128-bit Keys*. RFC 1751. https://www.rfc-editor.org/info/rfc1751/ — checked 2026-12-28; specification. Reversible 128-bit to twelve English words; historical precedent, not a recall study.
- [16] Shay, R., Kelley, P. G., Komanduri, S., Mazurek, M. L., Ur, B., Vidas, T., Bauer, L., Christin, N., & Cranor, L. F. (2012). Correct Horse Battery Staple: Exploring the Usability of System-Assigned Passphrases. *SOUPS 2012*. https://pgk.io/papers/2012-correct-horse-battery-staple-exploring-the-usability-of/ — checked 2026-12-28; published abstract. 1,476-participant comparison; word-based secrets did not automatically improve recall; entry burden and errors matter.
- [17] Bonneau, J., & Schechter, S. (2014). *Towards reliable storage of 56-bit secrets in human memory (extended version)*. MSR-TR-2014-95. https://www.microsoft.com/en-us/research/publication/towards-reliable-storage-of-56-bit-secrets-in-human-memory-extended-version/ — checked 2026-12-28; technical report abstract. Spaced learning of assigned 56-bit secrets; not evidence for single-exposure 256-bit recall.
- [18] Das, S., Hong, J., & Schechter, S. (2016). Testing Computer-Aided Mnemonics and Feedback for Fast Memorization of High-Value Secrets. *USEC 2016*. https://www.microsoft.com/en-us/research/publication/testing-computer-aided-mnemonics-and-feedback-for-fast-memorization-of-high-value-secrets/ — checked 2026-12-28; published abstract. Self-generated narratives linking six secret words, repeated training; distinguish exact recall, minor errors and hinted recovery.
- [19] Blocki, J., Komanduri, S., Cranor, L., & Datta, A. (2015). Spaced Repetition and Mnemonics Enable Recall of Multiple Strong Passwords. *NDSS 2015*. https://www.ndss-symposium.org/ndss2015/ndss-2015-programme/spaced-repetition-and-mnemonics-enable-recall-multiple-strong-passwords/ — checked 2026-12-28; published abstract. Person-action-object cues and repeated retrieval; interference with four stories relative to one or two. Use published version rather than conflating preliminary arXiv percentages.
- [20] Fiorentini, V., Shao, M., & Medero, J. (2017). Generating Memorable Mnemonic Encodings of Numbers. arXiv:1705.02700. https://arxiv.org/abs/1705.02700 — checked 2026-12-28; preprint text. Major-system phoneme mappings, POS templates and n-gram models encode numbers as sentences; close prior art for constrained learned generation.
- [21] Cheng, Y., Xu, C., Hai, Z., & Li, Y. (2020). DeepMnemonic: Password Mnemonic Generation via Deep Attentive Encoder-Decoder Model. arXiv:2006.13462. https://arxiv.org/abs/2006.13462 — checked 2026-12-28; preprint text. Neural password mnemonic generation; differs from a full arbitrary-binary exact rank/unrank codec.
- [22] Juang, K., & Greenstein, J. (2018). Integrating Visual Mnemonics and Input Feedback With Passphrases to Improve the Usability and Security of Digital Authentication. *Human Factors*, 60(5), 658–668. https://doi.org/10.1177/0018720818767683 — checked 2026-12-28; published abstract. 50 participants in two sessions; multiple intervention features bundled, so no isolated causal estimate of syntax.
- [23] Karpicke, J. D., & Roediger, H. L., III (2007). Repeated retrieval during learning is the key to long-term retention. *Journal of Memory and Language*. https://doi.org/10.1016/j.jml.2006.09.004 — checked 2026-12-28; published abstract. Retrieval tests alter later retention; separate repeated-recall schedule from single delayed test.
- [24] Jacobs, C. L., Dell, G. S., & Bannard, C. (2017). Phrase frequency effects in free recall: Evidence for redintegration. https://pmc.ncbi.nlm.nih.gov/articles/PMC5734641/ — checked 2026-12-28; indexed abstract. Phrase frequency benefited recall in adjective-noun pairs; lexical frequency alone does not capture phrase familiarity.
- [25] Yang, W., Li, N., Chowdhury, O., Xiong, A., & Proctor, R. W. (2016). An Empirical Study of Mnemonic Sentence-based Password Generation Strategies. *ACM CCS*, 1216–1229. https://doi.org/10.1145/2976749.2978346 — checked 2026-12-28; published abstract. Instructions influence security and perceived workload; human-chosen passwords are not uniform random payloads.
- [26] Bonneau, J., & Shutova, E. (2012). Linguistic properties of multi-word passphrases. *USEC 2012*. https://www.jbonneau.com/doc/BS12-USEC-passphrase_linguistics.pdf — checked 2026-12-28; author publication abstract. Human choice is biased toward familiar phrases; do not select the nicest encoding per secret without auditing effective distribution.

## Leads / limitations

- Improving Recall and Security of Passphrases Through Use of Mnemonics (ISI publication record, https://www.isi.edu/results/publications/16322/improving-recall-and-security-of-passphrases-through-use-of-mnemonics/ ; indexed abstract). Mnemonic hints/guided human phrase choice differ from deterministic assigned entropy; complete bibliographic details and methods not yet reviewed.
- Improving Security and Usability of Passphrases with Guided Word Choice (ACSAC 2018 programme, https://www.acsac.org/2018/program-files/s234.html ; indexed abstract). Useful future comparator for choice, not evidence for exact uniform codec performance.
- A Large-scale Analysis of the Mnemonic Password Advice (NDSS 2017 programme, https://www.ndss-symposium.org/ndss2017/ndss-2017-programme/large-scale-analysis-mnemonic-password-advice/ ; abstract). Human-choice password generation; not direct evidence about machine-assigned exact binary encodings.
- BIP39/450 mirrors and duplicate abstracts were deduplicated to canonical references. Karpicke and Jacobs full publisher pages were unavailable during opening; claims limited to indexed abstracts. Yang et al. DOI and authors verified via institutional metadata; full-text review pending. No claim to have read entire papers for abstract-only entries. Preprint vs final NDSS Blocki percentages differ; cite published version and do not combine them.
- Follow up with systematic forward/backward citation tracing, database-specific queries, full-text extraction of study populations, exclusions, timing, entropy, outcomes and confidence intervals, and a pinned BIP-450 implementation comparison. Search for additional reversible code families and negative recall results. Record exclusions and screening decisions. This first pass cannot establish absence of similar work.

## Actionable next steps

1. Keep Compact23 frozen. Compare BIP-39 and Formosa using public synthetic vectors and report entropy, redundancy, word/character counts, external codebook requirements, inverse, corruption acceptance and interoperability separately.
2. Pilot workload (one/two vs eight phrases), interface comprehension, adherence and response completion. Do not use pilot outcome inspection to change the confirmatory analysis covertly.
3. Separate single-exposure 24-hour recall from repeated retrieval / longer retention experiments; no feedback or hints in the primary test. Assess exact payload, word errors, wrong acceptance and time/effort independently.
4. Study phrase-level familiarity, coherence, imagery and intrusions. Review potentially distressing/adult words and explicitly version any restricted stimulus sampling; do not change the codec or hand-edit phrases.
5. The WordPress service should support fixed study/version/assignment metadata, private storage and export, and record completion without revealing performance mid-study. Do not publish a live participant leaderboard or enable recruitment without governance approval.

See manuscript section 2 and References [15]–[26]. No human data or registered design changes.
