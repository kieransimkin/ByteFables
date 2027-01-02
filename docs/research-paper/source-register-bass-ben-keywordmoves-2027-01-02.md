# Source register — Bass Ben & Friends KeywordMoves sweep

**Recorded:** 2 January 2027  
**Scope:** Search visibility and editorial asset targeting only; not a scientific claim about mnemonic capacity or memorability.  
**Native tool:** KeywordMoves 0.6.4  
**Primary report:** `REPORT.md`, *Bass Ben & Friends — extensive KeywordMoves sweep*, complete, 2 January 2027.  
**Machine-readable report-backed snapshot:** [`data/keyword-research/bass-ben-keywordmoves-2027-01-02.json`](../../data/keyword-research/bass-ben-keywordmoves-2027-01-02.json).  
**Human-readable summary:** [`docs/keyword-research/bass-ben-keywordmoves-2027-01-02.md`](../keyword-research/bass-ben-keywordmoves-2027-01-02.md).

## Primary research record

The original native run used 48 explicit source tasks: 34 free public YouTube suggestion seeds, 12 Wikimedia article-reading windows, one Apple GB storefront sample and one offline historical-register import. Forty-six tasks returned and two were unavailable. The exact source plan and validated plan are preserved in the local media-pack run folder as `research-plan.json` and `validated-plan.json`; their exact query strings and plan digest have **not** been copied into this repository, so this register does not reconstruct or invent them.

The first run's Windows CP1252 Unicode serialization discarded collected JSON. It is excluded as a source of recovered counts. One bounded replacement run used UTF-8 per-task journal files and produced the report-backed native totals. There were no automatic retries, pagination or provider fallback. Seventy-seven requests were recorded for returned tasks; the two unavailable tasks did not report exact request counts. The plan ceiling was 81 requests. No paid APIs, external account authorizations, credentials, model inference, audio/music download, private dossier text submission or public publishing occurred.

## Source inventory and evidence interpretation

| Source | Date / scope | Result used | Access / limitations |
|---|---|---|---|
| YouTube public-form suggestion provider | 34 explicit seeds; 32 returned | 586 suggestion rows; 520 distinct normalized phrases | Free public form. Vendor High/Medium/Low tiers are within-batch only; geography unknown; not calibrated volume or difficulty. The provider changed the requested seed in 21/32 returned tasks. |
| English Wikipedia daily article views | 1–30 December 2026; 12 article windows, each 30/30 days | 12 global reading-attention observations | Public pageview data. Reading attention is not search volume, UK demand or music listening. |
| Apple iTunes GB storefront | One sample, 100 records | 17 exact artist-name matches mapped to known release appearances; 83 other artists excluded | Public storefront availability only; not demand/popularity. No previews downloaded. |
| Historical Ahrefs UK Google phrase-match register | 11 November 2026; 648 rows across 44 lookups and 36 family seeds | Censored monthly bands for a small set of broad phrases | Historical provider-displayed ranges, not exact counts or refreshed values. The full historical register remains a separate source file. |
| Existing Search Console and channel-query observations | Existing register, latest evidence dated 30 December 2026 | Qualitative summary of sparse first-party signals; raw values not published | Exact query/page/country rows, impressions, clicks, positions, channel-query shares, denominators and comparison windows are withheld from the public repository. Partial joins do not support growth or conversion claims. |
| Current public publisher/search-result context | 2 January 2027 sweep | 12 normalized observations | Context for home listening, family events and adjacent listening categories; not a demand metric or rank forecast. |

The report records 1,506 native result rows: 586 YouTube suggestions, 12 Wikimedia observations, 100 Apple GB catalogue records and 808 historical observations. Separately it records 200 exact contiguous phrases extracted from the dossier (not demand), 12 normalized current public observations and 63 editorial proposals (54 direct/adjacent, nine exclusions). The existing campaign register of 763 proposed and 45 adopted rows across five platforms was not overwritten.

## Editorial target interpretation

The first five suggested targets are ordered editorially, not by volume: `nursery rhymes dance mix`, `drum and bass nursery rhymes`, `kids dance music playlist`, `family dance music`, and `number songs for kids`. Two secondary tests are `children's party dance songs` and `toddler dance along music`. Every phrase must be matched to a real collection or exact recording. No current UK absolute search volume or organic competition was independently refreshed.

The 200 literal dossier phrase candidates are held in the local-only `literal-dossier-keywords.json` alongside `dossier-reference-text.txt`. They are private-source text evidence and are not committed here. Their count is recorded separately from SEO observations; phrase occurrence is not search demand.

## Public context references consulted

- Bass Ben & Friends official catalogue and public crew profiles: https://kieransimkin.co.uk/bass-ben/ — primary asset identity and positioning.
- Playery kitchen disco playlist: https://playery.co.uk/library/playery-playlist-kitchen-disco — home/parent listening context.
- Apple GB kitchen disco playlist: https://music.apple.com/gb/playlist/kitchen-disco/pl.b83ad3534fbc4e6885a88e3e83c208c4 — home/parent listening context.
- Big Fish Little Fish: https://bigfishlittlefishevents.com/about/ — family event/ticket intent, not generic listening demand.
- Turner Contemporary Tiny Disco Club: https://turnercontemporary.org/whats-on/events/tiny-disco-club — family event/ticket intent, not generic listening demand.
- Veni Amin's Drum for Kids: https://ven1aone.com/my-music/ — adjacent listening category example, not a Bass Ben competitor keyword.
- The Countdown Kids / Vuducru compilation: https://open.spotify.com/album/6eedC9UrvbtrZv8xRgwT5M — adjacent category example, not a Bass Ben competitor keyword.

The report also points to [KeywordMoves PR #25](https://github.com/kieransimkin/keywordmoves/pull/25), which provided UTF-8 JSON/machine-output support. The report states that 2,256 Python tests and 37 browser fixture tests passed in isolated cloud; that change was not deployed to Dragon at the time of the report. This is implementation provenance, not a source of keyword-demand evidence.

## Unavailable and unverified items

- Two YouTube suggestion tasks were unavailable; their exact request counts were not recorded.
- Exact seed strings, source task IDs, plan SHA-256, full native row content and the 63 individual proposal rows are retained in the local run exports but are not present in this repository snapshot.
- Current absolute UK volumes and organic competition were not refreshed.
- The report's public result sample is small and does not establish rankings, guaranteed reach or a best publishing time.

Do not fill these gaps with inferred values. Transfer the original non-private exports with their original bytes and hashes when available; preserve the two unavailable tasks as unavailable.

## Repository treatment

The SEO snapshot is stored under `data/keyword-research/`, outside the mnemonic experiment vocabulary. The artist-owned terminology corpus and the 200 literal phrase extraction remain separate. Search metrics and editorial targets must not enter the GlimmerFable grammar or decoder without an independent, explicit lexical and contextual qualification process.
