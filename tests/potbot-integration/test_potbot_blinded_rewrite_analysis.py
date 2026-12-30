"""Synthetic arithmetic tests, not human observations."""
import importlib.util
from pathlib import Path
from itertools import product
import unittest

path = Path(__file__).resolve().parents[2] / "experiments/mnemonic/potbot-blinded-rewrite-analysis.py"
spec = importlib.util.spec_from_file_location("paired_analysis", path)
a = importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


def panels(first, second):
    return [{("s", str(i)): {"naturalness": v, "clarity": v,
            "semantics": None if v is None else "equivalent" if v >= 4 else "uncertain"}
             for i, v in enumerate(values)} for values in (first, second)]


class AnalysisTests(unittest.TestCase):
    def test_agreement_perfect_and_undefined(self):
        r = a.agreement(panels([1, 3, 5, None], [1, 3, 5, None]), "naturalness")
        self.assertEqual((r["completeItems"], r["exactAgreement"], r["kappa"]), (3, 1, 1))
        self.assertEqual(r["missing"], {"first": 0, "second": 0, "both": 1})
        self.assertIsNone(a.agreement(panels([5], [5]), "clarity")["kappa"])
        self.assertIsNone(a.agreement(panels([None], [None]), "clarity")["exactAgreement"])

    def test_agreement_disagreement_and_missing(self):
        r = a.agreement(panels([1, 5, None, 2], [5, 1, 3, None]), "naturalness")
        self.assertEqual(r["kappa"], -1)
        self.assertEqual(r["exactAgreement"], 0)
        self.assertEqual(r["withinOneCategory"], 0)
        self.assertEqual(r["missing"], {"first": 1, "second": 1, "both": 0})
        self.assertEqual(a.agreement(panels([1, 5], [5, 1]), "semantics")["kappa"], -1)

    def test_identical_missing_items_cancel(self):
        r = a.contrast(panels([None]*3, [None]*3), "s", ["0","1","2"], ["2","0","1"], "clarity")
        self.assertEqual((r["lower"],r["upper"],r["exactDelta"],r["direction"]), (0,0,0,"tie"))
        self.assertEqual(r["exclusiveMissingRatings"], 0)

    def test_sharp_bounds_against_all_completions(self):
        p = panels([None, 4, None, 2], [3, None, 5, None])
        x, y = ["0","1","2"], ["1","2","3"]
        r = a.contrast(p, "s", x, y, "naturalness")
        vals = []
        # Missing shared items do not change the contrast; only two exclusive
        # unknowns need enumeration.
        for first_missing, second_missing in product(range(1,6), repeat=2):
            full = panels([first_missing, 4, 1, 2], [3, 1, 5, second_missing])
            vals.append(a.contrast(full, "s", x, y, "naturalness")["exactDelta"])
        self.assertEqual((r["lower"], r["upper"]), (min(vals), max(vals)))
        self.assertEqual(r["exclusiveMissingRatings"], 2)
        self.assertIsNone(r["exactDelta"])

    def test_semantics_is_endorsement_not_equivalence_truth(self):
        p = panels([1,5,5,5], [1,5,5,5])
        r = a.contrast(p, "s", ["0","1","2"], ["1","2","3"], "semantics")
        self.assertEqual(r["exactDelta"], 1/3)
        self.assertEqual(r["direction"], "second_win")

    def test_missing_arm_and_overlap_denominators(self):
        p = panels([1,5,4,3], [1,5,4,3])
        s = {"one": ("s", {"a": ["0","1","2"], "b":["1","2","3"], "c": None}),
             "two": ("s", {"a": ["0","1","2"], "b":None, "c":None})}
        r = a.analyze(p,s,("a","b","c"))
        self.assertEqual(len(r["pairs"]), 3)
        ab = r["pairs"][0]
        self.assertEqual((ab["plannedFamilies"],ab["matchedFamilies"]), (2,1))
        self.assertEqual(ab["statusCounts"], {"matched":1,"missing_second":1})
        self.assertEqual(ab["sharedOutputsHistogram"]["2"], 1)
        self.assertEqual(ab["families"][0]["jaccard"], .5)
        self.assertEqual(ab["families"][0]["samePositions"], 0)
        self.assertEqual(ab["metrics"]["naturalness"]["exactFamilyMeanDelta"], 2/3)
        self.assertIsNone(r["pairs"][1]["metrics"]["clarity"]["matchedMeanLower"])
        self.assertFalse(r["populationInference"])

if __name__ == "__main__":
    unittest.main()
