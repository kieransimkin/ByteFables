"""Build and verify an offline archive of the recorded Compact23 CI evidence.

Only public synthetic research artifacts; no extraction of untrusted paths.
Original ZIP bytes are preserved and checked against the committed receipts.
"""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED

MAX_ORIGINAL = 32 * 1024 * 1024
MAX_MEMBER = 64 * 1024 * 1024


def sha(data):
    return hashlib.sha256(data).hexdigest()


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False,
                      separators=(",", ":")).encode("utf-8")


def receipts(manifest):
    require(manifest["schema"] == "BFL-compact23-evidence/1", "wrong manifest schema")
    rows = [a for run in manifest["runs"] for a in run["artifacts"]]
    require(len(rows) == 27 and len({r["id"] for r in rows}) == 27, "incomplete artifact inventory")
    require(len({r["name"] for r in rows}) == 27, "duplicate artifact names")
    for row in rows:
        require(isinstance(row["id"], int) and row["id"] > 0, "invalid artifact ID")
        require(0 < row["bytes"] <= MAX_ORIGINAL, "invalid artifact size")
    return rows


def member(z, name):
    # GitHub uploads normally strip the common directory prefix.
    # Permit a unique nested filename without extracting any file.
    matches = [i for i in z.infolist() if not i.is_dir() and
               (i.filename == name or i.filename.endswith("/" + name))]
    require(len(matches) == 1, "missing or duplicate member: " + name)
    require(matches[0].file_size <= MAX_MEMBER, "oversized member: " + name)
    return z.read(matches[0])


def json_member(z, name):
    return json.loads(member(z, name))


def check_original(row, raw):
    require(len(raw) == row["bytes"], "size mismatch: " + row["name"])
    require(sha(raw) == row["sha256"], "digest mismatch: " + row["name"])


