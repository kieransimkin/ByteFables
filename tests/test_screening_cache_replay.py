import importlib.util
import tempfile
import unittest
from pathlib import Path

path = Path(__file__).resolve().parents[1] / "experiments/mnemonic/verify-screening-cache-replay.py"
spec = importlib.util.spec_from_file_location("replay", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class ReplayTests(unittest.TestCase):
    def test_exact_manifest_and_extra_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            p = directory / "report.json"
            p.write_bytes(b'{"result":1}\n')
            (directory / b.DIAGNOSTIC).write_bytes(b"{}")
            manifest = {p.name: b.sha(p)}
            b.check_manifest(directory, manifest)
            p.write_bytes(b'{"result":1}')
            with self.assertRaises(ValueError):
                b.check_manifest(directory, manifest)
            p.write_bytes(b'{"result":1}\n')
            (directory / "extra").write_bytes(b"")
            with self.assertRaises(ValueError):
                b.check_manifest(directory, manifest)

    def test_missing_diagnostics(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            p = directory / "report.json"
            p.write_bytes(b"{}")
            with self.assertRaises(ValueError):
                b.check_manifest(directory, {p.name: b.sha(p)})

    def evidence(self):
        report = {"runs": [{"seed": 1, "lockSha256": "lock",
                  "costs": {"screenPasses": 16, "distinctScreenAttempts": 16},
                  "arms": [{"id": "a", "referenceRetained": False},
                           {"id": "a", "referenceRetained": False},
                           {"id": "r", "referenceRetained": True}]}]}
        row = {"seed": 1, "lockSha256": "lock", "compileAttempts": 17,
               "encodeAttempts": 272, "decodeAttempts": 272, "recoveredStories": 272,
               "qualityRequests": 272, "qualityEvaluations": 100, "cacheHits": 172,
               "maxEntries": 1024, "cacheEntries": 100, "evictions": 0,
               "retainedNonreferenceGenomes": 1}
        diagnostic = {"schema": "BFL-screening-development-compute/1",
                      "reportSha256": "report", "seeds": [row]}
        return report, diagnostic, row

    def test_counter_accounting(self):
        report, diagnostic, row = self.evidence()
        out = b.verify_compute(report, diagnostic, "report")
        self.assertEqual(out[0]["originalDevelopmentCompiles"], 34)
        self.assertEqual(out[0]["newDevelopmentCompiles"], 17)
        self.assertEqual(out[0]["qualityCacheHits"], 172)
        for k,v in [("decodeAttempts", 271), ("cacheHits", 171),
                    ("retainedNonreferenceGenomes", 2), ("compileAttempts", True),
                    ("evictions", 1), ("lockSha256", "wrong")]:
            with self.subTest(counter=k):
                old = row[k]
                row[k] = v
                with self.assertRaises(ValueError):
                    b.verify_compute(report, diagnostic, "report")
                row[k] = old
        with self.assertRaises(ValueError):
            b.verify_compute(report, diagnostic, "wrong")


if __name__ == "__main__":
    unittest.main()
