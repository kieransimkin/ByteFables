import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"experiments"/"mnemonic"))
from build_distinct_palette import select_distinct, role_priorities, opening_slot_sets, near_keys, deletion_keys
from distinct_palette_portfolio import conflict_pressure, select_portfolio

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

    def test_structure_priority_preserves_rare_slot_without_allowing_conflict(self):
        rows={"night":rec(6,"night","night",["N AY T"]),
              "knight":rec(4,"knight","knight",["N AY T"]),
              "drum":rec(5,"drum","drum",["D R AH M"]),
              "bell":rec(5,"bell","bell",["B EH L"])}
        groups=[{"id":"common","first":["night","drum","bell"],"second":["drum","bell"]}]
        weights=role_priorities(groups,{"scene:0":{"knight"}},rows)
        self.assertGreater(weights["knight"],weights["night"])
        self.assertEqual(select_distinct(rows,rows)[0],["bell","drum","night"])
        kept,rejected=select_distinct(rows,rows,priority=weights)
        self.assertEqual(kept,["bell","drum","knight"])
        self.assertEqual(rejected["night"]["with"],"knight")
        self.assertEqual(select_distinct(kept,rows)[1],{})

    def test_missing_evidence_never_gains_a_slot_exemption(self):
        rows={"missing":rec(9,"m","m",[]),"drum":rec(4,"d","d",["D R AH M"])}
        weights=role_priorities([],{"rare:0":{"missing"}},rows)
        self.assertNotIn("missing",weights)
        self.assertEqual(select_distinct(rows,rows,True,weights)[0],["drum"])

    def test_opening_slots_count_unique_tokens_at_each_reachable_depth(self):
        graph={"start":"r","nodes":{"r":{"edges":[{"words":["ben"],"to":"m"}]},
                "m":{"edges":[{"words":["danced"],"to":"e"},{"words":["found"],"to":"o"}]},
                "o":{"edges":[{"words":["bell"],"to":"e"}]},"e":{"edges":[]}}}
        resources={"sentences":[{"id":"entry","graph":graph},{"id":"tail","graph":graph}],
                   "stories":[{"states":[{"edges":[{"grammar":"entry"}]}]}]}
        self.assertEqual(opening_slot_sets(resources),{"entry:0":{"ben"},"entry:1":{"danced","found"},"entry:2":{"bell"}})


    def test_portfolio_avoids_hub_without_relaxing_synonym_exclusion(self):
        rows={"hub":rec(9,"a","hub",["HH AH B"]),
              "left":rec(4,"a","left",["L EH F T"]),
              "right":rec(4,"b","right",["R AY T"])}
        rows["hub"]["senses"].add("b")
        chosen,rejected,receipt=select_portfolio(rows,rows,False,{},{"scene":set(rows)},select_distinct,near_keys,deletion_keys)
        self.assertEqual(chosen,["left","right"])
        self.assertEqual(receipt["baselineWords"],1)
        self.assertEqual(receipt["selectedOrdering"],"low-pressure")
        self.assertEqual(select_distinct(chosen,rows)[1],{})
        self.assertIn("hub",rejected)

    def test_portfolio_does_not_abandon_an_occupied_role(self):
        rows={"hub":rec(9,"a","hub",["HH AH B"]),
              "left":rec(4,"a","left",["L EH F T"]),
              "right":rec(4,"b","right",["R AY T"])}
        rows["hub"]["senses"].add("b")
        chosen,_,receipt=select_portfolio(rows,rows,False,{},{"opening":{"hub"}},select_distinct,near_keys,deletion_keys)
        self.assertEqual(chosen,["hub"])
        self.assertEqual(receipt["selectedOrdering"],"structure-aware")
        self.assertIn("opening",next(c for c in receipt["candidates"] if c["ordering"]=="low-pressure")["lostBaselineSlots"])

    def test_pressure_includes_near_phones_but_excludes_unknown_evidence(self):
        rows={"cat":rec(6,"cat","cat",["K AE T"]),
              "bat":rec(5,"bat","bat",["B AE T"]),
              "at":rec(4,"at","at",["AE T"]),
              "unknown":rec(8,"unknown","unknown",[])}
        self.assertEqual(conflict_pressure(rows,rows,False,near_keys,deletion_keys),{"at":0,"bat":0,"cat":0})
        pressure=conflict_pressure(rows,rows,True,near_keys,deletion_keys)
        self.assertTrue(all(p>0 for p in pressure.values()))
        self.assertNotIn("unknown",pressure)
        chosen,rejected,_=select_portfolio(rows,rows,True,{}, {},select_distinct,near_keys,deletion_keys)
        self.assertEqual(select_distinct(chosen,rows,True)[1],{})
        self.assertEqual(rejected["unknown"]["reason"],"missing-evidence")

if __name__=="__main__":
    unittest.main()