def check_evidence(manifest, get):
    """Verify both byte receipts and the claims made in the committed ledger."""
    m = manifest
    expected = m["observations"]
    originals = {}
    for r in receipts(m):
        raw = get(r)
        check_original(r, raw)
        originals[r["name"]] = raw

    def archive(name):
        return ZipFile(io.BytesIO(originals[name]))

    with archive("mnemonic-descriptive-pair-research") as z:
        source = json_member(z, "report.json")
        genome = json_member(z, "minimized-mixed.genome.json")
        require(sha(canonical(genome)) == m["genomeId"], "frozen genome identity mismatch")
        candidate = next(r for r in source["candidates"] if r["name"] == "minimized-mixed")
        require(candidate["id"] == m["genomeId"] and not source["failures"], "wrong source qualification")
        require(candidate["qualification"]["status"] == "reference-qualified", "reference gate not passed")
        cert = candidate["certificate"]
        require(cert["status"] == "construction-verified" and cert["checksumBits"] == m["checksumBits"],
                "construction or checksum mismatch")
        require([r["size"] for r in cert["sizes"]] == m["payloadBytes"], "payload widths mismatch")
        require([r["maxWords"] for r in cert["sizes"]] == m["canonicalWordCeilings"], "word ceilings mismatch")
        capacity = m["capacityAnalysis"]
        primary = next(r for r in cert["sizes"] if r["size"] == 32)
        cap, frame = int(primary["capacity"]), int(primary["frameCount"])
        require(capacity["payloadBytes"] == 32 and capacity["words"] == 23, "wrong primary capacity target")
        require(capacity["frameBits"] == 288 and frame == 1 << 288 and
                str(cap) == capacity["capacity"] and str(frame) == capacity["frameCount"],
                "wrong 256-bit frame size or exact capacity receipt")
        require(abs(math.log2(cap) - capacity["capacityBits"]) < 1e-12, "capacity bit count mismatch")
        require(abs(math.log2(cap / frame) - capacity["slackBits"]) < 1e-12, "capacity slack mismatch")
        require(cap < 2 * frame and capacity["additionalWholeChecksumBitsAtSameWordCount"] == 0,
                "incorrect additional-checksum capacity claim")
        compositions = [0] * 25
        compositions[0] = 1
        for n in range(1, 25):
            compositions[n] = (compositions[n-2] if n >= 2 else 0) + (compositions[n-3] if n >= 3 else 0)
        require(compositions[23] == int(capacity["maxGrammarSegmentations"]) == 265 and
                compositions[23] - 1 == int(capacity["maxAlternativeParses"]) == 264,
                "grammar segmentation upper bound mismatch")

    with archive("compact23-qualification-summary") as z:
        summary = json_member(z, "summary.json")
    stress = expected["stress"]
    require(summary["status"] == "passed" and summary["id"] == m["genomeId"], "stress gate not passed")
    require(summary["sourceRun"] == m["runs"][0]["id"], "stress source mismatch")
    require(summary["goldenSha256"] == stress["goldenSha256"], "golden digest mismatch")
    for k, v in summary["totals"].items():
        require(k in stress and stress[k] == v, "stress total mismatch: " + k)
    require(len(summary["shards"]) == 20, "missing stress shards")
    for i, original in enumerate(summary["shards"]):
        with archive("compact23-shard-" + str(i)) as z:
            r = json_member(z, "report.json")
            vectors = json_member(z, "vectors.json")
        require(r == original and r["shard"] == i and r["status"] == "passed", "shard report mismatch")
        require(r["primaryStart"] == i * 50000 and r["primaryEnd"] == (i + 1) * 50000,
                "shard index mismatch")
        require(r["primary"] == 50000 and r["other"] == 300, "shard count mismatch")
        require(vectors["id"] == m["genomeId"] and len(vectors["vectors"]) == 12,
                "golden vector inventory mismatch")
        require(sha(canonical(vectors["vectors"])) == stress["goldenSha256"], "golden content mismatch")
    for k in ("primary", "other", "boundary", "bitFlips", "unique", "ambiguous",
              "mutations", "acceptedWrong", "acceptedSame"):
        require(sum(r[k] for r in summary["shards"]) == stress[k], "aggregate mismatch: " + k)
    require(stress["unique"] + stress["ambiguous"] ==
            sum(stress[k] for k in ("primary", "other", "boundary", "bitFlips")), "round-trip denominator mismatch")

    with archive("compact23-interoperability") as z:
        r = json_member(z, "report.json")
        vectors_raw = member(z, "vectors.json")
    interop = expected["interoperability"]
    require(r["status"] == "passed" and r["id"] == m["genomeId"], "interoperability gate not passed")
    require(r["unique"] == interop["unique"] and r["ambiguous"] == interop["ambiguous"],
            "segmentation count mismatch")
    require(sum(r["bySize"].values()) == interop["vectors"], "interoperability denominator mismatch")
    require(r["vectorsSha256"] == sha(vectors_raw) == interop["vectorsSha256"], "interop vector digest mismatch")
    require(len(json.loads(vectors_raw)["vectors"]) == interop["vectors"], "interop vector inventory mismatch")

    with archive("compact23-negative-qualification") as z:
        r = json_member(z, "report.json")
        vectors_raw = member(z, "vectors.json")
    negative = expected["negative"]
    require(r["status"] == "passed" and r["id"] == m["genomeId"], "negative gate not passed")
    for k in ("strictRejected", "flatCounts", "alternatePayloadWitnesses", "vectorsSha256"):
        require(r[k] == negative[k], "negative count mismatch: " + k)
    require(sha(vectors_raw) == negative["vectorsSha256"], "negative vector digest mismatch")
    require(len(json.loads(vectors_raw)["rows"]) == negative["strictRejected"], "negative vector inventory mismatch")
    with archive("compact23-ambiguity-audit") as z:
        audit_raw = member(z, "ambiguity-audit.json")
        audit = json.loads(audit_raw)
    ambiguity = expected["ambiguity"]
    require(sha(audit_raw) == ambiguity["auditJsonSha256"], "ambiguity audit digest mismatch")
    require(audit["schema"] == "BFL-compact23-ambiguity-audit/1" and audit["id"] == m["genomeId"],
            "wrong ambiguity audit")
    require(audit["stressRun"] == 51983096891, "wrong ambiguity source run")
    require(audit["counts"]["ambiguous"] == ambiguity["cases"] and
            audit["counts"]["unique"] == 1010412 and audit["allAmbiguousCasesRecoveredWithMarks"] == 284,
            "ambiguity replay totals mismatch")
    require(audit["minimalMarkHistogram"] == {"1": 284} and audit["parseCountHistogram"] == {"2": 284},
            "ambiguity histogram mismatch")
    require(len(audit["cases"]) == 284, "missing ambiguity witnesses")

    with archive("compact23-payload-qualification-initial") as z:
        initial = json_member(z, "report.json")
    require(initial["schema"] == "BFL-compact23-payload-qualification/1" and initial["id"] == m["genomeId"],
            "wrong initial payload-unique qualification")
    require(initial["ambiguousCases"] == 284 and initial["recoveredOriginal"] == 284 and
            initial["competingPayloads"] == 0 and initial["mutations"] == 120000 and
            initial["acceptedSame"] == initial["acceptedWrong"] == initial["newlyAccepted"] == 0,
            "initial payload-unique results mismatch")

    with archive("compact23-payload-qualification-extended") as z:
        independent = json_member(z, "independent.json")
        payload_raw = member(z, "report.json")
        payload = json.loads(payload_raw)
    observed = expected["payloadUnique"]
    require(sha(payload_raw) == observed["reportSha256"], "extended payload report digest mismatch")
    require(payload["schema"] == "BFL-compact23-payload-qualification/1" and payload["id"] == m["genomeId"],
            "wrong extended payload-unique qualification")
    require(payload["sourceRun"] == 51985811234 and payload["auditSha256"] == ambiguity["auditJsonSha256"],
            "payload qualification source mismatch")
    require(payload["ambiguousCases"] == observed["recoveredOriginal"] == 284 and
            payload["competingPayloads"] == observed["competingPayloads"] == 0,
            "payload recovery totals mismatch")
    require(payload["mutations"] == observed["mutations"] == 120000 and
            payload["acceptedSame"] == observed["acceptedSame"] == 0 and
            payload["acceptedWrong"] == observed["acceptedWrong"] == 0 and
            payload["newlyAccepted"] == observed["newlyAccepted"] == 0,
            "mutation acceptance mismatch")
    require(payload["maximumGrammarParses"] == observed["maximumGrammarParses"] == {"23": 265, "24": 351},
            "maximum grammar parse count mismatch")
    require(payload["extendedWidths"] == observed["extendedWidths"], "extended-width observations mismatch")
    require(all(v["uniquePayload"] == v["samples"] == 2000 and
                v["uniqueGrammar"] + v["ambiguousGrammar"] == 2000 and
                v["parseBudget"] == v["zeroPayload"] == v["multiplePayloads"] == 0 and
                v["maxParses"] == 1 for v in payload["extendedWidths"].values()),
            "extended-width recovery failure")
    require(payload["maximumGrammarParses"] == observed["maximumGrammarParses"] == {"23": 265, "24": 351},
            "maximum grammar parse count mismatch")
    require(payload["extendedWidths"] == observed["extendedWidths"], "extended-width observations mismatch")
    require(all(v["uniquePayload"] == v["samples"] == 2000 and
                v["uniqueGrammar"] + v["ambiguousGrammar"] == 2000 and
                v["parseBudget"] == v["zeroPayload"] == v["multiplePayloads"] == 0 and
                v["maxParses"] == 1 for v in payload["extendedWidths"].values()),
            "extended-width recovery failure")
    require(independent["id"] == m["genomeId"] and independent["cases"] == 284 and
            independent["interpretations"] == 568 and independent["outcomes"] == {"valid": 284, "checksum": 220, "off-image": 64} and
            independent["competingPayloads"] == 0, "independent ambiguity classification mismatch")
    return originals


