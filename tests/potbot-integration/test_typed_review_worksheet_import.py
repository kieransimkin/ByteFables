"""Frozen-export worksheet tests; all nonblank reviews here are fabricated."""
import copy
import csv
import importlib.util
import io
import os
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/import-potbot-typed-review-worksheet.py"
spec = importlib.util.spec_from_file_location("worksheet_import", path)
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


def encode(rows, fields=b._audit.FIELDS):
    stream = io.StringIO(newline="")
    writer = csv.DictWriter(stream, fieldnames=fields)
    writer.writeheader()
    writer.writerows(rows)
    return stream.getvalue().encode()


def mark(row, decision="accept", reviewer="synthetic-test-only"):
    row.update(decision=decision, reason="fabricated test rationale",
               reviewer=reviewer, reviewEvidence="fabricated test evidence")


class WorksheetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = Path(os.environ["BFL_TYPED_REVIEW_EXPORT"]).read_bytes()
        cls.data = b._audit.load(cls.raw)
        _, cls.rows = b._audit.audit(cls.data)

    def test_blank_roundtrip(self):
        report = b.import_worksheet(self.raw, encode(self.rows))
        self.assertEqual(report["counts"]["pending"], 114)
        self.assertEqual(report["familyStatusCounts"], {"pending": 12})
        self.assertEqual(report["candidateFamilies"], [])
        self.assertEqual(report["admittedSources"], 0)
        self.assertEqual([f["review"] for f in report["families"]],
                         [p["review"] for p in self.data["packets"]])

    def test_reordered_mixed_decisions_retained(self):
        rows = copy.deepcopy(self.rows)
        for row in rows:
            if row["family"] == "clockwork":
                mark(row)
        mark(rows[12], "reject")
        mark(rows[24], "uncertain")
        report = b.import_worksheet(self.raw, encode(list(reversed(rows))))
        self.assertEqual(report["counts"], {"accept": 12, "reject": 1, "uncertain": 1, "pending": 100})
        self.assertEqual(report["candidateFamilies"], ["clockwork"])
        self.assertEqual([f["status"] for f in report["families"][:3]],
                         ["awaiting_provenance_verification", "blocked_reject", "blocked_uncertain"])
        self.assertEqual(report["families"][1]["review"]["decisions"][0]["decision"], "reject")
        self.assertEqual(report["families"][2]["review"]["decisions"][0]["decision"], "uncertain")
        self.assertFalse(report["provenanceVerified"])
        self.assertEqual(report["admittedSources"], 0)

    def test_duplicate_missing_unknown_and_immutable_cells(self):
        variants = [self.rows[:-1], self.rows + [self.rows[0]]]
        for field in b.IMMUTABLE:
            rows = copy.deepcopy(self.rows)
            rows[0][field] += " altered"
            variants.append(rows)
        for rows in variants:
            with self.assertRaises(ValueError):
                b.import_worksheet(self.raw, encode(rows))

    def test_bad_decisions_provenance_and_partial_rows(self):
        for change in ({"decision": "maybe"}, {"reason": "orphan"},
                       {"decision": "accept"}, {"reviewer": "orphan"}):
            rows = copy.deepcopy(self.rows)
            rows[0].update(change)
            with self.assertRaises(ValueError):
                b.import_worksheet(self.raw, encode(rows))
        rows = copy.deepcopy(self.rows)
        mark(rows[0])
        mark(rows[1], "reject", "other reviewer")
        with self.assertRaises(ValueError):
            b.import_worksheet(self.raw, encode(rows))

    def test_bad_csv_and_export(self):
        raw = encode(self.rows)
        for invalid in (b"", b"x" * (b.MAX_BYTES + 1), raw + b"bad,row\r\n",
                        raw.replace(b"family,packetSha256", b"family,family", 1)):
            with self.assertRaises(ValueError):
                b.import_worksheet(self.raw, invalid)
        with self.assertRaises(ValueError):
            b.import_worksheet(self.raw + b" ", raw)

    def test_all_accept_still_unverified_and_no_admission(self):
        rows = copy.deepcopy(self.rows)
        for row in rows:
            mark(row)
        report = b.import_worksheet(self.raw, encode(rows))
        self.assertEqual(len(report["candidateFamilies"]), 12)
        self.assertEqual(report["counts"]["accept"], 114)
        self.assertEqual(report["admittedSources"], 0)
        self.assertTrue(all(not f["provenanceVerified"] and not f["admitted"]
                            for f in report["families"]))


if __name__ == "__main__":
    unittest.main()
