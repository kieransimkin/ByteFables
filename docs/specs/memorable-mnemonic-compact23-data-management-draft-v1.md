# Compact23 / Control24 study data-management plan (DRAFT)

**Status:** incomplete planning document. It is not a legal assessment or an approved institutional data-management plan. Do not collect participant data until the responsible data controller / sponsor has completed and approved it.

## 1. Data categories

| Data | Examples | Intended location |
|---|---|---|
| Researcher-only study key | Cohort, slot, item, codec, payload, expected story text | Restricted researcher storage |
| Allocation manifest | Random participant code to slot mapping, timestamp, hashes | Restricted researcher storage, separate from responses |
| Participant learning packet | Synthetic story text, item IDs, ratings fields | Given only to the assigned participant |
| Participant recall packet | Participant slot, item IDs, typed response, timestamps, adherence and ratings | Restricted response store after return |
| Scored summary | Pseudonymous slot/item IDs, cohort, codec, position, delay, eligibility, ratings, outcomes; no response text or payload | Restricted analysis store |
| Consent records | Method and evidence of consent; may identify a participant | Separate restricted consent store |
| Recruitment / contact records | Only if required by the approved recruitment process | Separate restricted store; collection not yet decided |

## 2. Data minimisation

Use synthetic payloads only. Do not request or accept real mnemonic phrases, passwords, wallet material, private keys or genuine secrets. Tell participants not to enter names, contact details or other personal/sensitive information in free-text responses. If such information is submitted accidentally, isolate it and follow the approved incident/deletion procedure; do not copy it into analysis exports.

The random participant code is a pseudonymous identifier. The study key and allocation manifest make records linkable to a study slot. Do not describe the dataset as anonymous unless the responsible controller has confirmed that re-identification is no longer reasonably possible.

## 3. Separation and access

Keep the study key and frozen codec inputs, participant-code allocation manifest, raw participant responses, consent records and de-identified scored summaries logically and, where practical, physically separate.

The researcher-only key and allocation manifest must not be placed in participant folders or public repositories. Raw responses, participant packages, allocation manifests and consent records must never be committed to GitHub or uploaded as CI artifacts. CI may use synthetic fixtures only.

**Storage location:** [must be specified]  
**Encryption at rest / in transit:** [must be specified and verified]  
**Authorised roles:** [must be named]  
**Backup and recovery:** [must be specified]  
**Transfer method:** [must be specified and approved]

## 4. Identifiability and withdrawal

The participant code allows a response packet to be located without placing a name in the response file. If consent records or recruitment records link a person to a code, those records remain personal data and must be protected separately. The approved protocol must explain how a participant can request withdrawal using their code, the exact withdrawal cut-off, how deletion is performed across backups and working copies, and when records become irreversibly aggregated or anonymised.

**Withdrawal deadline / rule:** [must be decided]  
**Contact route:** [must be supplied]  
**Deletion procedure and backup expiry:** [must be specified]

## 5. Lawful basis, controller and governance

**Data controller:** [must be identified]  
**Institutional sponsor / responsible organisation:** [must be identified]  
**Lawful basis and any additional conditions:** [must be determined by the controller with appropriate advice]  
**Privacy notice / participant rights contact:** [must be supplied]  
**Ethics / governance approval reference:** [must be supplied]

This draft does not select a lawful basis, determine whether any special-category data are involved, or decide whether an exemption applies. The controller must make and document those determinations before collection.

## 6. Retention, sharing and publication

**Retention period:** [must be set under the sponsor/controller policy]  
**Secure deletion date / trigger:** [must be specified]  
**Archive location and access:** [must be specified]

The default proposal is to share aggregate results and reproducibility code only. Do not publish raw free-text responses or verbatim quotations by default. Any broader sharing of participant-level data requires a separate approved decision, participant information and consent where required, and a disclosure-risk review.

## 7. Security and incident response

Document who can access each data store, how access is granted/revoked, how files are encrypted, how backups are protected, and how a suspected loss or disclosure is escalated. The response procedure for accidental entry of personal information or real secret material must be agreed before recruitment.

**Incident contact and reporting route:** [must be specified]  
**Access review cadence:** [must be specified]

## 8. Approval checklist

- [ ] Controller and sponsor identified.
- [ ] Lawful basis and privacy notice approved.
- [ ] Storage, encryption, access, backup and transfer arrangements verified.
- [ ] Retention and deletion schedule approved.
- [ ] Withdrawal process and cut-off approved.
- [ ] Consent records separated and protected.
- [ ] Accidental personal-data / secret-entry response agreed.
- [ ] Data-sharing and publication rules approved.
- [ ] Ethics/governance approval documented.

Until every applicable item is complete, this plan is not approved for participant data collection.
