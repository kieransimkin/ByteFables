import importlib.util
import json
from pathlib import Path
from unittest import TestCase, main

ROOT = Path(__file__).resolve().parents[1]
def load(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / "experiments/mnemonic" / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

f = load("typed_frames", "potbot-typed-frame-review.py")
b = load("qualified_bridge", "potbot-qualified-rewrites.py")

class InstalledSourceTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.packet = f.prepare(json.loads(f.DRAFT.read_text(encoding="utf-8")))

    def test_exact_installed_creator_rows(self):
        # Catalogue-only comparison, never claim the target was observed on a host.
        for profile_id in b.MODELS:
            spec = b.profile_spec(profile_id)
            loader, exact = b._official_api(profile_id)
            _, row = loader()
            quality = exact(row["runtime"]["target"], scope=spec["scope"], difficulty="standard")
            b.check_catalogue(spec, row, quality)
            self.assertIs(exact(row["runtime"]["target"], scope="generic", difficulty="standard"), None)

    def test_review_packet_deterministic(self):
        packet = self.packet
        self.assertEqual(packet, f.prepare(json.loads(f.DRAFT.read_text(encoding="utf-8"))))
        self.assertEqual(packet["counts"], {"families":12, "renderings":132})
        self.assertEqual(packet["status"], "unreviewed")

    def test_empty_and_missing_reviews_never_pass(self):
        a = f.review_template(self.packet, "review-a")
        c = f.review_template(self.packet, "review-b")
        c["ratings"].pop()
        r = f.audit_reviews(self.packet, [a,c], author_id="author")
        self.assertEqual(r["unanimousCompleteFamilies"], 0)
        self.assertFalse(r["qualificationGranted"])
        self.assertFalse(r["priorExposureExclusionVerified"])

    def test_complete_declared_votes_are_not_authority(self):
        reviews = [f.review_template(self.packet, x) for x in ("review-a", "review-b")]
        for r in reviews:
            for vote in r["ratings"]:
                vote.update(meaning="equivalent", fluent=True)
        a = f.audit_reviews(self.packet, reviews, author_id="author")
        self.assertEqual(a["unanimousCompleteFamilies"], 12)
        self.assertFalse(a["reviewerIdentityVerified"])
        self.assertFalse(a["runtimeAdmissionGranted"])
        reviews[0]["ratings"][0]["meaning"] = "changed"
        self.assertEqual(f.audit_reviews(self.packet, reviews, author_id="author")["unanimousCompleteFamilies"], 11)
        with self.assertRaises(ValueError):
            f.audit_reviews(self.packet, [reviews[0],reviews[0]], author_id="author")
        with self.assertRaises(ValueError):
            f.audit_reviews(self.packet, reviews, author_id="review-a")

if __name__ == "__main__":
    main()
