"""Synthetic evidence-collector tests; no participant records."""
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location(
    "evidence", Path(__file__).resolve().parents[2] /
    "experiments/mnemonic/compact23_mi_precision_evidence.py")
e = importlib.util.module_from_spec(spec)
spec.loader.exec_module(e)


def rate_fields(p):
    return [*e.wilson(p, 1000)]


def condition(target, margin, boundary, oracle=False):
    p = .05 if boundary else .8
    coverage = 1-p if boundary else .95
    row = {"replications": 1000, "targetDifference": target, "margin": margin,
           "nonInferiorityDeclarationRate": p,
           "nonInferiorityDeclarationMonteCarlo95": rate_fields(p),
           "lowerBoundCoverageOfGeneratingParameter": coverage,
           "lowerBoundCoverageOfGeneratingParameterMonteCarlo95": rate_fields(coverage),
           "lowerBoundCoverageOfFiniteCohortExpectedContrast": .95,
           "lowerBoundCoverageOfFiniteCohortExpectedContrastMonteCarlo95": rate_fields(.95),
           "meanEstimate": target, "meanBiasAgainstGeneratingParameter": 0,
           "role": "simulator-only oracle shift" if oracle else "zero-shift reference"}
    if boundary:
        row.update(falseNonInferiorityRate=p, nominalAlpha=.05,
                   falseNonInferiorityMonteCarlo95=rate_fields(p), compatibleWithNominalAlpha=True)
    else:
        row["power"] = p
    return row


def report(name):
    c, m, seed = e.CELLS[name]
    rows = []
    for sid, mechanism in e.SCENARIOS.items():
        row = {"scenario": {"id": sid, "mechanism": mechanism}}
        for k, target in (("boundary", -m), ("interior", -m/2)):
            row[k] = {"kind": k, "targetDifference": target,
                      "zeroShift": condition(target, m, k == "boundary"),
                      "oracleShift": condition(target, m, k == "boundary", True) if mechanism == "MNAR" else None}
        rows.append(row)
    return {"schema": "BFL-compact23-recall-mi-sample-size-envelope/2",
            "status": "synthetic-exploratory-calibration",
            "estimand": {"name": "all-assigned pattern-mixture multiple-imputation sensitivity estimand"},
            "settings": {"cohortCounts": [c], "plannedParticipants": [c*8], "margins": [m],
                         "replications": 1000, "imputations": 30, "seed": seed, "seedStrategy": "disjoint-v2",
                         "alphaOneSided": .05, "priorStrength": 2, "baseRate": .6},
            "results": [{"cohorts": c, "plannedParticipants": c*8,
                         "results": [{"margin": m, "interiorAlternative": -m/2, "results": rows}]}]}


def fixture(folder):
    run = {"path": e.WORKFLOW, "status": "completed", "conclusion": "success",
           "id": 42, "head_sha": "a"*40, "head_repository": {"full_name": e.REPO}}
    rows = []
    for aid, name in enumerate(e.CELLS, 1):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr("recall-mi-precision.json", json.dumps(report(name)))
        raw = buf.getvalue()
        (folder / f"{aid}.zip").write_bytes(raw)
        rows.append({"id": aid, "name": name, "expired": False,
                     "digest": e.digest(raw), "size_in_bytes": len(raw), "workflow_run": {"id": 42}})
    return run, {"total_count": len(rows), "artifacts": rows}


class PrecisionEvidenceTests(unittest.TestCase):
    def test_archive_deterministic_and_preserves_raw_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)
            run, listing = fixture(p)
            s = e.build(run, listing, p, p/"one")
            e.build(run, listing, p, p/"two")
            self.assertEqual(len(s["cells"]), 6)
            self.assertEqual(s["cells"][0]["scenarios"]["mcar"]["boundary"]["zeroShift"]["declaration"]["events"], 50)
            a = (p/"one/compact23-mi-precision-evidence.zip").read_bytes()
            self.assertEqual(a, (p/"two/compact23-mi-precision-evidence.zip").read_bytes())
            with zipfile.ZipFile(io.BytesIO(a)) as z:
                self.assertEqual(z.read("originals/1.zip"), (p/"1.zip").read_bytes())

    def test_offline_verification_and_markdown(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)
            run, listing = fixture(p)
            original = e.build(run, listing, p, p/"out")
            bundle = p/"out/compact23-mi-precision-evidence.zip"
            summary, check = e.verify(bundle, expected_sha256=e.digest(bundle.read_bytes()),
                                      expected_run_id=42, expected_head_sha="a"*40)
            self.assertEqual(summary, original)
            self.assertEqual(check["cellsVerified"], 6)
            self.assertTrue(check["externalDigestChecked"])
            markdown = e.render_markdown(summary, check)
            self.assertIn("MNAR simulator-only oracle diagnostics", markdown)
            self.assertIn("5.0%", markdown)
            self.assertIn("80.0%", markdown)
            self.assertIn("No human observations", markdown)
            self.assertEqual(markdown.count("| 48 (384) |"), 24)
            self.assertEqual(markdown.count("| 96 (768) |"), 24)
            with self.assertRaises(ValueError):
                e.verify(bundle, expected_run_id=43)
            with self.assertRaises(ValueError):
                e.verify(bundle, expected_sha256="sha256:"+"0"*64)
            with self.assertRaises(ValueError):
                e.verify(bundle, expected_head_sha="b"*40)

    def test_offline_verification_rejects_changed_summary_and_extra_entry(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)
            run, listing = fixture(p)
            e.build(run, listing, p, p/"out")
            bundle = p/"out/compact23-mi-precision-evidence.zip"
            with zipfile.ZipFile(bundle) as z:
                entries = {n: z.read(n) for n in z.namelist()}
            changed = json.loads(entries["summary.json"])
            changed["cells"][0]["margin"] = .99
            for alteration in ({"summary.json": e.canonical(changed)},
                               {"../unexpected": b"x"}, {"originals/1.zip": b"tampered"}):
                bad = p/"bad.zip"
                with zipfile.ZipFile(bad, "w") as z:
                    for name, data in (entries | alteration).items():
                        z.writestr(name, data)
                with self.assertRaises(ValueError):
                    e.verify(bad)

    def test_fail_closed_on_missing_duplicate_and_tampered_artifacts(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)
            run, listing = fixture(p)
            bad = {"total_count": 5, "artifacts": listing["artifacts"][:-1]}
            with self.assertRaises(ValueError):
                e.receipts(run, bad)
            bad = {"total_count": 6, "artifacts": listing["artifacts"][:-1]+listing["artifacts"][:1]}
            with self.assertRaises(ValueError):
                e.receipts(run, bad)
            (p/"1.zip").write_bytes(b"tampered")
            with self.assertRaises(ValueError):
                e.build(run, listing, p, p/"out")
            self.assertFalse((p/"out").exists())

    def test_reject_incorrect_calibration_and_source(self):
        name = next(iter(e.CELLS))
        r = report(name)
        r["results"][0]["results"][0]["results"][0]["boundary"]["zeroShift"]["nonInferiorityDeclarationMonteCarlo95"] = [0, 0]
        with self.assertRaises(ValueError):
            e.summarize(name, r)
        with tempfile.TemporaryDirectory() as tmp:
            run, listing = fixture(Path(tmp))
            run["conclusion"] = "failure"
            with self.assertRaises(ValueError):
                e.receipts(run, listing)


if __name__ == "__main__":
    unittest.main()
