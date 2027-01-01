import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"experiments"/"mnemonic"))
from distinct_palette_pair_mass import PairMass
from distinct_palette_portfolio import select_portfolio
from distinct_palette_exchanges import improve_palette
from build_distinct_palette import select_distinct, near_keys, deletion_keys

class PairMassTests(unittest.TestCase):
    def test_union_deduplicates_and_filters_by_quality(self):
        groups=[{"first":["red","blue"],"second":["bells","drums"]},
                {"first":["red","green"],"second":["bells","stars"]}]
        evidence={w:{"zipf":4,"syllables":n} for w,n in
                  {"red":1,"blue":2,"green":3,"bells":3,"drums":2,"stars":3}.items()}
        evidence["stars"]["zipf"]=2.50
        kept=set(evidence)
        q=PairMass(groups,evidence)
        self.assertEqual(q(kept),(7,4))
        for mask in range(1<<len(kept)):
            selected={w for i,w in enumerate(sorted(kept)) if mask&(1<<i)}
            for cap,minimum in [(6,250),(5,253)]:
                expected={(x,y) for g in groups for x in g["first"] for y in g["second"]
                          if x in selected and y in selected and
                          all(evidence[w]["zipf"]*100>=minimum for w in (x,y)) and
                          evidence[x]["syllables"]+evidence[y]["syllables"]<=cap}
                self.assertEqual(q.count(selected,cap,minimum),len(expected))

    def test_portfolio_rejects_larger_alphabet_with_lower_useful_mass(self):
        def rec(senses,phone,z):
            return {"senses":set(senses),"lemmas":set(),"phones":{tuple(phone.split())},"zipf":z}
        rows={"hub":rec(["a","b"],"HH AH B",9),
              "leaf":rec(["a"],"L IY F",4),
              "branch":rec(["b"],"B R AE N CH",4),
              "bell":rec(["c"],"B EH L",4)}
        evidence={w:{"zipf":4,"syllables":1} for w in rows}
        q=PairMass([{"first":["hub"],"second":["bell"]}],evidence)
        kept,removed,receipt=select_portfolio(rows,rows,False,{},{"role":set(rows)},
            select_distinct,near_keys,deletion_keys,pair_mass=q)
        self.assertEqual(kept,["bell","hub"])
        self.assertEqual(receipt["baselineGroupPairMass"],(1,1))
        self.assertEqual(receipt["selectedGroupPairMass"],(1,1))
        self.assertEqual(receipt["exchange"]["massRefusals"],1)
        self.assertEqual(receipt["exchange"]["exchanges"],0)
        self.assertEqual(select_distinct(kept,rows)[1],{})

    def test_individual_guard_keeps_good_exchange_and_refuses_bad_one(self):
        def rec(senses,phone):
            return {"senses":set(senses),"lemmas":set(),"phones":{(phone,)},"zipf":4}
        rows={"a-hub":rec(["a","b"],"AH"),"a-leaf":rec(["a"],"L"),
              "a-branch":rec(["b"],"B"),"z-hub":rec(["c","d"],"Z"),
              "z-leaf":rec(["c"],"T"),"z-branch":rec(["d"],"D"),
              "bell":rec(["e"],"EH")}
        evidence={w:{"zipf":4,"syllables":1} for w in rows}
        q=PairMass([{"first":["a-hub","z-hub","z-leaf","z-branch"],"second":["bell"]}],evidence)
        original=["a-hub","bell","z-hub"]
        def run(limit):
            return improve_palette(rows,rows,False,original,{}, {},
                select_distinct,near_keys,deletion_keys,pair_mass=q,max_mass_checks=limit,allow_substitutions=False)
        kept,removed,receipt=run(128)
        self.assertEqual(kept,["a-hub","bell","z-branch","z-leaf"])
        self.assertEqual(q(original),(2,2))
        self.assertEqual(q(kept),(3,3))
        self.assertEqual(receipt["exchanges"],1)
        self.assertEqual(receipt["massRefusals"],2)
        self.assertEqual(receipt["massChecks"],3)
        self.assertEqual(receipt["sweepExchanges"],[1,0])
        self.assertEqual(select_distinct(kept,rows)[1],{})
        capped,_,receipt=run(1)
        self.assertEqual(capped,original)
        self.assertTrue(receipt["massCheckBudgetExhausted"])
        self.assertEqual(receipt["massChecks"],1)

    def test_capacity_substitution_preserves_size_and_rejects_regressive_reverse(self):
        def rec(senses,phone,z=4):
            return {"senses":set(senses),"lemmas":set(),"phones":{tuple(phone.split())},"zipf":z}
        rows={"old":rec(["a"],"OW L D",5),"new":rec(["a"],"N UW"),
              "bell":rec(["b"],"B EH L"),"drum":rec(["c"],"D R AH M")}
        groups=[{"first":["old","new"],"second":["bell"]},
                {"first":["new"],"second":["drum"]}]
        evidence={w:{"zipf":4,"syllables":1} for w in rows}
        q=PairMass(groups,evidence)
        initial=["bell","drum","old"]
        def run(slots=None,strict=False,**kwargs):
            return improve_palette(rows,rows,strict,initial,slots or {},{},
                select_distinct,near_keys,deletion_keys,pair_mass=q,**kwargs)
        kept,rejected,receipt=run()
        self.assertEqual(kept,["bell","drum","new"])
        self.assertEqual(len(kept),len(initial))
        self.assertEqual(q(initial),(1,1))
        self.assertEqual(q(kept),(2,2))
        self.assertEqual(receipt["exchanges"],0)
        self.assertEqual(receipt["substitutions"],1)
        self.assertEqual(receipt["sweepSubstitutions"],[1,0])
        self.assertEqual(receipt["substitutionRefusals"],1)
        self.assertEqual(select_distinct(kept,rows)[1],{})
        self.assertEqual(rejected["old"]["with"],"new")
        self.assertEqual(run(allow_substitutions=False)[0],initial)
        self.assertEqual(run({"protected-alias:old":{"old"}})[0],initial)
        for budget in ({"max_checks":1},{"max_mass_checks":1}):
            bounded,_,r=run(**budget)
            self.assertEqual(bounded,kept)
            self.assertEqual(r["checks"],1)
            self.assertEqual(r["massChecks"],1)
            self.assertEqual(r["substitutionChecks"],1)
        # A second selected blocker must prevent the substitution.
        rows["new"]["senses"].add("b")
        self.assertEqual(run()[0],initial)
        rows["new"]["senses"].remove("b")
        rows["new"]["phones"]={("B","EH","P")}
        self.assertEqual(run(strict=True)[0],initial)
        self.assertEqual(run(strict=False)[0],kept)
        # Equal mass does not justify an exchange.
        q=PairMass(groups[:1],evidence)
        self.assertEqual(run()[0],initial)
        # Improvement at cap 6 cannot compensate for a loss at cap 5.
        evidence["new"]["zipf"]=2.50
        q=PairMass(groups,evidence)
        self.assertEqual(q(kept),(2,0))
        self.assertEqual(run()[0],initial)

    def test_substitution_unlocks_later_cardinality_growth(self):
        def rec(senses,phone):
            return {"senses":set(senses),"lemmas":set(),"phones":{(phone,)},"zipf":4}
        rows={"a-old":rec(["a","c"],"AH"),"a-new":rec(["a"],"N"),
              "z-hub":rec(["d","e"],"Z"),"z-leaf":rec(["c","d"],"L"),
              "z-branch":rec(["e"],"B"),"bell":rec(["f"],"EH"),
              "drum":rec(["g"],"D")}
        q=PairMass([{"first":sorted(set(rows)-{"bell","drum"}),"second":["bell"]},
                    {"first":["a-new"],"second":["drum"]}],
                   {w:{"zipf":4,"syllables":1} for w in rows})
        initial=["a-old","bell","drum","z-hub"]
        def run(**kwargs):
            return improve_palette(rows,rows,False,initial,{}, {},
                select_distinct,near_keys,deletion_keys,pair_mass=q,**kwargs)
        control,_,_=run(allow_substitutions=False)
        self.assertEqual(control,initial)
        kept,_,r=run()
        self.assertEqual(kept,["a-new","bell","drum","z-branch","z-leaf"])
        self.assertEqual(r["sweepSubstitutions"],[1,0,0])
        self.assertEqual(r["sweepExchanges"],[0,1,0])
        self.assertEqual(q(initial),(2,2))
        self.assertEqual(q(kept),(4,4))
        self.assertEqual(select_distinct(kept,rows)[1],{})

    def test_capacity_rank_reaches_candidate_beyond_original_cap(self):
        def rec(sense,phone,z):
            return {"senses":{sense},"lemmas":set(),"phones":{(phone,)},"zipf":z}
        rows={"old":rec("x","OW",9),"low-a":rec("x","L",8),
              "low-b":rec("x","B",7),"rich":rec("x","R",4),
              "bell":rec("y","EH",4),"drum":rec("z","D",4)}
        q=PairMass([{"first":["old","low-a","low-b","rich"],"second":["bell"]},
                    {"first":["rich"],"second":["drum"]}],
                   {w:{"zipf":4,"syllables":1} for w in rows})
        initial=["bell","drum","old"]
        priority={"low-a":100,"low-b":99}
        def run(pool,**kwargs):
            return improve_palette(pool,rows,False,initial,{},priority,
                select_distinct,near_keys,deletion_keys,pair_mass=q,
                max_candidates=2,max_mass_checks=1,**kwargs)
        control,_,r=run(rows,rank_capacity=False)
        self.assertEqual(control,initial)
        self.assertEqual(r["capacityRankedSweeps"],[False])
        kept,rejected,r=run(rows)
        self.assertEqual(kept,["bell","drum","rich"])
        self.assertEqual(q(kept),(2,2))
        self.assertEqual(q(control),(1,1))
        self.assertEqual(r["massChecks"],1)
        self.assertEqual(r["substitutions"],1)
        self.assertEqual(r["capacityRankedSweeps"],[True])
        self.assertEqual(select_distinct(kept,rows)[1],{})
        self.assertEqual(rejected["old"]["with"],"rich")
        self.assertEqual(run(list(reversed(rows)))[0],kept)

if __name__=="__main__":unittest.main()
