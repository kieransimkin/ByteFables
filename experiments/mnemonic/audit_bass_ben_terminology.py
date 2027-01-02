#!/usr/bin/env python3
"""Audit artist-owned Bass Ben terminology against the frozen GlimmerFable lexical evidence.

This is a candidate-screening report only. It does not add terms to a decoder,
alter a palette, or treat a cultural phrase as an independent encoding choice.
"""
from __future__ import annotations

import argparse
import json
import re
from hashlib import sha256
from pathlib import Path

from nltk.corpus import wordnet as wn

EVIDENCE_SHA = "59c74871bb47ab164089a4b5935ba482c702a3b4ad74707c952350420fc509e3"

DOMAIN = "BFL-glimmerfable-bass-ben-terminology-audit/1"
TOKEN = re.compile(r"[a-z]+(?:'[a-z]+)?|[0-9]+(?:[×x][0-9]+)?|[a-z]+&[a-z]+")
WORD = re.compile(r"[a-z]{2,40}")


def digest(raw: bytes) -> str:
    return sha256(raw).hexdigest()


def surface_tokens(surface: str) -> list[str]:
    return TOKEN.findall(surface.casefold())


def audit(corpus: dict, evidence: dict, wordnet=wn, alias_pack: dict | None = None) -> dict:
    assert corpus["schema"] == "BFL-bass-ben-terminology/1"
    assert evidence["schema"] == "BFL-lexical-evidence/0"
    rows = []
    token_statuses = {}
    owner = {x["term"].casefold(): x["cue"] for x in corpus.get("pronunciations", [])}
    aliases = (alias_pack or {}).get("entries", {})

    for item in corpus["terminology"]:
        tokens = surface_tokens(item["term"])
        token_rows = []
        for token in tokens:
            lexical = bool(WORD.fullmatch(token))
            record = evidence["words"].get(token) if lexical else None
            senses = wordnet.synsets(token) if lexical else []
            lemmas = sorted({
                f"{pos}:{lemma}"
                for pos in ("n", "v", "a", "r")
                if lexical and (lemma := wordnet.morphy(token, pos))
            })
            phones = sorted(set(record.get("phones") or [])) if record else []
            zipf = record.get("zipf") if record else None
            syllables = record.get("syllables") if record else None

            if not lexical:
                status = "domain-label-or-symbol"
            elif record is None:
                status = "missing-frequency-and-pronunciation-evidence"
            elif not senses:
                status = "missing-wordnet-senses"
            elif not phones:
                status = "missing-pronunciation-evidence"
            elif not isinstance(zipf, (int, float)) or zipf < 2.5 or not isinstance(syllables, int) or not 1 <= syllables <= 3:
                status = "frequency-or-syllable-gate-fail"
            else:
                status = "evidence-complete-pending-context"

            token_row = {
                "token": token,
                "status": status,
                "frequencyZipf": zipf,
                "syllables": syllables,
                "phoneVariants": phones,
                "ownerPronunciationCue": owner.get(token),
                "ownerPronunciationPack": aliases.get(token),
                "wordnetSenseCount": len(senses),
                "wordnetSenses": sorted(s.name() for s in senses),
                "morphology": lemmas,
            }
            token_rows.append(token_row)
            token_statuses.setdefault(token, status)

        if len(tokens) != 1:
            term_status = "compound-concept-pending"
        elif token_rows and token_rows[0]["status"] == "evidence-complete-pending-context":
            term_status = "single-token-candidate-pending-semantic-review"
        else:
            term_status = "not-ready"

        rows.append({
            "id": item["id"],
            "term": item["term"],
            "category": item["category"],
            "sourceEvidence": item["evidence"],
            "ownerPronunciationCues": {t: owner[t] for t in tokens if t in owner},
            "tokens": token_rows,
            "status": term_status,
            "semanticAndContextualReviewRequired": True,
        })

    counts = {}
    for row in rows:
        counts[row["status"]] = counts.get(row["status"], 0) + 1
    unique_tokens = sorted({t for row in rows for t in surface_tokens(row["term"])})
    return {
        "schema": DOMAIN,
        "sourceCorpusSha256": None,
        "evidenceSchema": evidence["schema"],
        "wordnetVersion": wordnet.get_version(),
        "summary": {
            "terms": len(rows),
            "uniqueSurfaceTokens": len(unique_tokens),
            "termStatuses": dict(sorted(counts.items())),
            "tokensWithCompleteLexicalEvidence": sum(
                status == "evidence-complete-pending-context"
                for status in token_statuses.values()
            ),
            "tokensWithoutCompleteLexicalEvidence": sum(
                status != "evidence-complete-pending-context"
                for status in token_statuses.values()
            ),
        },
        "terms": rows,
        "limitations": [
            "This report checks frozen lexical evidence, WordNet senses and recorded pronunciation variants only.",
            "It does not resolve the intended Bass Ben sense, semantic similarity, contextual interchangeability, character canon or narrative compatibility.",
            "Multiword concepts and domain labels remain phrases/labels; their component tokens are not automatically independent choices.",
            "Owner-confirmed pronunciation cues are recorded for manual comparison; they are not silently converted into guessed phoneme sequences.",
            "No term is admitted to a decoder, grammar or candidate ranking by this audit.",
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("corpus")
    parser.add_argument("evidence")
    parser.add_argument("output")
    args = parser.parse_args()

    corpus_raw = Path(args.corpus).read_bytes()
    evidence_raw = Path(args.evidence).read_bytes()
    assert digest(evidence_raw) == EVIDENCE_SHA, "Unpinned lexical evidence"
    assert wn.get_version() == "3.0", "Unexpected WordNet release"

    alias_path = Path(args.corpus).with_name("bass-ben-alias-pronunciations-v1.json")
    alias_raw = alias_path.read_bytes()
    corpus, evidence, alias_pack = map(json.loads, [corpus_raw, evidence_raw, alias_raw])
    assert alias_pack["schema"] == "BFL-bass-ben-alias-pronunciations/1"
    report = audit(corpus, evidence, alias_pack=alias_pack)
    report["sourceCorpusSha256"] = digest(corpus_raw)
    report["evidenceSha256"] = digest(evidence_raw)
    report["aliasPronunciationPackSha256"] = digest(alias_raw)
    report["artistDossierSha256"] = corpus["provenance"]["sha256"]
    Path(args.output).write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps(report["summary"], indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
