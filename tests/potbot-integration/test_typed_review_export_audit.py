"""Tamper tests for the independent publication audit, using the real export."""
import copy
import importlib.util
import os
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/audit-potbot-typed-review-export.py"
spec = importlib.util.spec_from_file_location("audit_export", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


class AuditTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = Path(os.environ["BFL_TYPED_REVIEW_EXPORT"]).read_bytes()
        cls.data = b.load(cls.raw)

    def test_real_export_and_blank_worksheet(self):
        report, rows = b.audit(self.data)
        self.assertEqual(report["byModal"], {"will": 36, "must": 24, "may": 36, "must not": 18})
        self.assertEqual(report["noncanonicalCount"], 102)
        self.assertEqual(report["distinctNormalizedTexts"], 114)
        self.assertEqual(len({(r["packetSha256"], r["planSha256"]) for r in rows}), 114)
        self.assertTrue(all(not r[k] for r in rows for k in ("decision", "reason", "reviewer", "reviewEvidence")))
        self.assertFalse(report["semanticReviewPerformed"])

    def test_byte_drift(self):
        with self.assertRaises(ValueError):
            b.load(self.raw + b" ")

    def test_content_and_commitment_tampering(self):
        for field in ("text", "plan", "canonical"):
            d = copy.deepcopy(self.data)
            d["packets"][0]["packet"]["renderings"][0][field] = "changed"
            with self.assertRaises(ValueError):
                b.audit(d)
        d = copy.deepcopy(self.data)
        d["packets"][0]["packet"]["sourceSha256"] = "0" * 64
        with self.assertRaises(ValueError):
            b.audit(d)

    def test_review_and_family_tampering(self):
        for mode in ("decision", "duplicate", "missing"):
            d = copy.deepcopy(self.data)
            if mode == "decision":
                d["packets"][0]["review"]["decisions"][0]["decision"] = "accept"
            elif mode == "duplicate":
                d["packets"][1] = d["packets"][0]
            else:
                d["packets"].pop()
            with self.assertRaises(ValueError):
                b.audit(d)


if __name__ == "__main__":
    unittest.main()
