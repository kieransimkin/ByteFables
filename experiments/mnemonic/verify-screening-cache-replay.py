"""Require exact native screening replay against the successful pre-cache artifact.

Only the additive development-compute.json is allowed to differ.
This is a regression comparison, not independent native qualification.
"""
import argparse
import hashlib
import json
from pathlib import Path

ORIGINAL_RUN = 52835698145
ORIGINAL_ARTIFACT = 18277840157
ORIGINAL_ZIP_SHA256 = "7a353e93c4118c20cd1554b04ca5f82faed424fc1c31d9d493755e87acf7e95f"
MANIFEST = {
    "09112b4f6c14f76183b57e6050d3794a34831f6a360740f4d43a4e742e9880ca.genome.json": "ac3536a56831958ac9b6200e81bea179e103e0e42a822cf4c2145480d591b03f",
    "7535726b6f7ac1827334d7bd2ba1a3f780e532e6ac5439ad41188252551877c7.genome.json": "650488920f7d9b1e12e0ec4e194a6f43f7699fa1f89c0ffc995ee308785cd760",
    "7a040af497688f0940a80e050f9dc1ce2a07e72825f69e7a06e41373381c0f3d.genome.json": "b54d351e493b773631af052ef7f8b4b7075cf836b3cbacf2e4d5bfb37528b57d",
    "c429fb850df325d70346bb70a39d639ed44bc1fa46130ca7a3ed38213f335a35.genome.json": "e80db04158a70e869a05e05857c661e54969040672c38c90f5b40e670be5136d",
    "dc0a5c4c2bc0f1064f4d495f679dcc15103f6780fbba3316acae438ad578cc4a.genome.json": "3567ba8c14e69f98a26f9613ba358c065143c7494adc8be63d7fd9258c007203",
    "f4430473c78ca8c0c5f828472fb226b8cf9c6a0e3ac9837d1a8b3451de3347af.genome.json": "0e85331071155563f4dd28fc313b8171968cdfce3908b0ad6f01b06cbb845553",
    "lock-1296452353.json": "e708d391745add766f966cdacaded58dc264727dbba3b65e62112562a71c0c5c",
    "lock-1296452354.json": "0f63077c8f894a34cf7f2de0737db1a8faf2a4844a4aa316d3a86bcd848e25d4",
    "report.json": "9b02531cfe36c132cbf4c69e9bdc69bc53e66728806e8287a97e05082f02503e",
}
DIAGNOSTIC = "development-compute.json"
COUNTERS = ("compileAttempts", "encodeAttempts", "decodeAttempts", "recoveredStories",
            "qualityRequests", "qualityEvaluations", "cacheHits", "evictions",
            "cacheEntries", "maxEntries", "retainedNonreferenceGenomes")


def need(condition, message):
    if not condition:
        raise ValueError(message)


def sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def check_manifest(directory, manifest=MANIFEST):
    entries = list(directory.iterdir())
    need(all(p.is_file() and not p.is_symlink() for p in entries), "Unexpected directory or symlink")
    need({p.name for p in entries} == set(manifest) | {DIAGNOSTIC}, "Artifact membership changed")
    for name, expected in sorted(manifest.items()):
        need(sha(directory / name) == expected, "Scientific file changed: " + name)


def verify_compute(report, diagnostic, report_sha):
    need(diagnostic["schema"] == "BFL-screening-development-compute/1"
         and diagnostic["reportSha256"] == report_sha, "Diagnostic report binding")
    rows = diagnostic["seeds"]
    need([s["seed"] for s in rows] == [r["seed"] for r in report["runs"]], "Seed coverage")
    output = []
    for run, stats in zip(report["runs"], rows):
        need(stats["lockSha256"] == run["lockSha256"], "Diagnostic lock binding")
        need(all(type(stats[k]) is int and stats[k] >= 0 for k in COUNTERS), "Invalid counters")
        costs = run["costs"]
        need(costs["screenPasses"] == costs["distinctScreenAttempts"], "Baseline screen failure")
        genomes = 1 + costs["distinctScreenAttempts"]
        stories = genomes * 16
        need(stats["compileAttempts"] == genomes, "Development compile count")
        need(all(stats[k] == stories for k in ("encodeAttempts", "decodeAttempts", "recoveredStories",
                                                "qualityRequests")), "Development recovery count")
        need(stats["qualityEvaluations"] + stats["cacheHits"] == stories
             and stats["qualityEvaluations"] >= 1, "Quality request accounting")
        need(stats["maxEntries"] == 1024 and stats["evictions"] == 0
             and stats["cacheEntries"] == stats["qualityEvaluations"], "Cache accounting")
        finalists = {a["id"] for a in run["arms"] if not a["referenceRetained"]}
        need(stats["retainedNonreferenceGenomes"] == len(finalists), "Finalist retention count")
        output.append({"seed": run["seed"], "originalDevelopmentCompiles": genomes * 2,
                       "newDevelopmentCompiles": genomes,
                       "recoveryPairs": stories,
                       "originalQualityEvaluations": stories,
                       "newQualityEvaluations": stats["qualityEvaluations"],
                       "qualityCacheHits": stats["cacheHits"],
                       "retainedNonreferenceGenomes": len(finalists)})
    return output


def verify(directory):
    check_manifest(directory)
    report = json.loads((directory / "report.json").read_bytes())
    diagnostic = json.loads((directory / DIAGNOSTIC).read_bytes())
    counts = verify_compute(report, diagnostic, MANIFEST["report.json"])
    return {"schema": "BFL-screening-cache-replay/1",
            "originalRun": ORIGINAL_RUN, "originalArtifact": ORIGINAL_ARTIFACT,
            "originalZipSha256": ORIGINAL_ZIP_SHA256, "scientificFileSha256": MANIFEST,
            "diagnosticSha256": sha(directory / DIAGNOSTIC),
            "byteIdenticalScientificFiles": len(MANIFEST), "developmentCounts": counts,
            "wallTimeMeasured": False, "peakMemoryMeasured": False}


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("directory", type=Path)
    print(json.dumps(verify(p.parse_args().directory), sort_keys=True, indent=2))
