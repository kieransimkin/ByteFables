import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"experiments"/"mnemonic"))
from build_distinct_palette import select_distinct, near_keys, deletion_keys
from distinct_palette_exchanges import improve_palette

def rec(senses, phones, zipf=4, similar=()):
    return {"senses":set(senses),"lemmas":set(),"phones":{tuple(p.split()) for p in phones},"zipf":zipf,"similar":set(similar)}

class PaletteExchanges(unittest.TestCase):
    def fixture(self):
        return {"hub":rec(["s1","s2"],["HH AH B"],9),
                "leaf":rec(["s1"],["L IY F"]),
                "branch":rec(["s2"],["B R AE N CH"]),
                "other":rec(["s3"],["AH DH ER"])}
    def run_exchange(self, rows, slots=None, strict=False, **kwargs):
        return improve_palette(sorted(rows),rows,strict,["hub","other"],slots or {},{},select_distinct,near_keys,deletion_keys,**kwargs)
    def test_two_independent_replacements_and_refreshed_rejections(self):
        rows=self.fixture()
        kept,rejected,receipt=self.run_exchange(rows,{"role":{"hub","leaf"}})
        self.assertEqual(kept,["branch","leaf","other"])
        self.assertEqual(receipt["exchanges"],1)
        self.assertIn(rejected["hub"]["with"],kept)
        self.assertEqual(select_distinct(kept,rows)[0],kept)
        self.assertEqual(self.run_exchange(dict(reversed(list(rows.items()))),{"role":{"hub","leaf"}})[0],kept)
    def test_sole_protected_role_and_multiple_blockers_prevent_swap(self):
        rows=self.fixture()
        self.assertEqual(self.run_exchange(rows,{"canonical":{"hub"}})[2]["exchanges"],0)
        rows["leaf"]["senses"].add("s3")
        self.assertEqual(self.run_exchange(rows)[2]["exchanges"],0)
    def test_exact_and_near_phone_conflicts_and_similarity(self):
        rows=self.fixture()
        rows["leaf"]["phones"]={("K","AE","T")}
        rows["branch"]["phones"]={("K","AE","P")}
        self.assertEqual(self.run_exchange(rows,strict=False)[2]["exchanges"],1)
        self.assertEqual(self.run_exchange(rows,strict=True)[2]["exchanges"],0)
        rows["leaf"]["similar"].add("s2")
        self.assertEqual(self.run_exchange(rows)[2]["exchanges"],0)
    def test_candidate_budget_and_missing_evidence(self):
        rows=self.fixture()
        rows["absent"]=rec(["s1"],[])
        kept,rejected,q=self.run_exchange(rows,max_candidates=2,max_checks=1)
        self.assertEqual(q["checks"],1)
        self.assertEqual(rejected["absent"]["reason"],"missing-evidence")
        self.assertNotIn("absent",kept)
if __name__=="__main__":unittest.main()