def entry(row):
    return "originals/" + str(row["id"]) + ".zip"


def bundle_build(manifest_path, directory, output):
    raw_manifest = manifest_path.read_bytes()
    m = json.loads(raw_manifest)
    files = check_evidence(m, lambda r: (directory / (str(r["id"]) + ".zip")).read_bytes())
    # Fixed metadata and stored nested ZIPs: reproducible bundle bytes.
    with ZipFile(output, "w", compression=ZIP_STORED) as z:
        z.writestr(ZipInfo("manifest.json", (1980, 1, 1, 0, 0, 0)), raw_manifest)
        for r in receipts(m):
            z.writestr(ZipInfo(entry(r), (1980, 1, 1, 0, 0, 0)), files[r["name"]])
    bundle_verify(manifest_path, output)


def bundle_verify(manifest_path, bundle):
    raw_manifest = manifest_path.read_bytes()
    m = json.loads(raw_manifest)
    rows = receipts(m)
    with ZipFile(bundle) as z:
        names = z.namelist()
        require(len(names) == len(set(names)), "duplicate bundle member")
        require(set(names) == {"manifest.json", *(entry(r) for r in rows)}, "unexpected bundle members")
        require(z.read("manifest.json") == raw_manifest, "bundle manifest differs from trusted receipt")
        def get(r):
            require(z.getinfo(entry(r)).file_size == r["bytes"], "nested artifact size mismatch")
            return z.read(entry(r))
        check_evidence(m, get)
    print(json.dumps({"status": "passed", "artifacts": len(rows), "genomeId": m["genomeId"],
                      "bundleSha256": sha(bundle.read_bytes())}))


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="mode", required=True)
    for mode in ("list", "build", "verify"):
        q = sub.add_parser(mode)
        q.add_argument("manifest", type=Path)
        if mode == "build":
            q.add_argument("directory", type=Path)
        if mode != "list":
            q.add_argument("bundle", type=Path)
    a = p.parse_args()
    if a.mode == "list":
        for r in receipts(json.loads(a.manifest.read_bytes())):
            print(r["id"])
    elif a.mode == "build":
        bundle_build(a.manifest, a.directory, a.bundle)
    else:
        bundle_verify(a.manifest, a.bundle)


if __name__ == "__main__":
    main()
