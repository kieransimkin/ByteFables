# Compact clause syntax experiment (v3)

Motivation: the measured v2 full-frame bounds were 33 words (wide) and 38 (familiar) for 32-byte inputs at 32 checksum bits. We now test new grammatical structures rather than broadening noun/verb cross-products.

This separate pack selects the two physical v2 baseline profiles unchanged and adds three cumulative variants per tier: (1) subjectless imperative clauses using verified base forms of existing transitive verbs and their exact action-specific objects/modifiers; (2) plural-subject two-word intransitive clauses using attested base verbs with a first-sense matching-lemma no-complement frame (WordNet frames 1 or 2) in selected lexical classes; (3) definite-article singular subjects from reverse plural morphology, retaining known past forms and verified regular third-person inflections for corresponding transitive branches. A definite article is required; no bare singular count nouns. All original plural transitive paths are retained. New profiles have versioned compact identifiers and explicit syntax marker compact-v1 in the existing valency manifest format. Original valency graph implementation and ranking remain unchanged. Intransitives, imperatives and singular branches are hypotheses, not fully validated English: sense ambiguity, mass/plural morphology, command/narrative mixing and inappropriate terms remain possible. The lexical filtering is conservative, not an inclusive-language guarantee.

The compact compiler adds deterministic token-disjoint root/action branches and rejects collisions. Singular targets retain existing number and object modifiers. The original BFL exact rank, checksum and certificate machinery is unchanged. Compact founder caps are 2 and 6 words (old profiles retain 3/5); cap mutations may explore 2..6 only for compact grammar IDs. Optional model scoring was trained mainly on prior SVO forms, so masked compatibility may abstain and existing quality scores are out-of-distribution on new clauses. No learned model has been retrained here.

Benchmark: check original graph identity and exact language inclusion for each successive variant, compile exact sentence counts by word length, compute total canonical story capacity through 24 words with the single-state repeat machine, report log2 capacity and gap to 288 full-frame bits, and verify all four sizes at 32 and separately 8 checksum bits. Count canonical sentence boundaries as distinct. Use fresh public fixtures and frozen surface reward weights; no human recall data. The 24-word objective is not assumed achieved merely because of extra grammar paths. Run the dedicated mnemonic-compact-clauses workflow on the pinned PR #22 artifacts. The generated compact pack can be passed to the opt-in constructive search; retain source licenses, artifact digests and the exact old manifests.

## Executed results

[Run 51918096918](https://github.com/kieransimkin/ByteFables/actions/runs/51918096918) passed, as did Tests and Mnemonic lexical research for commit ba969072566d8d198475c222d4b35acc40d5e97d. Exact 32-byte full-frame ceilings:

| Variant | Wide, 32-bit | Wide, 8-bit | Familiar, 32-bit | Familiar, 8-bit |
|---|---:|---:|---:|---:|
| Physical v2 | 33 | 30 | 38 | 35 |
| Imperative | 33 | 30 | 38 | 35 |
| Intransitive | 29 | 26 | 32 | 29 |
| Agreement | 29 | 26 | 32 | 29 |

There were 1,004 candidate intransitive surfaces; 991 were eligible for the wide grammar, 608 for familiar. There were 1,899 new evidence words. Wide agreement vocabulary is 4,152 distinct tokens, but cumulative 24-word capacity is only 244.40045 bits (43.59955 bits below the 288-bit full-frame requirement, 19.59955 below the separate 264-bit control). The two-word language has 1,218,701 sentences. Full-checksum wide bounds across four sizes: 29/30/204/210. Familiar: 32/33/227/234. All 16 profile/checksum combinations passed 24 fixtures each. Wide intransitive coherence proxy declined from .615 to .457 and absurdity .244 to .114; these scores are out-of-distribution illustrative proxies. The wide singular branch gives no improvement in the short-frame ceiling. New lexemes need review; no fresh evolutionary pilot or human study in this revision. The source grammar/evidence hashes are 030d0ab3774f5548ee1d8a3a8fe9c30fc7f4e76864a89f9ccae0b05c3cb93021 and 4a4b2c2e6b1f6285a4f5a77fdbbc3b87011d6134bb55b09127ca996a47b1de43.
