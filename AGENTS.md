# ByteFables agent rules

## Research provenance and citations (mandatory)

- Before proposing a new research contribution, algorithm, benchmark or human-study design, check relevant scientific literature, standards, preprints and existing implementations. Search for closest prior art and contrary/negative results; distinguish prior methods from our particular contribution. Do not claim novelty, patent clearance or superiority on the basis of an incomplete search.
- Every research task must leave a durable dated source register under `docs/research-paper/`, including all materially consulted sources (even negative results, excluded papers and inaccessible leads), exact search queries/databases, date, title, authors, publication year/venue, DOI/arXiv/specification/version or stable URL, access level (full text, abstract, metadata, inaccessible), and the specific claim supported or reason for exclusion. Never invent bibliographic fields; explicitly mark unknowns and unverifiable claims. Deduplicate mirrors and distinguish preprints from final published versions.
- Add every cited research source to the manuscript's **References** section in the same PR as the research, and cite it inline where its claim is used. Keep existing numbering stable, append new entries and cross-check each new citation. Record uncited search leads in the register rather than pretending they support a result. For datasets/software record version, license and checksum/commit where available.
- Preserve contrary results, uncertainty and methodological differences (entropy, checksum, learning time, populations, retention delay, free versus cued recall, missingness). Distinguish synthetic, empirical, theoretical, and speculative claims; a peer-reviewed abstract is not equivalent to a full-text review. Do not confuse memorability proxies with human evidence or finite recovery tests with a universal security proof.
- Before opening a research PR, verify every new reference and link against its primary source, check the manuscript citation and register, and state what could not be checked. Never fabricate research results, citations, authors, identifiers, or access. If research cannot be verified, record the blocker and do not present it as established evidence.

## Study safeguards

Use only synthetic public fixtures; do not collect real secrets or commit participant data. Preserve frozen codec identities and historical results. Do not change preregistered outcomes, comparator arms, eligibility, exposure, allocation or stopping based on observed outcomes. Human research requires the study owner's approved protocol, consent and data-governance process.


## Systematic prior-art review completion gate

- For an exhaustive review request, use the [expanded search completion protocol](docs/research-paper/literature-review-expanded-2026-12-28.md). Preserve native database exports, exact query strings, date coverage, screening/exclusion decisions, deduplication, backward/forward citation trails, full-text access status and unresolved database/patent coverage. Rank-limited web search is only scoping; never describe it as exhaustive or invent PRISMA counts. Independent screening and primary-source review must be documented before asserting completeness. Separate technical overlap from legal patent claim scope and freedom to operate.


## Scientific illustrations (mandatory)

- When a key research concept, algorithm, ambiguity, correction, comparison or experimental result is clearer visually, add a publication-quality figure to the living manuscript in the same PR. Follow the established before/after style: readable word or clause tiles, restrained colour highlighting the changed parts, arrows showing the operation, clear labels and a concise explanatory caption. Use diagrams for encoding, parsing, recovery, construction and study flows; use accurately labelled charts for measured comparisons.
- Keep editable, self-contained vector sources (prefer SVG) in `docs/research-paper/figures/` and embed them at the relevant discussion with descriptive alt text, figure identifiers and captions. Use high contrast, redundant text/shape cues (not colour alone), consistent typography, no unnecessary decoration and no external fonts or runtime resources. Ensure figures remain understandable in grayscale and at paper scale. Check rendering before publication and record any unverified rendering.
- Mark invented examples as illustrative, especially if not legal strings of the frozen grammar. A real codec example must be reproduced from a pinned public fixture; measured figures must cite their exact source ledger/run, denominator, settings and limitations. Never expose genuine entropy, participant responses or private material, or imply that a checksum proves intended recovery. Never fabricate or extrapolate results to decorate a figure.

## Model naming (mandatory)

- Every internally developed ByteFables model or codec family must have a meaningful name ending in the exact suffix `Fable`. Choose a concise prefix that fits the established Synsphere phraseology and identifies the model's primary purpose, capability or optimisation goal. Prefer a distinctive, purpose-led compound over arbitrary names, generic numbering or unrelated codenames.
- Use the form `<PurposePrefix>Fable` consistently in model metadata, user-facing interfaces, documentation and the research manuscript. Check existing Synsphere and ByteFables names before introducing a new family, and document the rationale and intended purpose of its prefix. The approved names `NubFable` (compact encoding) and `GlimmerFable` (memorability) are recorded in the [research model catalogue](docs/research-paper/model-catalogue-v1.json).
- Keep version numbers, experimental arm labels, qualification status, genome hashes, immutable codec identifiers and compatibility metadata separate from the family name. Never rename or reinterpret a frozen codebook, historical result or external model identifier merely to conform to this convention. Existing models may gain documented display names without changing their technical identities or encoded output.
