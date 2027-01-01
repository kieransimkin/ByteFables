# GlimmerFable live transfer results and local public preference preview — 1 January 2027

## Hosted results

PR #290 merged at f0109868877ad1d21b2d04a660326ebe0c3f81c3. Workflow states at inspection: Research quantitative charts success (53095978390); Mnemonic lexical research success (53095978381); GlimmerFable live priority transfer success (53095978452); GlimmerFable priority profile recovery success (53095978396); Tests success (53095978368). The dedicated [live priority transfer run 53095978452](https://github.com/kieransimkin/ByteFables/actions/runs/53095978452) passed. Downloaded artifact 18383704789 (140,599 bytes); independently recomputed archive SHA-256 cf408b563c2d9e8e1e5852e960f1347edc71da856f09c090c1a084fc0239e65a. Report (4,122,618 bytes) 0c74b925ef1d55e97dc1c5701ab0a244bb04faddb96fae4373d6d1781a16316c; audit 3dadc0f88aebbfc703a531ac8a0af810cdf96c7bfbbec6d9559699925d9e622b; canonical summary 96c37a16f1830bf6187b01dde0fdfd39d1d0f7b5876c88b1a5e863815eec8fd9. See [hosted ledger](glimmerfable-live-priority-hosted-v1.json). The hosted producer required 1,920 historical proxy scores and 3,072 archived priority winner sets to replay before evaluating the fresh panel.

Separate local Python calculation reconstructed all 64 deterministic public fixture digests, checked the roster of 640 fresh story records, classified 6,400 decoder receipts and recomputed all 3,328 priority/fixture winner sets and 104 aggregate profile records using exact tuple comparison and math.fsum. All checked quantities matched. All 640 explicit own-genome recoveries succeeded; all 5,760 foreign decoder attempts rejected. No same- or different-payload foreign acceptances. This is independent receipt arithmetic, not independent execution of the frozen codecs or scoring models. Historical replay counts are producer receipts. The fresh domain is public and fixed, not a private holdout. No inference of universal uniqueness.

| Width | Full-pool distinct winning memberships | GlimmerFable-only distinct winning memberships | Mean finalist-only distinct winners per fixture |
|---:|---:|---:|---:|
| 256 | 109 | 95 | 2.96875 |
| 264 | 118 | 95 | 2.96875 |

These count the union of winners of all 26 orders, not the number of unique genomes across the full experiment. Both finalist-only cohorts retain the same 23/24-word lengths. Illustrative fixed priorities, finalist-only pool, means rounded to six decimals:

| Width | First objective | Coherence | Absurd | Diligent |
|---:|---|---:|---:|---:|
| 256 | Coherence | .686458 | .137682 | .056945 |
| 256 | Absurdity | .675490 | .143823 | .056187 |
| 256 | Diligence | .680885 | .139632 | .058052 |
| 264 | Coherence | .673678 | .125012 | .052883 |
| 264 | Absurdity | .670120 | .128276 | .053295 |
| 264 | Diligence | .668953 | .126039 | .053929 |

The style-first orders modestly increase their chosen existing proxy relative to coherence-first, at the cost of coherence. The five proxy heads have different definitions and numerical scales; no cross-head subtraction, inference or calibrated user preference claim. Figure R149 shows the within-head means. Rendering has not been visually checked.

## Public preview operator workflow

The new local experimental tool reuses the pinned certified genome loader and scorer construction rather than copying archived scores. It intentionally accepts only deterministic public fixtures (32 or 33 bytes and index 0–31). No free-form payload, wallet entropy, BIP39 phrase or production encoder. Download and extract the existing artifacts using the following run IDs: frozen 51981473040 (mnemonic-descriptive-pair-research), extended 52217309784 (compact23-matched-fitness-ablation), original 52218196032 (glimmerfable-fixed-candidate-panel), and public panel 53085797704 (syntaxfable-codec-panel). The exact file hashes are checked by the reused loaders. From the repository root, using Node 22:

```sh
node experiments/mnemonic/glimmerfable-public-preview.mjs list
node experiments/mnemonic/glimmerfable-public-preview.mjs preview frozen-input extended-input original-panel public-input/syntaxfable-codec-panel.json 32 0 glimmer coherence absurd diligent
```

Other named aliases: recall, semantic, compact. The tool also accepts the exact slash-separated priority orders printed by list. Choose all for the full ten-genome pool; glimmer restricts to the eight finalists. Multiple preferences share the same candidate evaluation. Every eligible candidate must recover the exact fixture before any results are emitted, and certified word bounds and finite proxy values are required. Output retains all exact top ties, actual canonical story text, five machine scores, word count, story hash and complete recovery record. The aliases designate specific fixed orders rather than aggregating over all orders with that first objective. Copy a winner's record object into a local JSON file and recover using the original width and fixture index:

```sh
node experiments/mnemonic/glimmerfable-public-preview.mjs recover frozen-input extended-input original-panel public-input/syntaxfable-codec-panel.json 32 0 public-record.json
```

Recovery re-encodes the named public fixture with the supplied full immutable genome ID, requires exact sentence identity, and uses only that genome to decode. It rejects arbitrary text, unknown IDs, wrong width/index and altered records. It does not authenticate the external ID, provide sentence-only recovery, or qualify arbitrary secret inputs. Keep the whole record and the named public fixture information. No changes to the frozen codec IDs, scorer definitions, corpus or production catalogue.

Four fabricated unit tests and an artifact-only integration workflow added. Hosted qualification uses actual frozen encoders and scorers, both widths, fixed indices 0 and 31, both pools and all 26 orders (208 profile comparisons). Recompute winners and compare exact story hashes, scores and word counts against the pinned live report, then verify explicit recovery for each winner. Publish only deterministic public examples and a qualification receipt. The actual preview tests, example artifact and figure rendering are pending hosted execution.

## Dated source register

1 January 2027: original #290 workflow metadata, checksum-verified live-transfer archive and independent local Python receipt calculations; existing pinned frozen genome, scorer, public fixture and recovery implementations, prior ledgers and documented objective orders. No new literature claim or research method: an operator interface and exact replay test of previously specified deterministic criteria. No actual human judgments, model promotion, or new training.
