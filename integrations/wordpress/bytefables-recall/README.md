# ByteFables Recall — WordPress plugin (development preview)

WordPress 6.4+, PHP 8.0+, HTTPS, single-site installation. Install the ZIP artifact from the WordPress plugin checks workflow (or copy this folder into wp-content/plugins/bytefables-recall), activate, then go to **Tools → ByteFables Recall**.

Collection is disabled by default. Enter a completed participant information/privacy notice and explicitly confirm approved study arrangements before enabling. This is an operator gate, not an approved consent workflow. Issue one confidential link per form and distribute privately. The link contains a random 256-bit bearer token in the fragment, not the HTTP query. The database stores only its hash. The hosted page retains local progress and submits only on the participant's explicit action; it still supports offline JSON export. No account or email required. Quick demos cannot submit.

The service validates the frozen form/slot/item mapping, ordered timestamps, schema, response lengths, ratings and notice version, retains late/nonadherent records for separate eligibility assessment, and preserves blank versus skipped responses. Identical retries return the same receipt; a changed record cannot overwrite an accepted one. A conditional database update enforces one completed record per form. Invitation rotation applies only to pending forms; withdrawal erases stored responses and notice metadata and retires the form. No public read API. Admin actions require manage_options and CSRF nonces. The same-origin HTTPS page embeds the original 48 phrases in one HTML file; the separate standalone HTML remains unchanged. Only admins see server statistics. There is no feedback during study.

**Private storage:** a dedicated database table stores coded response JSON, timestamp, record hash, and the accepted information-notice version and text. A code is not anonymisation. WordPress/database admins can access raw text. Configure TLS, encryption of database/backups, least-privilege access, server request-size/rate limits, no request body logging, no caching for the study URL and submission REST route, retention, consent, and deletion arrangements. Disable collection to close submissions. Uninstall/deactivation does not automatically erase research records. Browser progress is not encrypted and clearing it does not withdraw server data. Exports and backups must be handled separately. Do not recruit until governance and participant materials are approved. Client timing/adherence are self-reported; the embedded phrases are inspectable. A token does not authenticate identity or prevent cheating.

**Scale:** 24 forms / 3 content cohorts, fixed pilot only, not the powered confirmatory sample. Reusing a form for multiple participants is deliberately rejected. Larger studies require a versioned expanded bank and allocation policy. No live public leaderboard.

**Analysis:** Tools > ByteFables Recall displays eligible observed counts, missing/blank responses, exact-word recall, word error rate and ratings. The admin export is a JSON array of the original scorer-compatible records. Split into individual files locally in a restricted directory, then use the frozen expanded-study key with 3 cohorts and 8 items per participant:

```sh
mkdir -p restricted-responses
node --input-type=module -e 'import {readFileSync,writeFileSync} from "node:fs"; for(const r of JSON.parse(readFileSync("bytefables-recall-records.json"))) {if(!/^p-[a-f0-9]{20}$/.test(r.slot))throw Error("Invalid slot");writeFileSync("restricted-responses/"+r.slot+".json",JSON.stringify(r),{flag:"wx",mode:0o600});}'
node experiments/mnemonic/compact23-recall-expanded-study.mjs prepare FROZEN_INPUT restricted-key 3 8 8
node experiments/mnemonic/compact23-recall.mjs score FROZEN_INPUT summary.json restricted-key/researcher-only/study-key.json restricted-responses/*.json
```

Keep raw records, keys and exports out of Git and CI. The WordPress dashboard does not implement the byte decoder or inferential statistics; the existing pipeline remains authoritative for those.

CI lints PHP, tests strict record validation and statistics with synthetic fixtures, checks the embedded bank against the offline source and checks JavaScript syntax, and creates an installable ZIP. A live WordPress/database/browser integration and independent privacy/security review are still required before deployment.
