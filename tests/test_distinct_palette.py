import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"experiments"/"mnemonic"))
from build_distinct_palette import select_distinct

def rec(zipf,sense,lemma,phones):
    return {"zipf":zipf,"senses":{sense},"lemmas":{lemma},"phones":{tuple(p.split()) for p in phones}}

class DistinctPalette(unittest.TestCase):
    def test_conflicts_keep_preferred_representative_and_exclude_unknown(self):
        rows={"big":rec(6,"large.a.01","a:big",["B IH G"]),
              "large":rec(5,"large.a.01","a:large",["L AA R JH"]),
              "bell":rec(5,"bell.n.01","n:bell",["B EH L"]),
              "bells":rec(4,"bell.n.01","n:bell",["B EH L Z"]),
              "belle":rec(3,"belle.n.01","n:belle",["B EH L"]),
              "unknown":rec(2,"unknown.n.01","n:unknown",[])}
        kept,rejected=select_distinct(rows,rows)
        self.assertEqual(kept,["bell","big"])
        self.assertEqual(rejected["large"]["with"],"big")
        self.assertEqual(rejected["belle"]["reason"],"phone")
        self.assertEqual(rejected["unknown"]["reason"],"missing-evidence")
    def test_near_phone_strict_arm_checks_insertion_deletion_substitution(self):
        rows={"cat":rec(6,"cat","cat",["K AE T"]),
              "bat":rec(5,"bat","bat",["B AE T"]),
              "at":rec(4,"at","at",["AE T"]),
              "cats":rec(3,"cats","cats",["K AE T S"]),
              "drum":rec(2,"drum","drum",["D R AH M"])}
        self.assertEqual(len(select_distinct(rows,rows)[0]),5)
        kept,rejected=select_distinct(rows,rows,True)
        self.assertEqual(kept,["cat","drum"])
        self.assertEqual(rejected["bat"]["reason"],"one-phone-substitution")
        self.assertEqual(rejected["at"]["reason"],"one-phone-insertion")
        self.assertEqual(rejected["cats"]["reason"],"one-phone-deletion")
    def test_direct_adjective_links_are_symmetric_but_not_transitive(self):
        rows={"big":rec(6,"big.a.01","a:big",["B IH G"]),
              "huge":rec(5,"huge.s.01","a:huge",["HH Y UW JH"]),
              "tall":rec(4,"tall.a.01","a:tall",["T AO L"])}
        rows["huge"]["similar"]={"big.a.01","tall.a.01"}
        self.assertEqual(select_distinct(rows,rows)[0],["big","tall"])
    def test_nontransitive_conflicts_do_not_collapse_independent_choices(self):
        rows={"alpha":rec(6,"a","a",["A B"]),"beta":rec(5,"b","b",["A B","B C"]),"gamma":rec(4,"c","c",["B C"])}
        self.assertEqual(select_distinct(rows,rows)[0],["alpha","gamma"])

if __name__=="__main__":
    unittest.main()
