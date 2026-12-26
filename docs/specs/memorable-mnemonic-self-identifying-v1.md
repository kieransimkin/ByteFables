# BFM1 self-identifying mnemonic research

This is a distinct experimental public/synthetic format, not the BFM0 header format and not approved for storing secrets. BFM0 files and mappings remain unchanged. There is no runtime model, corpus lookup, entropy rejection or external metadata.

## First-word profile identification

Eight existing conditional profiles (absurd/diligent × general/phonetic-clear/two-syllable, plus alternating general/clear) are supported. Freeze the explicit opening-word assignments and source graph digests in self-identifying-v1.json. The sorted roots of each original style are allocated round robin among its applicable profiles and one reserved slot; intersect with each profile's permitted first-word set. The resulting 206 opening words are disjoint across profiles; 88 of the original roots remain unused as opening identifiers. Opening words carry ordinary sentence content; no extra marker is appended. Later sentences retain the full source grammar. The alternating profile still starts in either style and finishes only after complete pairs. All profile mappings are fixed: never reallocate a used opening word in a compatible format. Future versions need a distinct namespace/disjoint opening assignments or an explicit version marker. This decoder does not autodetect arbitrary legacy sentence formats.

Each source graph is SHA256-fingerprinted using UTF-8 JSON.stringify in existing deterministic graph order; the manifest digest is 146bd1d5ae8257af9fc24801101f58ac8170a1b22a3d0da716b1e49f1d7e1d3f. The graph digest covers node and edge order and every word order, not just vocabulary membership. The profile digest is SHA256 of the manifest profile object's exact JSON.stringify bytes. Source graph changes require a new format or new disjoint profile assignment. The research decoder validates the manifest and graph hashes at load.

## Exact size identification by rank intervals

For each profile, count all nonempty sentences/stories in ascending total word length using the existing finite-state counted grammar. The first transition uses its restricted opening grammar, later transitions use the full corresponding language. Within a word count order by transition, sentence rank, suffix rank as in alternating.mjs.

Payload sizes are 32, 33, 256, 264 **bytes**, in that order. For size n, form the integer x from payload bytes followed by four checksum bytes (big endian, retain leading zero bytes). Checksum is the first four bytes of SHA256 over ASCII `BFM1:<profile-id>:<n>:sha256-32:<profile-digest>\n` followed by the payload bytes. Let T(n)=2^(8n+32) and O(n)=sum T(m) for earlier sizes. Rank = O(n)+x. The disjoint half-open intervals [O(n), O(n)+T(n)) identify the byte length exactly, even when different sizes share a word count. No additional header or length word. Decoder finds the unique profile from the first word, ranks the exact canonical story, identifies the interval, restores n+4 bytes by left-padding the frame integer, validates checksum and exact canonical text. Ranks beyond the final interval are rejected. For a given size the maximum word count is the first W whose cumulative grammar capacity reaches the interval end. These are minimal worst-case word bounds within this fixed ordered allocation, not a global English optimum. This version uses contiguous rank intervals, not BFM0's spread mapping. As a result some low-valued frames are much shorter; variable output length can leak information about numeric frame range, so do not claim a constant-length or side-channel-resistant secret format. The checksum is an accidental-corruption detector, not authentication or encryption. No BIP39 passphrase/seed derivation is implied.

## Development results

4160 synthetic frame-integer roundtrips across eight profiles × four sizes, including boundary values, profile detection, size detection and exact rank recovery. Sixteen fixed checksum-framed reference vectors (32 and 33 bytes per profile) are generated independently with a SHA256 implementation checked against standard empty/abc vectors; the Node reference uses node:crypto. Full byte-framing tests cover all sizes with leading zeros and all-one bytes, plus strict invalid syntax and altered text cases. CI must verify the vectors and tests.

| Profile | Opening words | 32 B | 33 B | 256 B | 264 B |
|---|---:|---:|---:|---:|---:|
| absurd-conditional-en-gb | 32 | 41 | 42 | 291 | 300 |
| absurd-clear-en-gb | 25 | 43 | 44 | 302 | 312 |
| absurd-two-syllable-en-gb | 22 | 44 | 45 | 307 | 317 |
| diligent-conditional-en-gb | 17 | 51 | 52 | 361 | 372 |
| diligent-clear-en-gb | 16 | 53 | 54 | 374 | 386 |
| diligent-two-syllable-en-gb | 5 | 66 | 67 | 465 | 480 |
| alternating-conditional-en-gb | 49 | 46 | 47 | 323 | 333 |
| alternating-clear-en-gb | 40 | 47 | 49 | 335 | 346 |

All counts include checksum and self-identifying framing (no metadata words). These use existing manually curated grammars; the corpus-expanded candidates from PR #5 remain review-only. No human memory qualification or independent security review. Next compare profile-aware capacity allocation and improve language quality, add a second independent decoder and user trials. A production standard must resolve output-length leakage, stable version namespace, error recovery policy and fully audited lexicons first.
